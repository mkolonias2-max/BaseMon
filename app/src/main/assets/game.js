/* BaseMon rules engine v1. Deterministic actions; no network, no paid currency. */
(function(root){
'use strict';
const SLOTS=['C','1B','2B','3B','SS','LF','CF','RF','DH','SP','RP'];
const BAT=SLOTS.slice(0,9).concat('P');
const RARITY=['Common','Uncommon','Rare','Hall Rare','Legendary','Mythical'];
const PRICES=[100,350,1500,8000,40000,250000];
const GYMS=[
 {name:'Sandlot Gym',theme:'pre-1980',cap:550,reward:0},
 {name:'Speed Gym',theme:'speed',cap:580,reward:1},
 {name:'Leather Gym',theme:'defense',cap:620,reward:1},
 {name:'Power Gym',theme:'power',cap:660,reward:2},
 {name:'Command Gym',theme:'pitch',cap:700,reward:2},
 {name:'Cooperstown Gym',theme:'history',cap:750,reward:3},
 {name:'Legends Gym',theme:'legend',cap:810,reward:4},
 {name:'Mythical Gym',theme:'myth',cap:900,reward:5}
];
const clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
function assert(x,msg){if(!x)throw Error(msg)}
function random(s){s.rng=(s.rng+0x6D2B79F5)>>>0;let t=s.rng;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296}
const pick=(s,a)=>a[Math.min(a.length-1,Math.floor(random(s)*a.length))];
function index(catalog){return new Map(catalog.map(f=>[f.id,f]))}
function allowance(s){return Math.min(1100,550+Math.floor(s.wins/2)*10+20*s.badges.length)}
function cost(f,b){return f.cost+(b.shiny?5:0)}
function attributes(f,b){return f.stats.map(v=>clamp(v+(b.shiny?5:0),1,100))}
function pitchStats(f,b){return f.pitch.map(v=>clamp(v+(b.shiny?5:0),1,100))}
function create(seed,catalog){
 const s={version:1,rng:Number(seed)>>>0,bp:0,wins:0,losses:0,badges:[],collection:[],lineup:{},order:BAT.slice(),nextId:1,history:[],last:null,starter:true};
 const selected=new Set();
 for(const slot of SLOTS){
  const pool=catalog.filter(f=>f.year<=1979&&f.pos.includes(slot)&&!selected.has(f.person));
  assert(pool.length,'No historical starter at '+slot);
  // No guaranteed rarity; preserve complete legal roster under initial cap.
  const remaining=SLOTS.length-s.collection.length;
  const spent=s.collection.reduce((sum,b)=>sum+cost(catalog.find(f=>f.id===b.form),b),0);
  const ceiling=Math.floor((550-spent)/remaining);
  const feasible=pool.filter(f=>f.cost+5<=ceiling);
  const f=drawForm(s,feasible.length?feasible:pool,0);
  const b=grant(s,f);selected.add(f.person);s.lineup[slot]=b.id;
 }
 validate(s,catalog);return s;
}
function drawForm(s,pool,min){
 const eligible=pool.filter(f=>f.rarity>=min);assert(eligible.length,'No available bobbleheads in this pack');
 const weights=[65,23,9,2.4,.55,.05],tiers=[];
 for(let i=min;i<6;i++)if(eligible.some(f=>f.rarity===i))tiers.push(i);
 const total=tiers.reduce((a,t)=>a+weights[t],0);let r=random(s)*total,t=tiers.at(-1);
 for(const k of tiers){r-=weights[k];if(r<0){t=k;break}}
 // Equal identity chance within the rarity, then a season-specific form.
 const groups=new Map();for(const f of eligible)if(f.rarity===t){if(!groups.has(f.person))groups.set(f.person,[]);groups.get(f.person).push(f)}
 return pick(s,pick(s,[...groups.values()]));
}
function grant(s,f){const b={id:String(s.nextId++),form:f.id,shiny:random(s)<1/128};s.collection.push(b);return b}
function validate(s,catalog,allowEmpty=false){
 assert(s&&s.version===1&&Number.isInteger(s.rng)&&s.rng>=0&&s.rng<=4294967295,'Invalid save version or seed');
 assert(Number.isSafeInteger(s.bp)&&s.bp>=0&&Number.isInteger(s.wins)&&s.wins>=0&&Number.isInteger(s.losses)&&s.losses>=0,'Invalid progression');
 assert(Array.isArray(s.collection)&&Array.isArray(s.badges)&&Array.isArray(s.history),'Invalid collection');
 assert(new Set(s.badges).size===s.badges.length&&s.badges.every(i=>Number.isInteger(i)&&i>=0&&i<GYMS.length),'Invalid badges');
 const forms=index(catalog),owned=new Map();
 for(const b of s.collection){assert(!owned.has(b.id)&&forms.has(b.form)&&typeof b.shiny==='boolean'&&/^\d+$/.test(b.id),'Invalid owned bobblehead');owned.set(b.id,b)}
 assert(Number.isInteger(s.nextId)&&s.nextId>Math.max(0,...s.collection.map(x=>Number(x.id))),'Invalid inventory ID');
 assert(s.order.length===BAT.length&&new Set(s.order).size===BAT.length&&s.order.every(x=>BAT.includes(x)),'Invalid batting order');
 let sum=0;const identities=new Set(),ids=new Set();
 for(const slot of SLOTS){const id=s.lineup[slot];if(!id&&allowEmpty)continue;const b=owned.get(id);assert(b,'Missing '+slot);const f=forms.get(b.form);assert(f.pos.includes(slot),'Ineligible '+slot);assert(!ids.has(id)&&!identities.has(f.person),'Duplicate player identity');ids.add(id);identities.add(f.person);sum+=cost(f,b)}
 assert(sum<=allowance(s),'Team exceeds roster allowance');
 return sum;
}
function clone(s){return JSON.parse(JSON.stringify(s))}
function openPack(s,catalog,tier){assert(Number.isInteger(tier)&&tier>=0&&tier<6,'Unknown pack');assert(s.bp>=PRICES[tier],'Not enough BP');const next=clone(s),f=drawForm(next,catalog,tier);next.bp-=PRICES[tier];const b=grant(next,f);validate(next,catalog);return {state:next,bobble:b}}
function assign(s,catalog,slot,id){
 assert(SLOTS.includes(slot),'Invalid position');const next=clone(s);next.lineup[slot]=id;validate(next,catalog);return next;
}
function setOrder(s,catalog,order){const next=clone(s);next.order=order.slice();validate(next,catalog);return next}
function team(s,catalog){
 const forms=index(catalog),owned=new Map(s.collection.map(b=>[b.id,b]));
 return Object.fromEntries(SLOTS.map(slot=>{const b=owned.get(s.lineup[slot]);const f=forms.get(b.form);return [slot,{...f,owned:b.id,shiny:b.shiny,stats:attributes(f,b),pitch:pitchStats(f,b),contact:clamp(f.contact+(b.shiny?5:0),1,100),cost:cost(f,b)}]}))
}
function themeScore(f,theme){return theme==='speed'?f.stats[5]:theme==='defense'?f.stats[2]:theme==='power'?f.stats[3]:theme==='pitch'?f.pitch[1]:theme==='history'?f.rarity*15:theme==='legend'||theme==='myth'?f.rarity*20:50}
function opponent(s,catalog,gym){
 const spec=GYMS[gym],chosen=new Set(),out={};let spent=0;
 for(const slot of SLOTS){
  const remaining=SLOTS.length-Object.keys(out).length,limit=Math.floor((spec.cap-spent)/remaining);
  let pool=catalog.filter(f=>f.pos.includes(slot)&&!chosen.has(f.person)&&f.cost<=limit&&(spec.theme!=='pre-1980'||f.year<=1979));
  assert(pool.length,'Opponent catalog lacks legal '+slot);
  // Seeded sample selects for the gym theme without rarity determining battle strength.
  let f=pick(s,pool),best=-Infinity;
  for(let j=0;j<20;j++){const x=pick(s,pool),v=x.cost*.55+themeScore(x,spec.theme)*.45+random(s)*12;if(v>best){best=v;f=x}}
  chosen.add(f.person);spent+=f.cost;out[slot]={...f,shiny:false};
 }
 return out;
}
function play(s,home,away,orders=[BAT,BAT]){
 const score=[0,0],logs=[],turn=[0,0],relief=[false,false],work=[0,0],hits=[0,0];let inning=1;
 const teams=[away,home];
 function currentPitch(side){return teams[side][relief[side]?'RP':'SP']}
 function emit(text){logs.push(text)}
 for(;inning<=18;inning++){
  for(let side=0;side<2;side++){
   if(side===1&&inning>=9&&score[1]>score[0])break;
   const field=1-side,def=teams[field];
   if(!relief[field]&&((inning>=7&&work[field]>currentPitch(field).pitch[3]*1.3)||(inning>=9))){relief[field]=true;work[field]=0;emit('Inning '+inning+': '+def.RP.name+' takes over on the mound.')}
   let outs=0,bases=[null,null,null],pa=0;
   while(outs<3&&pa++<100){
    const slot=orders[side][turn[side]++%10],b=slot==='P'?currentPitch(side):teams[side][slot],p=currentPitch(field);
    work[field]+=3+Math.floor(random(s)*4);
    const fatigue=clamp((work[field]-p.pitch[3]*1.7)/150,0,.14);
    const defense=SLOTS.slice(0,8).reduce((a,k)=>a+def[k].stats[2],0)/8;
    const k=clamp(.19+(p.pitch[0]-50)*.0025-(b.contact-50)*.002-fatigue*.2,.04,.48);
    const bb=clamp(.08+(b.stats[4]-50)*.0015-(p.pitch[1]-50)*.002+fatigue*.2,.02,.22);
    const hr=clamp(.026+(b.stats[3]-50)*.0014-(p.pitch[2]-50)*.0008+fatigue*.1,.002,.14);
    const hit=clamp(.28+(b.contact-50)*.003-(defense-50)*.0016+fatigue,.12,.52);
    let result='',r=random(s);
    function run(v){if(v){score[side]++;}}
    function advance(n){const next=[null,null,null];for(let i=2;i>=0;i--)if(bases[i]){let dst=i+n;if(dst===2&&n<3&&random(s)<clamp(.35+(bases[i].stats[5]-50)*.009,.12,.8))dst++;if(dst>2)run(bases[i]);else next[dst]=bases[i]}next[n-1]=b;bases=next}
    if(r<k){outs++;result='strikes out'}
    else if(r<k+bb){if(bases[0]&&bases[1]&&bases[2])run(bases[2]);if(bases[0]&&bases[1])bases[2]=bases[1];if(bases[0])bases[1]=bases[0];bases[0]=b;result='walks'}
    else if(r<k+bb+hr){for(const x of bases)run(x);run(b);bases=[null,null,null];hits[side]++;result='HOME RUN'}
    else if(random(s)<hit){const u=random(s),n=u<.025?3:u<clamp(.22+(b.stats[1]-50)*.004,.08,.45)?2:1;advance(n);hits[side]++;result=['','singles','doubles','triples'][n]}
    else {outs++;result='is retired'}
    emit((side===0?'Top ':'Bottom ')+inning+' · '+b.name+' '+result+' · '+score[0]+'–'+score[1]);
    if(side===1&&inning>=9&&score[1]>score[0])break;
   }
   assert(pa<=100,'Inning simulation limit reached');
  }
  if(inning>=9&&score[0]!==score[1])break;
 }
 // Draws after 18 innings have no artificial winner or wager transfer.
 return {away:score[0],home:score[1],innings:Math.min(inning,18),hits,logs,won:score[1]>score[0],draw:score[1]===score[0]};
}
function gymPool(catalog,gym){const theme=GYMS[gym].theme;return catalog.filter(f=>theme==='pre-1980'?f.year<=1979:theme==='speed'?f.stats[5]>=55:theme==='defense'?f.stats[2]>=55:theme==='power'?f.stats[3]>=55:theme==='pitch'?f.pos.includes('SP')||f.pos.includes('RP'):true)}
function battle(s,catalog,gym){
 assert(Number.isInteger(gym)&&gym>=0&&gym<GYMS.length,'Unknown gym');
 assert(gym===0||s.badges.includes(gym-1),'Defeat the previous gym first');validate(s,catalog);
 const next=clone(s),ours=team(next,catalog),theirs=opponent(next,catalog,gym);
 const result=play(next,ours,theirs,[BAT,next.order]);let reward=0,prize=null;
 if(result.won){next.wins++;reward=80+gym*25+Math.min(100,result.home*5)+Math.max(0,GYMS[gym].cap-validate(s,catalog));if(!next.badges.includes(gym)){next.badges.push(gym);prize=grant(next,drawForm(next,gymPool(catalog,gym),GYMS[gym].reward))}}
 else if(!result.draw){next.losses++;reward=15+Math.min(40,result.home*4)}
 else reward=25;
 next.bp+=reward;next.last={...result,gym,reward,prize:prize?.id||null,opponent:Object.fromEntries(SLOTS.map(k=>[k,{name:theirs[k].name,year:theirs[k].year}]))};
 next.history.unshift({gym,home:result.home,away:result.away,reward,won:result.won,draw:result.draw});next.history=next.history.slice(0,100);
 validate(next,catalog);return next;
}
function wagerCandidates(s,catalog){const forms=index(catalog),used=new Set(Object.values(s.lineup));return s.collection.filter(b=>!used.has(b.id)&&s.collection.some(o=>o.id!==b.id&&forms.get(o.form).rarity===forms.get(b.form).rarity&&forms.get(o.form).pos.some(p=>forms.get(b.form).pos.includes(p))))}
function wager(s,catalog,id){
 assert(s.badges.length>=4,'Wager battles unlock after four gyms');
 const b=wagerCandidates(s,catalog).find(x=>x.id===id);assert(b,'Wager requires a spare and comparable replacement; active roster protected');
 const next=clone(s),f=index(catalog).get(b.form),gym=Math.min(next.badges.length-1,GYMS.length-1),ours=team(next,catalog),theirs=opponent(next,catalog,gym);
 const result=play(next,ours,theirs,[BAT,next.order]);let prize=null;
 if(result.won){next.wins++;const pool=catalog.filter(x=>x.rarity===f.rarity&&x.person!==f.person&&x.pos.some(p=>f.pos.includes(p)));prize=grant(next,drawForm(next,pool,f.rarity))}
 else if(!result.draw){next.losses++;next.collection=next.collection.filter(x=>x.id!==id)}
 next.last={...result,gym,reward:0,prize:prize?.id||null,wager:id,lost:!result.won&&!result.draw,opponent:Object.fromEntries(SLOTS.map(k=>[k,{name:theirs[k].name,year:theirs[k].year}]))};
 next.history.unshift({gym,home:result.home,away:result.away,reward:0,won:result.won,draw:result.draw,wager:true});next.history=next.history.slice(0,100);validate(next,catalog);return next;
}
const api={SLOTS,BAT,RARITY,PRICES,GYMS,allowance,cost,attributes,pitchStats,index,create,validate,openPack,assign,setOrder,team,battle,wagerCandidates,wager};
if(typeof module!=='undefined')module.exports=api;root.BaseMon=api;
})(globalThis);
