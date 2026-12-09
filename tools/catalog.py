"""Build the offline historical season-form catalog from the 2025 SABR/Lahman CSV release."""
import csv, io, json, pathlib, re, unicodedata, urllib.request, collections, math
BASES=['https://raw.githubusercontent.com/cbwinslow/lahman-database-csv/main/data/',
       'https://raw.githubusercontent.com/myceliumdata/lahman-seed/main/lahman_1871-2025_csv/',
       'https://raw.githubusercontent.com/b-0303/lahman-2025-data/main/']
OUT=pathlib.Path('app/src/main/assets/catalog.js')
# Explicit schema contracts. Match case-insensitively (Lahman calls IPOuts IPouts).
REQUIRED={
    'People': 'playerID nameFirst nameLast bbrefID bats',
    'Batting': 'playerID yearID G AB H 2B 3B HR BB SO SB CS',
    'Pitching': 'playerID yearID G GS IPOuts H HR BB SO ER SV BFP HBP',
    'Appearances': 'playerID yearID G_all G_c G_1b G_2b G_3b G_ss G_lf G_cf G_rf G_of G_dh',
    'Fielding': 'playerID yearID lgID POS InnOuts PO A E',
    'HallOfFame': 'playerID inducted category',
    'AllstarFull': 'playerID',
}
def parse_rows(name,source):
    reader=csv.DictReader(source)
    headers={h.strip().casefold():h for h in (reader.fieldnames or [])}
    required=REQUIRED[name].split()
    missing=[k for k in required if k.casefold() not in headers]
    if missing:raise ValueError(name+' missing columns: '+', '.join(missing))
    rows=[]
    for row in reader:
        rows.append({**row,**{k:row[headers[k.casefold()]] for k in required}})
    if not rows:raise ValueError(name+' empty data')
    return rows
def read(name):
    errors=[]
    for base in BASES:
        try:
            with urllib.request.urlopen(base+name+'.csv',timeout=90) as r:
                return parse_rows(name,io.StringIO(r.read().decode('utf-8-sig')))
        except (OSError,ValueError) as e:errors.append(str(e))
    raise RuntimeError(name+': all 2025 release mirrors failed: '+str(errors))
def norm(x):return re.sub(r'[^a-z0-9]','',unicodedata.normalize('NFKD',x).encode('ascii','ignore').decode().lower())
def optional_n(x):
    if x is None or str(x).strip().upper() in ('','NA','N/A','NULL'):return None
    v=float(x)
    if not math.isfinite(v) or v<0 or v!=int(v):raise ValueError('Invalid count: '+str(x))
    return int(v)
def n(x):
    return optional_n(x) or 0
def aggregate(rows,keys):
    data=collections.defaultdict(collections.Counter)
    for r in rows:
        try:y=int(r['yearID'])
        except (ValueError,KeyError):continue
        for k in keys:data[(r['playerID'],y)][k]+=n(r.get(k))
    return data
def grade(v):return round(max(1,min(100,v)))
def rate(a,b,base=0):return a/b if b>0 else base

def pitching_totals(rows):
    totals=aggregate(rows,['G','GS','IPOuts','H','HR','BB','SO','ER','SV','BFP'])
    for r in rows:
        try:y=int(r['yearID'])
        except (ValueError,KeyError):continue
        q=totals[(r['playerID'],y)]
        outs=optional_n(r.get('IPOuts'))
        if outs is not None:
            q['workloadGames']+=n(r.get('G'))
            q['workloadOuts']+=outs
        # Estimate only missing batters-faced stints; do not throw away known stints.
        bf=n(r.get('BFP'))
        if not bf and outs is not None:
            bf=outs+n(r.get('H'))+n(r.get('BB'))+n(r.get('HBP'))
        if bf>0:
            for stat in ('SO','BB','HR'):
                count=optional_n(r.get(stat))
                if count is not None:
                    q[stat+'RateN']+=count
                    q[stat+'RateD']+=bf
    if sum(q['IPOuts'] for q in totals.values())<=0:
        raise ValueError('Pitching innings missing or all zero')
    return totals

