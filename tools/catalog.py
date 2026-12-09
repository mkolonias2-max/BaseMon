"""Build the offline historical season-form catalog from the 2025 SABR/Lahman CSV release."""
import csv, io, json, pathlib, re, unicodedata, urllib.request, collections, math
BASES=['https://raw.githubusercontent.com/cbwinslow/lahman-database-csv/main/data/',
       'https://raw.githubusercontent.com/myceliumdata/lahman-seed/main/lahman_1871-2025_csv/',
       'https://raw.githubusercontent.com/b-0303/lahman-2025-data/main/']
OUT=pathlib.Path('app/src/main/assets/catalog.js')
def read(name):
    errors=[]
    for base in BASES:
        try:
            with urllib.request.urlopen(base+name+'.csv',timeout=90) as r:
                rows=list(csv.DictReader(io.StringIO(r.read().decode('utf-8-sig'))))
                if rows and 'playerID' in rows[0]:return rows
                raise ValueError('Missing playerID column')
        except (OSError,ValueError) as e:errors.append(str(e))
    raise RuntimeError(name+': all 2025 release mirrors failed: '+str(errors))
def norm(x):return re.sub(r'[^a-z0-9]','',unicodedata.normalize('NFKD',x).encode('ascii','ignore').decode().lower())
def n(x):
    try:return int(float(x))
    except (ValueError,TypeError):return 0
def aggregate(rows,keys):
    data=collections.defaultdict(collections.Counter)
    for r in rows:
        try:y=int(r['yearID'])
        except (ValueError,KeyError):continue
        for k in keys:data[(r['playerID'],y)][k]+=n(r.get(k))
    return data
def grade(v):return round(max(1,min(100,v)))
def rate(a,b,base=0):return a/b if b>0 else base
MYTHICAL_IDS=set('ruthba01 bondsba01 willite01 musiast01 jacksjo01 ohtansh01 maddugr01 clemero02 dihigma01 kalinal01 johnswa01 paigesa01 jonesan01 gehrilo01 cobbty01 martipe02 henderi01 pujolal01 freemfr01 riverma01 benchjo01 wagneho01 kellyki01 hornsro01 collied01 lajoina01 ripkeca01 smithoz01'.split())
MYTHICAL_NAMES={norm(x) for x in ['Babe Ruth','Barry Bonds','Ted Williams','Stan Musial','Shoeless Joe Jackson','Joe Jackson','Shohei Ohtani','Greg Maddux','Roger Clemens','Martin Dihigo','Al Kaline','Walter Johnson','Satchel Paige','Andruw Jones','Lou Gehrig','Ty Cobb','Pedro Martinez','Rickey Henderson','Albert Pujols','Freddie Freeman','Mariano Rivera','Johnny Bench','Honus Wagner','King Kelly','Rogers Hornsby','Eddie Collins','Nap Lajoie','Cal Ripken','Cal Ripken Jr','Ozzie Smith']}
LEGENDARY_NAMES={norm(x) for x in ['Willie Mays','Hank Aaron','Josh Gibson','Oscar Charleston','Mickey Mantle','Ken Griffey','Ken Griffey Jr','Mike Schmidt','Randy Johnson','Sandy Koufax','Bob Gibson','Tom Seaver','Nolan Ryan','Roberto Clemente','Ichiro Suzuki','George Brett','Wade Boggs','Rod Carew','Joe DiMaggio','Frank Robinson','Jackie Robinson','Tris Speaker','Jimmie Foxx','Mel Ott','Hank Greenberg','Pete Alexander','Grover Alexander','Cy Young','Christy Mathewson','Lefty Grove','Warren Spahn','Steve Carlton','Bob Feller','Carl Yastrzemski','Frank Thomas','Mike Trout','Adrian Beltre','Chipper Jones','Brooks Robinson','Ivan Rodriguez','Mike Piazza','Yogi Berra','Roy Campanella','Cool Papa Bell','Buck Leonard','Turkey Stearnes']}
def main():
    people={r['playerID']:r for r in read('People')}
    bat=aggregate(read('Batting'),['G','AB','H','2B','3B','HR','BB','SO','SB','CS'])
    pit=aggregate(read('Pitching'),['G','GS','IPOuts','H','HR','BB','SO','ER','SV','BFP'])
    app=aggregate(read('Appearances'),['G_all','G_c','G_1b','G_2b','G_3b','G_ss','G_lf','G_cf','G_rf','G_of','G_dh'])
    fld=aggregate(read('Fielding'),['PO','A','E'])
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
        b,q,a,f=bat[(p,y)],pit[(p,y)],app[(p,y)],fld[(p,y)]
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
        ab=b['AB'];pa=ab+b['BB'];bf=q['BFP'] or round(q['IPOuts']*1.45)
        # Stabilize small samples around league-neutral provisional priors.
        avg=(b['H']+50*.250)/(ab+50)
        gap=(b['2B']+b['3B']+50*.055)/(ab+50)
        hr=(b['HR']+50*.025)/(ab+50)
        ob=(b['BB']+60*.08)/(pa+60)
        speed=(b['SB']+40*.025)/(pa+40)
        defense=(f['PO']+f['A']+100*.97)/(f['PO']+f['A']+f['E']+100)
        pitchk=(q['SO']+100*.19)/(bf+100)
        pitchbb=(q['BB']+100*.085)/(bf+100)
        phr=(q['HR']+100*.026)/(bf+100)
        stats=[grade(25+min(60,appearances*.32)+min(15,q['IPOuts']/60)),
               grade(45+(gap-.055)*480),
               grade(50+(defense-.97)*650),
               grade(45+(hr-.025)*700),
               grade(50+(ob-.08)*280),
               grade(45+(speed-.025)*400)]
        pitch=[grade(50+(pitchk-.19)*260),grade(50+(.085-pitchbb)*400),grade(50+(.026-phr)*650),grade(22+min(70,rate(q['IPOuts'],q['G'],0)*4))]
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
    if len(myths)!=28:raise ValueError(f'Expected 28 distinct Mythicals, found {len(myths)}: {sorted(myths)}')
    for slot in ('C','1B','2B','3B','SS','LF','CF','RF','DH','SP','RP'):
        if not any(slot in x['pos'] and x['year']<=1979 for x in out):raise ValueError('Starter pool missing '+slot)
    if not any(x['feat']=='Game 7 Relief' for x in out):raise ValueError('Historic feat missing')
    OUT.parent.mkdir(parents=True,exist_ok=True)
    OUT.write_text('globalThis.BASEMON_CATALOG='+json.dumps(out,separators=(',',':'),ensure_ascii=True)+';\n',encoding='utf-8')
    print(f'Historical season forms: {len(out)}; distinct identities: {len({x["person"] for x in out})}; Mythicals: {len(myths)}')
if __name__=='__main__':main()