def pitching_grades(q):
    pitchk=(q['SORateN']+100*.19)/(q['SORateD']+100)
    pitchbb=(q['BBRateN']+100*.085)/(q['BBRateD']+100)
    phr=(q['HRRateN']+100*.026)/(q['HRRateD']+100)
    # Unknown workload is neutral; zero recorded outs remains a real low value.
    stamina=22+min(70,rate(q['workloadOuts'],q['workloadGames'])*4) if q['workloadGames'] else (50 if q['G'] else 22)
    return [grade(50+(pitchk-.19)*260),grade(50+(.085-pitchbb)*400),
            grade(50+(.026-phr)*650),grade(stamina)]

# Position-specific baselines, weighted by actual fielding opportunities.
# Range factor is a proxy, not a modern tracking-based range measurement.
RANGE_POS={'2B','3B','SS','OF','LF','CF','RF'}
def fielding_grades(rows):
    groups=collections.defaultdict(collections.Counter)
    leagues=collections.defaultdict(collections.Counter)
    seasons=collections.defaultdict(collections.Counter)
    for r in rows:
        try:y=int(r['yearID'])
        except (ValueError,KeyError):continue
        pos=r.get('POS','').strip().upper()
        if not pos or pos=='DH':continue
        values=[optional_n(r.get(k)) for k in ('PO','A','E')]
        if any(v is None for v in values):continue
        po,a,e=values
        chances=po+a+e
        if not chances:continue
        lg=r.get('lgID','') or ''
        d=collections.Counter(chances=chances,errors=e)
        outs=optional_n(r.get('InnOuts'))
        if pos in RANGE_POS and outs is not None and outs>0:
            d['rangePlays']=po+a
            d['rangeOuts']=outs
        groups[(r['playerID'],y,lg,pos)].update(d)
        leagues[(y,lg,pos)].update(d)
        seasons[(y,pos)].update(d)
    if not groups:raise ValueError('No valid fielding opportunities')
    results=collections.defaultdict(collections.Counter)
    for (p,y,lg,pos),d in groups.items():
        local=leagues[(y,lg,pos)]
        seasonal=seasons[(y,pos)]
        baseline=local if lg and local['chances']>=2000 else seasonal
        if baseline['chances']<300:continue
        # Shrink tiny samples toward the contemporaneous peer average.
        err_rate=rate(baseline['errors'],baseline['chances'])
        expected=err_rate*d['chances']
        error_delta=65*(expected-d['errors'])/(expected+150*err_rate) if err_rate>0 else 0
        range_delta=0
        rb=local if lg and local['rangeOuts']>=10000 else seasonal
        if pos in RANGE_POS and d['rangeOuts']>=270 and rb['rangeOuts']>=3000:
            peer_rate=rate(rb['rangePlays'],rb['rangeOuts'])
            if peer_rate>0:
                expected_plays=peer_rate*d['rangeOuts']
                range_delta=90*(d['rangePlays']-expected_plays)/(expected_plays+270*peer_rate)
        score=50+error_delta+range_delta
        results[(p,y)]['weighted']+=score*d['chances']
        results[(p,y)]['weight']+=d['chances']
    return {key:grade(rate(v['weighted'],v['weight'],50)) for key,v in results.items()}

MYTHICAL_IDS=set('ruthba01 bondsba01 willite01 musiast01 jacksjo01 ohtansh01 maddugr01 clemero02 dihigma01 kalinal01 johnswa01 paigesa01 jonesan01 gehrilo01 cobbty01 martipe02 henderi01 pujolal01 freemfr01 riverma01 benchjo01 wagneho01 kellyki01 hornsro01 collied01 lajoina01 ripkeca01 smithoz01'.split())
MYTHICAL_NAMES={norm(x) for x in ['Babe Ruth','Barry Bonds','Ted Williams','Stan Musial','Shoeless Joe Jackson','Joe Jackson','Shohei Ohtani','Greg Maddux','Roger Clemens','Martin Dihigo','Al Kaline','Walter Johnson','Satchel Paige','Andruw Jones','Lou Gehrig','Ty Cobb','Pedro Martinez','Rickey Henderson','Albert Pujols','Freddie Freeman','Mariano Rivera','Johnny Bench','Honus Wagner','King Kelly','Rogers Hornsby','Eddie Collins','Nap Lajoie','Cal Ripken','Cal Ripken Jr','Ozzie Smith']}
LEGENDARY_NAMES={norm(x) for x in ['Willie Mays','Hank Aaron','Josh Gibson','Oscar Charleston','Mickey Mantle','Ken Griffey','Ken Griffey Jr','Mike Schmidt','Randy Johnson','Sandy Koufax','Bob Gibson','Tom Seaver','Nolan Ryan','Roberto Clemente','Ichiro Suzuki','George Brett','Wade Boggs','Rod Carew','Joe DiMaggio','Frank Robinson','Jackie Robinson','Tris Speaker','Jimmie Foxx','Mel Ott','Hank Greenberg','Pete Alexander','Grover Alexander','Cy Young','Christy Mathewson','Lefty Grove','Warren Spahn','Steve Carlton','Bob Feller','Carl Yastrzemski','Frank Thomas','Mike Trout','Adrian Beltre','Chipper Jones','Brooks Robinson','Ivan Rodriguez','Mike Piazza','Yogi Berra','Roy Campanella','Cool Papa Bell','Buck Leonard','Turkey Stearnes']}
def main():
    people={r['playerID']:r for r in read('People')}
    bat=aggregate(read('Batting'),['G','AB','H','2B','3B','HR','BB','SO','SB','CS'])
    pit=pitching_totals(read('Pitching'))
    app=aggregate(read('Appearances'),['G_all','G_c','G_1b','G_2b','G_3b','G_ss','G_lf','G_cf','G_rf','G_of','G_dh'])
    fld=fielding_grades(read('Fielding'))
    hall={r['playerID'] for r in read('HallOfFame') if r.get('inducted')=='Y' and r.get('category')=='Player'}
    stars=collections.Counter()
    for r in read('AllstarFull'):stars[r['playerID']]+=1
    career=collections.Counter()
    for (p,y),a in app.items():career[p]+=a['G_all']
    canonical_myths=[('ruthba01','Babe Ruth'),('bondsba01','Barry Bonds'),('willite01','Ted Williams'),('musiast01','Stan Musial'),('jacksjo01','Joe Jackson'),('ohtansh01','Shohei Ohtani'),('maddugr01','Greg Maddux'),('clemero02','Roger Clemens'),('dihigma01','Martin Dihigo'),('kalinal01','Al Kaline'),('johnswa01','Walter Johnson'),('paigesa01','Satchel Paige'),('jonesan01','Andruw Jones'),('gehrilo01','Lou Gehrig'),('cobbty01','Ty Cobb'),('martipe02','Pedro Martinez'),('henderi01','Rickey Henderson'),('pujolal01','Albert Pujols'),('freemfr01','Freddie Freeman'),('riverma01','Mariano Rivera'),('benchjo01','Johnny Bench'),('wagneho01','Honus Wagner'),('kellyki01','King Kelly'),('hornsro01','Rogers Hornsby'),('collied01','Eddie Collins'),('lajoina01','Nap Lajoie'),('ripkeca01','Cal Ripken Jr'),('smithoz01','Ozzie Smith')]
    known={p for p,y in set(bat)|set(pit)|set(app)}
    chosen=set()
    for pid,name in canonical_myths:
        candidates=[p for p,r in people.items() if p in known and (p==pid or r.get('bbrefID')==pid)]
        if not candidates:
            aliases={norm(name)}
            if pid=='jacksjo01':aliases.add(norm('Shoeless Joe Jackson'))
            if pid=='kellyki01':aliases.add(norm('Mike Kelly'))
            if pid=='ripkeca01':aliases.add(norm('Cal Ripken'))
            candidates=[p for p,r in people.items() if p in known and norm(' '.join(filter(None,[r.get('nameFirst'),r.get('nameLast')]))) in aliases]
        if not candidates:raise ValueError('Missing canonical Mythical: '+name)
        chosen.add(max(candidates,key=lambda p:(p==pid,career[p],p)))
    out=[];myths=set()
    for p,y in sorted(set(bat)|set(pit)|set(app)):
        if not 1871<=y<=2025 or p not in people:continue
        b,q,a=bat[(p,y)],pit[(p,y)],app[(p,y)]
        person=people[p];name=' '.join(filter(None,[person.get('nameFirst'),person.get('nameLast')]))
        if not name:continue
        appearances=max(a['G_all'],b['G'],q['G'])
        if appearances<1:continue
        pos=[]
        for code,col in [('C','G_c'),('1B','G_1b'),('2B','G_2b'),('3B','G_3b'),('SS','G_ss'),('LF','G_lf'),('CF','G_cf'),('RF','G_rf')]:
            if a[col]>0:pos.append(code)
        if a['G_of']>0 and not any(x in pos for x in ['LF','CF','RF']):pos.extend(['LF','CF','RF'])
        if pos or a['G_dh'] or (b['AB']>0 and q['G']==0):pos.append('DH')
        if q['GS']>0:pos.append('SP')
        if q['G']>q['GS']:pos.append('RP')
        feat=''
        if (p=='bumgama01' or person.get('bbrefID')=='bumgama01' or norm(name)=='madisonbumgarner') and y==2014:
            if 'RP' not in pos:pos.append('RP')
            feat='Game 7 Relief'
        if not pos:continue
        r=0
        if p in chosen:r=5;myths.add(p)
        elif norm(name) in LEGENDARY_NAMES and (norm(name)!='kengriffey' or p=='griffke02' or person.get('bbrefID')=='griffke02'):r=4
        elif p in hall:r=3
        elif stars[p]>=1:r=2
        elif career[p]>=400:r=1
        ab=b['AB'];pa=ab+b['BB']
        # Stabilize small samples around league-neutral provisional priors.
        avg=(b['H']+50*.250)/(ab+50)
        gap=(b['2B']+b['3B']+50*.055)/(ab+50)
        hr=(b['HR']+50*.025)/(ab+50)
        ob=(b['BB']+60*.08)/(pa+60)
        speed=(b['SB']+40*.025)/(pa+40)
        stats=[grade(25+min(60,appearances*.32)+min(15,q['IPOuts']/60)),
               grade(45+(gap-.055)*480),
               fld.get((p,y),50),
               grade(45+(hr-.025)*700),
               grade(50+(ob-.08)*280),
               grade(45+(speed-.025)*400)]
        pitch=pitching_grades(q)
        if 'SP' in pos or 'RP' in pos:
            # Pitchers retain real batting-derived attributes; cost uses pitching grades separately.
            stats[0]=grade(max(stats[0],pitch[3]))
        contact=grade(50+(avg-.25)*350)
        hp,attack,defense,sp_attack,sp_defense,speed=stats
        hitting=.25*contact+.19*sp_attack+.15*attack+.14*defense+.12*sp_defense+.08*speed+.07*hp
        pitching=.35*pitch[0]+.28*pitch[1]+.22*pitch[2]+.15*pitch[3]
        is_pitcher=any(x in ('SP','RP') for x in pos)
        strength=max(hitting,pitching) if is_pitcher and any(x not in ('SP','RP') for x in pos) else pitching if is_pitcher else hitting
        floor=(25,40,60,70,80,100)[r]
        cost=floor+max(0,math.floor((strength-45)*.9+.5)) if r>=2 else max(floor,math.floor(strength*.85+5+.5))
        out.append({'id':p+':'+str(y),'person':p,'name':name,'year':y,'rarity':r,'pos':pos,'stats':stats,'pitch':pitch,'contact':contact,'cost':cost,'feat':feat,'hand':person.get('bats') or '?','line':[ab,b['H'],b['HR'],q['IPOuts'],q['SO']]})
    if len(out)<30000:raise ValueError('Historical catalog incomplete')
    pitchers=[x for x in out if x['line'][3]>0 and any(s in x['pos'] for s in ('SP','RP'))]
    if len(pitchers)<1000 or len({x['pitch'][3] for x in pitchers})<20:
        raise ValueError('Pitching workload distribution invalid')
    if not any(x['stats'][2]>=95 for x in out):
        raise ValueError('Exceptional defense ratings unreachable')
    if len(myths)!=28:raise ValueError(f'Expected 28 distinct Mythicals, found {len(myths)}: {sorted(myths)}')
    for slot in ('C','1B','2B','3B','SS','LF','CF','RF','DH','SP','RP'):
        if not any(slot in x['pos'] and x['year']<=1979 for x in out):raise ValueError('Starter pool missing '+slot)
    if not any(x['feat']=='Game 7 Relief' for x in out):raise ValueError('Historic feat missing')
    OUT.parent.mkdir(parents=True,exist_ok=True)
    OUT.write_text('globalThis.BASEMON_CATALOG='+json.dumps(out,separators=(',',':'),ensure_ascii=True)+';\n',encoding='utf-8')
    print(f'Historical season forms: {len(out)}; distinct identities: {len({x["person"] for x in out})}; Mythicals: {len(myths)}')
if __name__=='__main__':main()
