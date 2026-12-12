'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const M=require('../app/src/main/assets/game.js');
require('../app/src/main/assets/catalog.js');
const C=globalThis.BASEMON_CATALOG,F=M.index(C);
test('real historical catalog and canonical rarity',()=>{
 assert.ok(C.length>30000);
 assert.equal(new Set(C.map(f=>f.id)).size,C.length);
 assert.equal(new Set(C.filter(f=>f.rarity===5).map(f=>f.person)).size,28);
 for(const [names,slot] of [[['Rogers Hornsby'],'2B'],[['Eddie Collins'],'2B'],[['Nap Lajoie'],'2B'],[['Cal Ripken','Cal Ripken Jr','Cal Ripken Jr.'],'SS'],[['Ozzie Smith'],'SS']]){
  const forms=C.filter(f=>names.includes(f.name)&&f.rarity===5);
  assert.equal(new Set(forms.map(f=>f.person)).size,1,names[0]);
  assert.ok(forms.some(f=>f.pos.includes(slot)),names[0]+' position');
  assert.ok(C.filter(f=>f.person===forms[0].person).every(f=>f.rarity===5),names[0]+' all season forms');
 }
 assert.ok(C.some(f=>f.name==='Madison Bumgarner'&&f.year===2014&&f.feat==='Game 7 Relief'&&f.pos.includes('RP')));
 assert.ok(C.some(f=>f.name==='Babe Ruth'&&f.rarity===5));
 for(const f of C) {assert.ok(f.year>=1871&&f.year<=2025);assert.ok(f.stats.every(x=>Number.isInteger(x)&&x>=1&&x<=100));assert.ok(f.pos.every(x=>M.SLOTS.includes(x)))}
});
test('historical pitching workload and defense are non-degenerate',()=>{
 const pitchers=C.filter(f=>f.line[3]>0&&f.pos.some(p=>p==='SP'||p==='RP'));
 assert.ok(pitchers.length>1000);
 assert.ok(new Set(pitchers.map(f=>f.pitch[3])).size>=20);
 assert.ok(pitchers.some(f=>f.pitch[3]===92));
 assert.ok(pitchers.some(f=>f.pitch[3]>22&&f.pitch[3]<50));
 const pedro=C.find(f=>f.person==='martipe02'&&f.year===2000);
 assert.ok(pedro&&pedro.line[3]>600&&pedro.pitch[3]>=85);
 assert.ok(C.some(f=>f.stats[2]>=95));
 const kelly=C.filter(f=>f.person==='kellyki01');
 assert.ok(kelly.length&&kelly.some(f=>f.stats[2]>=40));
 for(const f of C)assert.ok(f.pitch.every(v=>Number.isInteger(v)&&v>=1&&v<=100));
});
test('starter is legal, historical, deterministic and complete',()=>{
 const s=M.create(2026,C),t=M.create(2026,C);
 assert.deepEqual(s,t);assert.equal(s.collection.length,11);assert.equal(s.bp,0);assert.equal(M.allowance(s),550);
 assert.ok(s.collection.every(b=>F.get(b.form).year<=1979));
 assert.ok(M.validate(s,C)<=550);
 assert.equal(new Set(s.collection.map(b=>F.get(b.form).person)).size,11);
 assert.equal(s.order.length,10);
 for(let seed=1;seed<=5;seed++)assert.ok(M.validate(M.create(seed,C),C)<=550);
});
test('single pulls respect minimum rarity and transactional balance',()=>{
 let s=M.create(4,C);s.bp=500000;
 for(let tier=0;tier<6;tier++){const before=s.collection.length,bp=s.bp,r=M.openPack(s,C,tier);assert.equal(s.collection.length,before);assert.equal(r.state.collection.length,before+1);assert.equal(r.state.bp,bp-M.PRICES[tier]);assert.ok(F.get(r.bobble.form).rarity>=tier);s=r.state}
 s.bp=0;assert.throws(()=>M.openPack(s,C,0),/Not enough BP/);
});
test('batting order and assignments enforced',()=>{
 const s=M.create(9,C);const o=s.order.slice().reverse(),next=M.setOrder(s,C,o);
 assert.deepEqual(next.order,o);assert.notDeepEqual(next.order,s.order);
 assert.throws(()=>M.setOrder(s,C,Array(10).fill('P')));
 assert.throws(()=>M.assign(s,C,'SS',s.lineup.SP));
});
test('seeded gym game persists replay and reward without modifying input',()=>{
 const s=M.create(42,C),r=M.battle(s,C,0),q=M.battle(s,C,0);
 assert.deepEqual(r,q);assert.equal(s.history,undefined);assert.equal(r.history,undefined);assert.ok(r.bp>0);assert.ok(r.last.logs.length>0);
 assert.ok(r.last.innings>=9&&r.last.innings<=18);assert.ok(M.validate(JSON.parse(JSON.stringify(r)),C)<=M.allowance(r));
 assert.throws(()=>M.battle(s,C,1),/previous gym/);
 assert.equal(r.last.stage,0);assert.equal(r.badges.length,0);assert.equal(r.collection.length,11);assert.equal(M.gymStage(r,0),r.last.won?1:0)
});
test('wagers locked early and active players never wagered',()=>{
 const s=M.create(10,C);
 assert.equal(M.wagerCandidates(s,C).length,0);
 assert.throws(()=>M.wager(s,C,s.lineup.C),/unlock/);
});

test('pack odds, costs and quality weighting',()=>{
 assert.equal(M.PRICES[5],100000);
 for(let tier=0;tier<6;tier++){assert.equal(M.PACK_WEIGHTS[tier].reduce((a,b)=>a+b),1000000);assert.ok(M.PACK_WEIGHTS[tier].slice(0,tier).every(x=>x===0))}
 assert.equal(M.PACK_WEIGHTS[0][5],1);
 for(const f of C){assert.ok(M.baseCost(f)>=M.FLOORS[f.rarity]);assert.ok(Math.abs(M.baseCost(f)-f.cost)<=1);assert.equal(M.cost(f,{shiny:true}),M.baseCost(f)+5)}
 const weak={...C[0],stats:Array(6).fill(30),pitch:Array(4).fill(30),contact:30},strong={...C[0],stats:Array(6).fill(80),pitch:Array(4).fill(80),contact:80};
 assert.ok(M.qualityWeight(strong,0)<M.qualityWeight(weak,0));assert.equal(M.qualityWeight(strong,5),M.qualityWeight(weak,5));
 assert.ok(M.baseCost(strong)>M.baseCost(weak));
});
test('gym progression requires every challenger, retries losses, resets on leader victory',()=>{
 const s=M.create(17,C),win={won:true,home:5,draw:false},loss={won:false,home:2,draw:false},draw={won:false,home:2,draw:true};
 for(let stage=0;stage<3;stage++){
  assert.equal(M.gymStage(s,0),stage);
  M.recordGymResult(s,C,0,loss,stage,500);assert.equal(M.gymStage(s,0),stage);
  M.recordGymResult(s,C,0,draw,stage,500);assert.equal(M.gymStage(s,0),stage);
  const r=M.recordGymResult(s,C,0,win,stage,500);assert.equal(r.cleared,false);assert.equal(s.badges.length,0);
 }
 const first=M.recordGymResult(s,C,0,win,3,500);assert.equal(first.firstClear,true);assert.ok(first.prize);assert.deepEqual(s.badges,[0]);assert.equal(M.gymStage(s,0),0);
 const count=s.collection.length;
 for(let stage=0;stage<4;stage++)M.recordGymResult(s,C,0,win,stage,500);
 assert.equal(s.collection.length,count);assert.equal(M.gymStage(s,0),0);assert.deepEqual(s.badges,[0]);
});
test('stage opponents deterministic, unique and affordable',()=>{
 const s=M.create(11,C);
 for(const gym of [0,7])for(let stage=0;stage<4;stage++){
  const roster=M.opponent(s,C,gym,stage),players=Object.values(roster);
  assert.equal(players.length,11);assert.equal(new Set(players.map(x=>x.person)).size,11);
  assert.ok(players.reduce((sum,f)=>sum+M.baseCost(f),0)<=M.stageCap(gym,stage));
  for(const slot of M.SLOTS)assert.ok(roster[slot].pos.includes(slot));
  assert.deepEqual(roster,M.opponent({...s,rng:99},C,gym,stage));
 }
});
test('legacy saves migrate without losing collection or badges',()=>{
 const s=M.create(19,C);delete s.gymProgress;s.badges=[0];const t=M.migrate(s);
 assert.deepEqual(t.collection,s.collection);assert.deepEqual(t.badges,[0]);assert.equal(M.gymStage(t,0),0);assert.equal(t.legacyRebalance,true);
});

test('gym run timings total 25 to 40 seconds',()=>{
 assert.equal(M.RUN_SECONDS[0],25);assert.equal(M.RUN_SECONDS[7],40);
 for(let gym=0;gym<M.GYMS.length;gym++){
  assert.equal([0,1,2,3].reduce((a,stage)=>a+M.stageDuration(gym,stage),0),1000*M.RUN_SECONDS[gym]);
  assert.ok([0,1,2,3].every(stage=>Number.isSafeInteger(M.stageDuration(gym,stage))));
 }
});
test('idle clock gates BP and persists exactly-once progress',()=>{
 const t=1000000,s=M.create(42,C),a=M.beginIdle(s,C,'highest',0,t);
 assert.equal(a.idle.due,t+5000);assert.equal(a.bp,s.bp);
 assert.equal(M.tick(a,C,t+4999).state,a);
 const b=M.tick(a,C,t+5000);assert.equal(b.completed,1);assert.ok(b.state.bp>a.bp);
 assert.equal(b.state.idle.battles,1);assert.equal(b.state.idle.earned,b.state.bp-a.bp);
 const saved=JSON.parse(JSON.stringify(b.state));
 assert.equal(M.tick(saved,C,t+5000).completed,0);
 const stopped=M.stopIdle(saved);assert.equal(M.tick(stopped,C,t+86400000).completed,0);
 const single=M.beginIdle(s,C,'single',0,t);const r=M.tick(single,C,t+100000,100);
 assert.equal(r.completed,1);assert.equal(r.state.idle.mode,'off');
 assert.throws(()=>M.beginIdle(s,C,'farm',0,t),/Clear this gym/);
 const batched=M.tick(a,C,t+100000,2);assert.equal(batched.completed,2);assert.ok(batched.more);
 const resumed=M.tick(batched.state,C,t+100000,100);
 const all=M.tick(a,C,t+100000,100);
 assert.deepEqual(resumed.state,all.state);
});
test('highest gym progression and League manual-only entry',()=>{
 const s=M.create(12,C);assert.equal(M.highestGym(s),0);
 assert.throws(()=>M.leagueBattle(s,C),/8 gym badges/);
 s.badges=M.GYMS.map((_,i)=>i);
 assert.equal(M.highestGym(s),19);
 const a=M.beginIdle(s,C,'highest',0,1000000);assert.equal(M.idleGym(a),19);
 const b=M.leagueBattle(a,C);assert.deepEqual(b.idle,a.idle);assert.equal(b.last.league,true);assert.equal(b.last.leagueStage,0);assert.equal(b.league.stage,b.last.won?1:0);
 assert.equal(b.badges.length,20);assert.ok(M.validate(b,C)<=M.allowance(b));
 const t=M.tick(b,C,b.idle.due,1);assert.equal(t.completed,1);assert.equal(t.state.idle.mode,'highest');assert.deepEqual(t.state.lastLeague,b.lastLeague);assert.equal(t.state.league.stage,b.league.stage);
});
test('old saves receive idle and League fields without losing collection',()=>{
 const s=M.create(3,C);delete s.idle;delete s.league;
 const a=M.migrate(s);assert.deepEqual(a.collection,s.collection);assert.equal(a.idle.mode,'off');assert.equal(a.league.stage,0);assert.equal(a.league.titles,0);
});

test('duplicate merge counts, protected copies, and exact next tier',()=>{
 let s=M.create(77,C);
 assert.deepEqual(M.MERGE_COUNTS,[5,10,15,20,25,30]);
 const add=(f,shiny=false)=>{const b={id:String(s.nextId++),form:f.id,shiny};s.collection.push(b);return b};
 for(let tier=0;tier<5;tier++){
  const f=C.find(x=>x.rarity===tier&&!s.collection.some(b=>F.get(b.form).person===x.person)),kept=add(f,true);
  for(let i=0;i<M.MERGE_COUNTS[tier];i++)add(f);
  const items=M.mergePreview(s,C,tier),ids=items.map(b=>b.id),bp=s.bp,n=s.collection.length;
  assert.equal(items.length,M.MERGE_COUNTS[tier]);assert.ok(!ids.includes(kept.id));assert.ok(items.every(b=>!b.shiny&&!Object.values(s.lineup).includes(b.id)));
  assert.throws(()=>M.mergeBobbleheads(s,C,tier,ids.slice(1)));
  const r=M.mergeBobbleheads(s,C,tier,ids);
  assert.equal(r.state.collection.length,n-ids.length+1);assert.equal(F.get(r.bobble.form).rarity,tier+1);assert.equal(r.state.bp,bp);
  assert.ok(r.state.collection.some(b=>b.id===kept.id));assert.ok(r.state.collection.every(b=>!ids.includes(b.id)));
  s=r.state;
 }
});
test('Mythical fusion preserves target season and guarantees Shiny',()=>{
 const s=M.create(78,C),f=C.find(x=>x.rarity===5),target={id:String(s.nextId++),form:f.id,shiny:false};s.collection.push(target);
 for(let i=0;i<30;i++)s.collection.push({id:String(s.nextId++),form:f.id,shiny:false});
 const ids=M.mergePreview(s,C,5,target.id).map(b=>b.id);
 assert.equal(ids.length,30);assert.ok(!ids.includes(target.id));
 const r=M.mergeBobbleheads(s,C,5,ids,target.id);
 assert.equal(r.bobble.id,target.id);assert.equal(r.bobble.form,target.form);assert.equal(r.bobble.shiny,true);assert.equal(r.state.collection.length,s.collection.length-30);
 assert.throws(()=>M.mergePreview(r.state,C,5,target.id));
});
test('sale credits BP exactly once and protects active lineup',()=>{
 const s=M.create(79,C);assert.throws(()=>M.sellBobblehead(s,C,s.lineup.C),/active lineup/);
 const f=C.find(x=>x.rarity===3),b={id:String(s.nextId++),form:f.id,shiny:true};s.collection.push(b);
 const r=M.sellBobblehead(s,C,b.id);
 assert.equal(r.amount,2000);assert.equal(r.state.bp,s.bp+2000);assert.equal(r.state.collection.length,s.collection.length-1);
 assert.throws(()=>M.sellBobblehead(r.state,C,b.id),/no longer owned/);
 assert.equal(r.state.inventoryHistory[0].kind,'sale');
});

test('League title rewards stack, use exact rarity, and backfill once',()=>{
 const s=M.create(88,C);s.league.titles=300;
 assert.deepEqual(M.titleRewardTiers(1),[0]);
 assert.deepEqual(M.titleRewardTiers(7),[0,2]);
 assert.deepEqual(M.titleRewardTiers(28),[0,2,3,4]);
 assert.deepEqual(M.titleRewardTiers(84),[0,1,2,3,4,5]);
 const initial=s.collection.length;let n=s,total=0;
 for(let i=0;i<3;i++){const r=M.tick(n,C,1000000);n=r.state;total+=r.rewardCount;assert.equal(r.more,i<2)}
 assert.equal(n.league.rewardedTitles,300);assert.equal(total,476);assert.equal(n.collection.length,initial+476);
 const counts=Array(6).fill(0);for(const b of n.collection.slice(initial))counts[F.get(b.form).rarity]++;
 assert.deepEqual(counts,[300,100,42,21,10,3]);
 assert.equal(M.tick(JSON.parse(JSON.stringify(n)),C,1000000).rewardCount,0);
});
test('independent League auto unlock and simultaneous deadline processing',()=>{
 let s=M.create(89,C);s.badges=M.GYMS.map((_,i)=>i);s.league.wins=19;
 assert.throws(()=>M.beginLeagueIdle(s,C,1000000),/20 League matches/);
 s.league.wins=20;s=M.beginIdle(s,C,'highest',0,1000000);
 const a=M.beginLeagueIdle(s,C,1000000);assert.deepEqual(a.idle,s.idle);
 a.idle.due=a.leagueIdle.due;
 assert.throws(()=>M.leagueBattle(a,C),/Stop League/);
 const due=a.leagueIdle.due,one=M.tick(a,C,due,1);assert.equal(one.gymCompleted,1);assert.equal(one.leagueCompleted,0);assert.ok(one.more);
 const two=M.tick(one.state,C,due,1);assert.equal(two.gymCompleted,0);assert.equal(two.leagueCompleted,1);assert.equal(two.state.idle.mode,'highest');assert.ok(two.state.leagueIdle.active);
 assert.equal(two.state.leagueIdle.battles,1);assert.equal(two.state.leagueIdle.due,due+M.LEAGUE_BATTLE_MS);
 assert.ok(two.state.lastLeague.reward>0);
 const all=M.tick(a,C,due,2);assert.deepEqual(all.state,two.state);
 assert.equal(M.stopIdle(two.state).leagueIdle.active,true);
 assert.equal(M.stopLeagueIdle(two.state).idle.mode,'highest');
 assert.equal(M.stopAllIdle(two.state).leagueIdle.active,false);
});
test('wager reward upgrade chances are tier-specific and preserve position',()=>{
 const synthetic=Array.from({length:6},(_,tier)=>[0,1].map(i=>({id:'f'+tier+':'+i,person:'p'+tier+':'+i,rarity:tier,pos:['C'],stats:Array(6).fill(50),pitch:Array(4).fill(50),contact:50}))).flat();
 assert.deepEqual(M.WAGER_UPGRADE,[.30,.27,.24,.20,.15,0]);
 const forms=M.index(synthetic);
 for(let tier=0;tier<6;tier++){
  const s={rng:123456,nextId:1,collection:[]};let ups=0;
  for(let i=0;i<4000;i++){const b=M.wagerPrize(s,synthetic,synthetic[tier*2]),r=forms.get(b.form).rarity;assert.ok(r===tier||r===tier+1);ups+=Number(r>tier);s.collection=[]}
  assert.ok(Math.abs(ups/4000-M.WAGER_UPGRADE[tier])<.035);
 }
});
test('manual wager leaves gym and League timers unchanged',()=>{
 let s=M.create(90,C);s.badges=M.GYMS.map((_,i)=>i);s.league.wins=20;
 const existing=s.collection[0],stake={id:String(s.nextId++),form:existing.form,shiny:false};s.collection.push(stake);
 s=M.beginIdle(s,C,'highest',0,1000000);s=M.beginLeagueIdle(s,C,1000000);
 const a=M.wager(s,C,stake.id);assert.deepEqual(a.idle,s.idle);assert.deepEqual(a.leagueIdle,s.leagueIdle);assert.equal(a.lastWager.wager,stake.id);
 if(a.lastWager.won){const b=a.collection.find(x=>x.id===a.lastWager.prize);assert.ok(b);assert.ok([F.get(stake.form).rarity,F.get(stake.form).rarity+1].includes(F.get(b.form).rarity))}
 const b=M.tick(a,C,a.idle.due,1);assert.deepEqual(b.state.lastWager,a.lastWager);
});

test('training is per owned copy, not retroactive, and capped at level 1000',()=>{
 const s=M.create(91,C),b=s.collection[0],f=F.get(b.form),legacy=JSON.parse(JSON.stringify(s));
 for(const x of legacy.collection)delete x.xp;
 legacy.wins=10000;
 assert.ok(M.migrate(legacy).collection.every(x=>M.levelOf(x)===1));
 assert.equal(M.xpForLevel(2),20);assert.equal(M.MAX_LEVEL,1000);
 const spare={id:String(s.nextId++),form:b.form,shiny:false,xp:0};s.collection.push(spare);
 M.awardXP(s,{participants:[b.id,b.id]});assert.equal(b.xp,1);assert.equal(spare.xp,0);
 b.xp=M.xpForLevel(100);assert.equal(M.levelOf(b),100);assert.equal(M.trainingBonus(b),1);
 const normal={...b,xp:0};assert.deepEqual(M.attributes(f,b),M.attributes(f,normal).map(v=>v+1));
 assert.deepEqual(M.pitchStats(f,b),M.pitchStats(f,normal).map(v=>v+1));
 assert.equal(M.cost(f,b),M.cost(f,normal));
 b.xp=M.MAX_XP;M.awardXP(s,{participants:[b.id]});assert.equal(b.xp,M.MAX_XP);assert.equal(M.levelOf(b),1000);assert.equal(M.trainingBonus(b),10);
 assert.equal(M.trainedRating(100,b),110);assert.equal(M.trainedRating(100,{...b,shiny:true}),110);
 const r=M.battle(s,C,0);assert.ok(r.lastGym.participants.length>=9);assert.equal(r.collection.find(x=>x.id===spare.id).xp,0);
 for(const x of s.collection){const y=r.collection.find(z=>z.id===x.id);assert.equal(y.xp,Math.min(M.MAX_XP,x.xp+Number(r.lastGym.participants.includes(x.id))))}
});
test('ability color boundaries, including trained ratings above 100',()=>{
 assert.deepEqual([1,29,30,49,50,69,70,99,100,101,110].map(M.abilityBand),['red','red','yellow','yellow','green','green','blue','blue','blue','white','white']);
});
test('100 League championships retroactively raise max roster allowance',()=>{
 const s=M.create(92,C);s.wins=10000;s.badges=M.GYMS.map((_,i)=>i);s.league.titles=99;
 assert.equal(M.maxAllowance(s),1500);assert.equal(M.allowance(s),1500);
 s.league.titles=100;assert.equal(M.maxAllowance(M.migrate(s)),1800);assert.equal(M.allowance(s),1800);
});
test('gym estate unlock, paid upgrades and independent defense/production',()=>{
 let s=M.create(93,C),now=1000000;assert.throws(()=>M.estateCommand(s,C,'open',now),/Win the League/);
 s.badges=M.GYMS.map((_,i)=>i);s.league.titles=1;s.league.rewardedTitles=1;s.league.wins=20;
 s=M.beginIdle(s,C,'highest',0,now);s=M.beginLeagueIdle(s,C,now);
 s=M.estateCommand(s,C,'open',now);assert.equal(s.estate.level,1);assert.ok(s.estate.defending);
 assert.throws(()=>M.estateCommand(s,C,'upgrade-gym',now),/Not enough BP/);
 s.bp=2000000;const bp=s.bp;
 s=M.estateCommand(s,C,'upgrade-gym',now);assert.equal(s.estate.level,2);assert.equal(s.bp,bp-10000);
 s=M.estateCommand(s,C,'upgrade-factory',now);assert.equal(s.estate.factoryLevel,1);assert.equal(s.bp,bp-35000);
 assert.throws(()=>M.estateCommand(s,C,'set-tier',now,1),/tier locked/);
 s=M.estateCommand(s,C,'build-shiny',now);assert.ok(s.estate.shinyBuilt);
 assert.equal(s.estate.shinyDue,now+M.SHINY_FACTORY_MS);
 const due=now+1000;s.idle.due=due;s.leagueIdle.due=due;s.estate.defenseDue=due;s.estate.factoryDue=due;
 const r=M.tick(s,C,due,4);assert.equal(r.gymCompleted,1);assert.equal(r.leagueCompleted,1);assert.equal(r.defenseCompleted,1);assert.equal(r.factoryCompleted,1);
 assert.equal(r.state.estate.defenses,1);assert.equal(r.state.estate.produced,1);assert.ok(r.state.lastDefense.reward>0);
 assert.equal(r.state.estate.shinyDue,s.estate.shinyDue);
 assert.ok(r.state.collection.some(x=>x.id===r.state.estate.lastProduced&&F.get(x.form).rarity===0));
 const paused=M.estateCommand(r.state,C,'pause-defense',due);
 assert.ok(paused.estate.producing&&paused.estate.shinyProducing&&paused.leagueIdle.active);
 assert.equal(paused.idle.mode,'highest');assert.equal(paused.estate.defending,false);
 const stopped=M.stopAllIdle(paused);assert.equal(stopped.estate.producing,false);assert.equal(stopped.estate.shinyProducing,false);
});
test('daily Shiny factory persists deadline and guarantees a Shiny',()=>{
 let s=M.create(94,C),now=1000000;s.badges=M.GYMS.map((_,i)=>i);s.league.titles=1;s.league.rewardedTitles=1;
 s=M.estateCommand(s,C,'open',now);s=M.estateCommand(s,C,'pause-defense',now);
 s.bp=M.SHINY_FACTORY_COST;s=M.estateCommand(s,C,'build-shiny',now);
 const due=s.estate.shinyDue,n=s.collection.length;
 assert.equal(M.SHINY_FACTORY_WEIGHTS.reduce((a,b)=>a+b),1000000);
 assert.equal(M.tick(s,C,due-1).state,s);
 const r=M.tick(JSON.parse(JSON.stringify(s)),C,due,1);
 assert.equal(r.shinyCompleted,1);assert.equal(r.state.collection.length,n+1);
 assert.ok(r.state.collection.find(b=>b.id===r.state.estate.lastShiny).shiny);
 assert.equal(r.state.estate.shinyDue,due+M.SHINY_FACTORY_MS);
 assert.equal(M.tick(r.state,C,due).completed,0);
 const later=M.tick(r.state,C,due+7*M.SHINY_FACTORY_MS,10);
 assert.equal(later.shinyCompleted,7);assert.equal(later.state.estate.shinyProduced,8);
});

test('automatic fusion consumes an active copy and replaces its position legally',()=>{
 const s=M.create(146,C);s.wins=1000;
 const slot=M.SLOTS.find(k=>{const b=s.collection.find(x=>x.id===s.lineup[k]);return !b.shiny&&F.get(b.form).rarity===0});
 assert.ok(slot);
 const active=s.collection.find(b=>b.id===s.lineup[slot]),old=active.id,f=F.get(active.form);
 for(let i=0;i<5;i++)s.collection.push({id:String(s.nextId++),form:f.id,shiny:false,xp:0});
 const before=s.collection.length,plan=M.planAutoMerge(s,C,0);assert.equal(plan.slot,slot);assert.ok(plan.copies.some(b=>b.id===old));
 const r=M.settleAutoMerges(s,C);assert.equal(r.count,1);assert.equal(s.collection.length,before);
 const t=r.state,newId=t.lineup[slot],b=t.collection.find(x=>x.id===newId);
 assert.notEqual(newId,old);assert.equal(F.get(b.form).rarity,1);assert.ok(F.get(b.form).pos.includes(slot));assert.ok(!t.collection.some(x=>x.id===old));
 assert.ok(t.collection.some(x=>F.get(x.form).person===f.person));assert.ok(M.validate(t,C)<=M.allowance(t));
 assert.equal(t.mergeNotices.length,1);assert.equal(t.mergeNotices[0].slot,slot);assert.equal(t.mergeNotices[0].received,newId);
 const persisted=M.migrate(JSON.parse(JSON.stringify(t)));assert.deepEqual(persisted.mergeNotices,t.mergeNotices);
 assert.equal(M.settleAutoMerges(persisted,C).count,0);
 assert.throws(()=>M.acknowledgeMerge(persisted,C,999),/out of order/);
 const done=M.acknowledgeMerge(persisted,C,persisted.mergeNotices[0].seq);assert.equal(done.mergeNotices.length,0);assert.equal(done.autoMergeCount,1);assert.equal(done.lineup[slot],newId);
});
test('automatic fusion preserves trained reserves, Shinies and identity copies',()=>{
 const s=M.create(147,C),f=C.find(x=>x.rarity===0&&!s.collection.some(b=>F.get(b.form).person===x.person));
 const add=(shiny,xp)=>{const b={id:String(s.nextId++),form:f.id,shiny,xp};s.collection.push(b);return b};
 const trained=add(false,100),shiny=add(true,0);
 for(let i=0;i<5;i++)add(false,0);
 const r=M.settleAutoMerges(s,C);assert.equal(r.count,1);assert.deepEqual(r.state.lineup,s.lineup);
 assert.ok(r.state.collection.some(b=>b.id===trained.id&&b.xp===100));assert.ok(r.state.collection.some(b=>b.id===shiny.id&&b.shiny));
 assert.equal(F.get(r.state.mergeNotices[0].form).rarity,1);
});
test('automatic fusion falls back to spare copies when no position-compatible replacement exists',()=>{
 const s=M.create(148,C),slot=M.SLOTS.find(k=>{const b=s.collection.find(x=>x.id===s.lineup[k]);return !b.shiny&&F.get(b.form).rarity===0}),active=s.collection.find(b=>b.id===s.lineup[slot]);
 assert.ok(active);
 // Exclude the active position from the reward tier without altering any current lineup assignment.
 const restricted=C.map(f=>f.rarity===1?{...f,pos:f.pos.filter(p=>p!==slot)}:f);
 const original=F.get(active.form);
 for(let i=0;i<5;i++)s.collection.push({id:String(s.nextId++),form:original.id,shiny:false,xp:0});
 // This is a separate catalog for the planning test; no original data are changed.
 const plan=M.planAutoMerge(s,restricted,0);
 assert.ok(plan);assert.equal(plan.slot,null);
 assert.ok(plan.copies.every(b=>b.id!==active.id));
 const r=M.settleAutoMerges(s,restricted);
 assert.equal(r.count,1);assert.ok(M.validate(r.state,restricted)<=M.allowance(r.state));
});
test('automatic Mythical upgrade keeps chosen copy and level',()=>{
 const s=M.create(149,C);s.wins=1000;
 const slot='C',used=new Set(s.collection.map(b=>F.get(b.form).person)),f=C.find(x=>x.rarity===5&&x.pos.includes(slot)&&!used.has(x.person));
 assert.ok(f);
 const target={id:String(s.nextId++),form:f.id,shiny:false,xp:123};s.collection.push(target);s.lineup[slot]=target.id;
 for(let i=0;i<30;i++)s.collection.push({id:String(s.nextId++),form:f.id,shiny:false,xp:0});
 const r=M.settleAutoMerges(s,C);
 assert.equal(r.count,1);assert.equal(r.state.lineup[slot],target.id);
 const b=r.state.collection.find(x=>x.id===target.id);assert.equal(b.shiny,true);assert.equal(b.xp,123);
 assert.equal(r.state.mergeNotices[0].fromTier,5);assert.equal(r.state.mergeNotices[0].slot,slot);
});

test('lineup and batting order route player names to existing owned-copy profile',()=>{
 const ui=require('node:fs').readFileSync(require('node:path').join(__dirname,'../app/src/main/assets/ui.js'),'utf8');
 const helper=ui.slice(ui.indexOf('function lineupProfile('),ui.indexOf('function lineup()'));
 const lineup=ui.slice(ui.indexOf('function lineup()'),ui.indexOf('function gyms()'));
 assert.ok(helper.includes('owned(state.lineup[slot])'));assert.ok(helper.includes("button('detail',"));assert.ok(helper.includes('attrs(b)'));
 assert.ok(lineup.includes('lineupProfile(slot)'));assert.ok(lineup.includes("lineupProfile('SP')"));assert.ok(lineup.includes("lineupProfile('RP')"));assert.ok(lineup.includes('lineupProfile(p)'));
 assert.ok(ui.includes("else if(a==='detail')detail(id)"));
});

test('change player dialog sorts high-cost first and pages eligible owned copies',()=>{
 const ui=require('node:fs').readFileSync(require('node:path').join(__dirname,'../app/src/main/assets/ui.js'),'utf8');
 assert.ok(ui.includes("changeSort='cost-desc'"));assert.ok(ui.includes('b.cost-a.cost'));assert.ok(ui.includes("id=\"change-sort\""));
 assert.ok(ui.includes('form(b).pos.includes(slot)'));assert.ok(ui.includes('items.slice(changePage*pageSize,(changePage+1)*pageSize)'));
 assert.ok(ui.includes("changeSort=ev.target.value;changePage=0"));
});

test('collection supports position sort and exact eligibility filter',()=>{
 const ui=require('node:fs').readFileSync(require('node:path').join(__dirname,'../app/src/main/assets/ui.js'),'utf8');
 const block=ui.slice(ui.indexOf('const COLLECTION_SORTS='),ui.indexOf('function mergeScreen()'));
 assert.ok(block.includes("['position','Position']"));
 assert.ok(block.includes("sort==='position'?collectionPosition(form(a))-collectionPosition(form(b))"));
 assert.ok(block.includes("positionFilter==='all'||f.pos.includes(positionFilter)"));
 assert.ok(block.includes('M.SLOTS.map(p=>'));
 assert.ok(block.includes("positionFilter=document.getElementById('collection-position').value;"));
 // Exercise the same extracted helper used by the UI, including multiposition forms.
 const helper=block.slice(block.indexOf('function collectionPosition('),block.indexOf('function duplicatePeople('));
 const rank=new Function('M',helper+';return collectionPosition;')(M);
 assert.equal(rank({pos:['RP','SP']}),M.SLOTS.indexOf('SP'));
 assert.equal(rank({pos:['SS','2B']}),M.SLOTS.indexOf('2B'));
 assert.ok(rank({pos:['C']})<rank({pos:['RP']}));
});

test('wager players sorted by descending rarity then cost, using shared tier colors',()=>{
 const ui=require('node:fs').readFileSync(require('node:path').join(__dirname,'../app/src/main/assets/ui.js'),'utf8');
 const block=ui.slice(ui.indexOf('function sortWagerPlayers('),ui.indexOf('function battleView()'));
 const helper=block.slice(0,block.indexOf('function wagerRarity('));
 const forms=new Map([['a',{rarity:0,cost:40,name:'A'}],['b',{rarity:5,cost:110,name:'B'}],['c',{rarity:4,cost:120,name:'C'}],['d',{rarity:5,cost:130,name:'D'}]]);
 const sort=new Function('form','M',helper+';return sortWagerPlayers;')(b=>forms.get(b.form),{cost:f=>f.cost});
 const pool=['a','b','c','d'].map((form,i)=>({form,id:String(i+1)}));
 assert.deepEqual(sort(pool).map(b=>b.form),['d','b','c','a']);assert.deepEqual(pool.map(b=>b.form),['a','b','c','d']);
 assert.ok(block.includes('class="rarity r'));assert.ok(block.includes('M.wagerCandidates(state,C)'));assert.ok(block.includes("selected?'':'disabled'"));assert.ok(ui.includes("const id=wagerSelected,b=M.wagerCandidates"));
});
test('collection reserve filter excludes only active owned instances',()=>{
 const ui=require('node:fs').readFileSync(require('node:path').join(__dirname,'../app/src/main/assets/ui.js'),'utf8');
 const block=ui.slice(ui.indexOf('function collection(){'),ui.indexOf('function mergeScreen()'));
 assert.ok(block.includes('new Set(Object.values(state.lineup))'));
 assert.ok(block.includes('(!reservesOnly||!active.has(b.id))'));
 assert.ok(block.includes('id="reserves-only"'));
 assert.ok(block.includes("reservesOnly=document.getElementById('reserves-only').checked;"));
 // Exercise the real filter expression with two copies of the same form.
 const expression=block.slice(block.indexOf('const active='),block.indexOf(' const tie='));
 const run=new Function('state','form','M','reservesOnly','positionFilter','filter','collectionDuplicatesOnly','duplicatePeople','collectionShinyOnly=false',expression+';return items;');
 const state={lineup:{C:'1'},collection:[{id:'1'},{id:'2'},{id:'3'}]};
 const form=b=>({name:'Example',year:1990,rarity:0,pos:b.id==='3'?['SP']:['C']});
 assert.deepEqual(run(state,form,M,true,'C','',false,()=>new Set()).map(b=>b.id),['2']);
 assert.deepEqual(run(state,form,M,false,'C','',false,()=>new Set()).map(b=>b.id),['1','2']);
 assert.deepEqual(run(state,form,M,true,'all','',false,()=>new Set()).map(b=>b.id),['2','3']);
});

test('wager profiles open the owned copy independently of stake selection',()=>{
 const ui=require('node:fs').readFileSync(require('node:path').join(__dirname,'../app/src/main/assets/ui.js'),'utf8');
 const block=ui.slice(ui.indexOf('function wagerProfile('),ui.indexOf('function battleView()'));
 const helper=block.slice(0,block.indexOf('function wagers()'));
 const profile=new Function('button','attrs','esc','form',helper+';return wagerProfile;')((action,label,attributes,cls)=>({action,label,attributes,cls}),b=>'data-id="'+b.id+'"',String,b=>({name:'Example',year:1990}));
 const link=profile({id:'42'});
 assert.equal(link.action,'detail');assert.ok(link.attributes.includes('data-id="42"'));
 assert.ok(block.includes("+'</button>'+wagerProfile(b)+'</div>'"));
 assert.ok(block.includes('wagerProfile(selected)'));
 assert.ok(ui.includes("else if(a==='detail')detail(id)"));
});

test('Shiny Factory completion queues one mandatory notice per item without changing merge counts',()=>{
 let s=M.create(195,C),now=1000000;s.badges=M.GYMS.map((_,i)=>i);s.league.titles=1;s.league.rewardedTitles=1;
 s=M.estateCommand(s,C,'open',now);s=M.estateCommand(s,C,'pause-defense',now);
 s.bp=M.SHINY_FACTORY_COST;s=M.estateCommand(s,C,'build-shiny',now);
 // Model an old save with an unacknowledged merge and no shared notice counter.
 delete s.noticeSeq;s.autoMergeCount=1;
 const f=C.find(x=>x.rarity===1);
 s.mergeNotices=[{seq:1,fromTier:0,form:f.id,shiny:false,received:'old',slot:null}];
 const due=s.estate.shinyDue;
 assert.equal(M.tick(s,C,due-1).state,s);
 const r=M.tick(s,C,due+2*M.SHINY_FACTORY_MS,3);
 assert.equal(r.shinyCompleted,3);assert.equal(r.state.autoMergeCount,1);
 assert.deepEqual(r.state.mergeNotices.map(n=>n.seq),[1,2,3,4]);
 assert.ok(r.state.mergeNotices.slice(1).every(n=>n.kind==='shiny-factory'&&n.shiny&&r.state.collection.some(b=>b.id===n.received&&b.shiny&&b.form===n.form)));
 let restored=M.migrate(JSON.parse(JSON.stringify(r.state)));
 assert.deepEqual(restored.mergeNotices,r.state.mergeNotices);
 assert.equal(M.tick(restored,C,due+2*M.SHINY_FACTORY_MS).completed,0);
 assert.throws(()=>M.acknowledgeMerge(restored,C,2),/out of order/);
 for(const seq of [1,2,3,4])restored=M.acknowledgeMerge(restored,C,seq);
 assert.equal(restored.mergeNotices.length,0);assert.equal(restored.noticeSeq,4);assert.equal(restored.autoMergeCount,1);
 const future=M.tick(restored,C,due+3*M.SHINY_FACTORY_MS,1).state;
 assert.equal(future.mergeNotices[0].seq,5);assert.equal(future.mergeNotices[0].kind,'shiny-factory');
});

test('duplicate filters count all owned copies by identity, not season or visible subset',()=>{
 const ui=require('node:fs').readFileSync(require('node:path').join(__dirname,'../app/src/main/assets/ui.js'),'utf8');
 const helper=ui.slice(ui.indexOf('function duplicatePeople('),ui.indexOf('function collection()'));
 const duplicates=new Function(helper+';return duplicatePeople;')();
 const collection=[{id:'1',form:'a'},{id:'2',form:'b'},{id:'3',form:'c'},{id:'4',form:'d'}];
 const forms={a:{person:'p1',year:1990,pos:['C'],name:'One',rarity:1},b:{person:'p1',year:1991,pos:['DH'],name:'One',rarity:1},c:{person:'p2',year:1990,pos:['C'],name:'Two',rarity:1},d:{person:'p3',year:1990,pos:['C'],name:'One',rarity:1}};
 const lookup=b=>forms[b.form];
 assert.deepEqual([...duplicates(collection,lookup)],['p1']);
 const block=ui.slice(ui.indexOf('function collection(){'),ui.indexOf('function mergeScreen()'));
 const expr=block.slice(block.indexOf('const active='),block.indexOf(' const tie='));
 const run=new Function('state','form','M','reservesOnly','positionFilter','filter','collectionDuplicatesOnly','duplicatePeople','collectionShinyOnly=false',expr+';return items;');
 const state={lineup:{C:'1'},collection};
 assert.deepEqual(run(state,lookup,M,false,'all','',true,duplicates).map(b=>b.id),['1','2']);
 assert.deepEqual(run(state,lookup,M,true,'DH','',true,duplicates).map(b=>b.id),['2']);
 assert.deepEqual(run(state,lookup,M,true,'C','',true,duplicates).map(b=>b.id),[]);
 assert.deepEqual(run(state,lookup,M,false,'all','',false,duplicates).map(b=>b.id),['1','2','3','4']);
 const wager=ui.slice(ui.indexOf('function wagers(){'),ui.indexOf('function battleView()'));
 assert.ok(wager.includes('duplicatePeople(state.collection,form)'));
 assert.ok(wager.includes('eligible.filter(b=>!wagerDuplicatesOnly||duplicates.has(form(b).person))'));
 assert.ok(wager.includes('if(!selected)wagerSelected=null'));
 assert.ok(wager.includes('id="wager-duplicates-only"'));
 assert.ok(block.includes('id="collection-duplicates-only"'));
});

test('Shiny fusion recipes require exact ingredients and Brilliant is fusion-exclusive',()=>{
 let s=M.create(202,C);s.wins=1000;
 assert.deepEqual(M.SHINY_COUNTS,[1,2,3,4,5,6]);
 for(let tier=0;tier<6;tier++){
  s=M.setFusionReserve(s,C,tier,true);
  const f=C.find(x=>x.rarity===tier&&!s.collection.some(b=>F.get(b.form).person===x.person));
  assert.ok(f);
  const add=shiny=>{const b={id:String(s.nextId++),form:f.id,shiny,xp:0};s.collection.push(b);return b};
  const keeper=add(false);
  for(let i=0;i<M.SHINY_COUNTS[tier];i++)add(true);
  for(let i=0;i<M.MERGE_COUNTS[tier]-M.SHINY_COUNTS[tier];i++)add(false);
  const p=M.shinyFusionPlan(s,C,tier),ids=[...p.shiny,...p.normals].map(b=>b.id);
  assert.ok(p.ready);assert.equal(ids.length,M.MERGE_COUNTS[tier]);assert.equal(p.shiny.length,tier+1);
  assert.equal(M.planAutoMerge(s,C,tier),null);
  assert.throws(()=>M.shinyFusion(s,C,tier,ids.slice(1)),/Ingredients changed/);
  const r=M.shinyFusion(s,C,tier,ids);
  assert.ok(r.bobble.shiny);assert.equal(!!r.bobble.brilliant,tier===5);
  assert.equal(F.get(r.bobble.form).rarity,Math.min(5,tier+1));assert.equal(r.bobble.xp,0);
  assert.ok(r.state.collection.some(b=>b.id===keeper.id)||r.state.collection.some(b=>F.get(b.form).person===f.person));
  assert.equal(r.state.collection.length,s.collection.length-ids.length+1);
  assert.equal(r.state.mergeNotices.at(-1).kind,'shiny-fusion');
  s=r.state;
 }
 const brilliant=s.collection.find(b=>b.brilliant);assert.ok(brilliant);
 const f=F.get(brilliant.form);assert.ok(M.attributes(f,brilliant).every(x=>x>=120&&x<=130));
 assert.equal(M.trainedRating(100,{...brilliant,xp:M.MAX_XP}),140);
 assert.equal(M.cost(f,brilliant),M.baseCost(f)+M.BRILLIANT_COST_BONUS);
 assert.ok(!M.wagerCandidates(s,C).some(b=>b.id===brilliant.id));
 assert.ok(!M.shinyFusionPlan(s,C,5).shiny.some(b=>b.id===brilliant.id));
 assert.ok(M.validate(M.migrate(JSON.parse(JSON.stringify(s))),C,false,true));
 s.bp=100000;const pack=M.openPack(s,C,5);assert.ok(!pack.bobble.brilliant);
});

test('tab navigation nudges toward clipped neighbors and keeps active tab visible',()=>{
 const ui=require('node:fs').readFileSync(require('node:path').join(__dirname,'../app/src/main/assets/ui.js'),'utf8');
 const helper=ui.slice(ui.indexOf('function navScrollTarget('),ui.indexOf('function nudgeNav('));
 const target=new Function(helper+';return navScrollTarget;')();
 const tabs=Array.from({length:10},(_,i)=>({left:10+i*75,right:80+i*75}));
 // League is index 5. Selecting it at the right edge reveals My Gym and Packs.
 const right=target(tabs,5,0,410,350);
 assert.ok(right>0);assert.ok(tabs[5].left>=right);assert.ok(tabs[7].right<=right+410);
 const left=target(tabs,4,300,410,350);
 assert.ok(left<300);assert.ok(tabs[2].left>=left);assert.ok(tabs[4].right<=left+410);
 const narrow=target(tabs,5,250,130,630);
 assert.ok(tabs[5].left>=narrow&&tabs[5].right<=narrow+130);
 assert.equal(target(tabs,3,0,760,0),0);
 assert.ok(ui.includes('render();nudgeNav(screen)'));
 assert.ok(ui.includes('nav.children.length!==NAV_TABS.length'));
});

test('personal gym extends to level 100 with longer challenger intervals and preserved early prices',()=>{
 let s=M.create(207,C),now=1000000;s.badges=M.GYMS.map((_,i)=>i);s.league.titles=1;s.league.rewardedTitles=1;
 assert.equal(M.MAX_GYM_LEVEL,100);assert.equal(M.GYM_UPGRADE_COST.length,100);
 assert.deepEqual(M.GYM_UPGRADE_COST.slice(0,10),[0,10000,25000,50000,100000,250000,500000,1000000,2000000,5000000]);
 s=M.estateCommand(s,C,'open',now);assert.equal(s.estate.defenseDue,now+120000);
 s.bp=3000000000;
 const startBP=s.bp;
 for(let level=2;level<=100;level++){
  const price=M.GYM_UPGRADE_COST[level-1],before=s.bp;
  s=M.estateCommand(s,C,'upgrade-gym',now);
  assert.equal(s.estate.level,level);assert.equal(s.bp,before-price);
  assert.equal(M.defenseDuration(s.estate),(121-level)*1000);
  assert.equal(s.estate.defenseDue,now+(121-level)*1000);
 }
 assert.equal(startBP-s.bp,M.GYM_UPGRADE_COST.reduce((a,b)=>a+b,0));
 assert.equal(M.GYM_UPGRADE_COST[99],50000000);
 assert.throws(()=>M.estateCommand(s,C,'upgrade-gym',now),/fully upgraded/);
 const due=s.estate.defenseDue,restored=M.migrate(JSON.parse(JSON.stringify(s)));
 assert.equal(restored.estate.level,100);assert.equal(restored.estate.defenseDue,due);
 const r=M.tick(restored,C,due,1);assert.equal(r.defenseCompleted,1);
 assert.equal(r.state.estate.defenseDue,due+21000);
 assert.ok([2500,5000,10000].includes(r.state.lastDefense.reward));
});


test('ordinary factory uses revised tier intervals and preserves an existing deadline',()=>{
 const durations=[120000,300000,900000,2700000,10800000,43200000];
 assert.deepEqual(M.FACTORY_MS,durations);
 assert.equal(M.SHINY_FACTORY_MS,86400000);
 let s=M.create(95,C),now=1000000;
 s.badges=M.GYMS.map((_,i)=>i);s.league.titles=1;s.league.rewardedTitles=1;
 s=M.estateCommand(s,C,'open',now);s=M.estateCommand(s,C,'pause-defense',now);
 s.bp=M.FACTORY_UPGRADE_COST.reduce((a,b)=>a+b,0);
 for(let i=0;i<6;i++)s=M.estateCommand(s,C,'upgrade-factory',now);
 assert.equal(s.estate.factoryDue,now+durations[0]);
 for(let tier=0;tier<6;tier++){
  s=M.estateCommand(s,C,'set-tier',now,tier);
  const due=now+durations[tier];
  assert.equal(M.factoryDuration(s.estate),durations[tier]);
  assert.equal(s.estate.factoryDue,due);
  assert.equal(M.tick(s,C,due-1).factoryCompleted,0);
  const r=M.tick(s,C,due,1);
  assert.equal(r.factoryCompleted,1);
  assert.equal(r.state.estate.factoryDue,due+durations[tier]);
  assert.equal(F.get(r.state.collection.find(b=>b.id===r.state.estate.lastProduced).form).rarity,tier);
 }
 s.estate.factoryDue=now+86400000;
 const saved=M.migrate(JSON.parse(JSON.stringify(s)));
 assert.equal(saved.estate.factoryDue,now+86400000);
 const r=M.tick(saved,C,saved.estate.factoryDue,1);
 assert.equal(r.factoryCompleted,1);
 assert.equal(r.state.estate.factoryDue,saved.estate.factoryDue+durations[5]);
});


test('personal gym defenses stop after nine innings and correctly reward draws',()=>{
 const now=1000000;let s=M.create(93,C);
 s.badges=M.GYMS.map((_,i)=>i);s.league.titles=1;s.league.rewardedTitles=1;
 s=M.estateCommand(s,C,'open',now);
 let drawn=false;
 for(let seed=1;seed<=200;seed++){
  const initial={...s,rng:Math.imul(seed,0x9e3779b9)>>>0};
  const next=M.defenseBattle(initial,C),r=next.lastDefense,e=next.estate;
  assert.equal(r.innings,9);
  assert.equal(e.defenses,s.estate.defenses+1);
  assert.equal(e.draws,s.estate.draws+(r.draw?1:0));
  assert.equal(e.wins,s.estate.wins+(r.won?1:0));
  assert.equal(e.losses,s.estate.losses+(!r.won&&!r.draw?1:0));
  assert.equal(r.draw,r.home===r.away);
  const reward=(r.won?100:r.draw?50:25)*e.level;
  assert.equal(r.reward,reward);assert.equal(next.bp-s.bp,reward);
  if(r.draw){drawn=true;break;}
 }
 assert.ok(drawn,'Expected at least one real nine-inning draw in seeded defenses');
});


test('League auto-challenge uses ten-second intervals and accounts for BP per hour',()=>{
 assert.equal(M.LEAGUE_BATTLE_MS,10000);
 let s=M.create(89,C),now=1000000;s.badges=M.GYMS.map((_,i)=>i);s.league.wins=20;
 s=M.beginLeagueIdle(s,C,now);
 assert.equal(s.leagueIdle.due,now+10000);
 assert.equal(M.tick(s,C,now+9999).leagueCompleted,0);
 const r=M.tick(s,C,now+10000,1);
 assert.equal(r.leagueCompleted,1);
 assert.equal(r.state.leagueIdle.elapsed,10000);
 assert.equal(r.state.leagueIdle.earned,r.state.lastLeague.reward);
 assert.equal(r.state.leagueIdle.due,now+20000);
 const ui=require('node:fs').readFileSync(require('node:path').join(__dirname,'../app/src/main/assets/ui.js'),'utf8');
 const block=ui.slice(ui.indexOf('if(state.leagueIdle.active){',ui.indexOf('function updateIdleStatus()')),ui.indexOf('const e=state.estate;',ui.indexOf('function updateIdleStatus()')));
 assert.ok(block.includes('Math.round(i.earned*3600000/i.elapsed)'));
 assert.ok(block.includes("money(rate)+' BP/h"));
});


test('legacy weekly Shiny deadline preserves progress and switches to daily cycles',()=>{
 const now=1000000,day=86400000,hour=3600000;
 let s=M.create(94,C);
 s.badges=M.GYMS.map((_,i)=>i);s.league.titles=1;s.league.rewardedTitles=1;
 s=M.estateCommand(s,C,'open',now);s=M.estateCommand(s,C,'pause-defense',now);
 s.bp=M.SHINY_FACTORY_COST;s=M.estateCommand(s,C,'build-shiny',now);
 assert.equal(s.estate.shinyDue,now+day);
 const daily=s.estate.shinyDue;
 assert.equal(M.repairShinyDeadline(s,now),s);
 s.estate.shinyDue=now+7*day-hour;
 const old=s.estate.shinyDue;
 const repaired=M.tick(s,C,now);
 assert.equal(repaired.shinyCompleted,0);
 assert.equal(s.estate.shinyDue,old);
 assert.equal(repaired.state.estate.shinyDue,daily-hour);
 const saved=M.migrate(JSON.parse(JSON.stringify(repaired.state))),due=saved.estate.shinyDue;
 assert.equal(M.repairShinyDeadline(saved,now),saved);
 assert.equal(M.tick(saved,C,due-1).shinyCompleted,0);
 const r=M.tick(saved,C,due+3*day,10);
 assert.equal(r.shinyCompleted,4);
 assert.equal(r.state.estate.shinyDue,due+4*day);
 assert.ok(r.state.collection.slice(saved.collection.length).every(b=>b.shiny));
 assert.equal(r.state.mergeNotices.filter(n=>n.kind==='shiny-factory').length,4);
 assert.equal(M.tick(r.state,C,due+3*day).shinyCompleted,0);
 const overdue={...s,estate:{...s.estate,shinyDue:now+2*day}};
 const immediate=M.tick(overdue,C,now,1);
 assert.equal(immediate.shinyCompleted,1);
 assert.equal(immediate.state.estate.shinyDue,now+day);
 const paused={...s,estate:{...s.estate,shinyProducing:false,shinyDue:0}};
 assert.equal(M.repairShinyDeadline(paused,now),paused);
 const alreadyDue={...s,estate:{...s.estate,shinyDue:now-1}};
 assert.equal(M.repairShinyDeadline(alreadyDue,now),alreadyDue);
});


test('collection Shiny / Brilliant filter combines with existing filters',()=>{
 const ui=require('node:fs').readFileSync(require('node:path').join(__dirname,'../app/src/main/assets/ui.js'),'utf8');
 const block=ui.slice(ui.indexOf('function collection(){'),ui.indexOf('function mergeScreen()'));
 const expr=block.slice(block.indexOf('const active='),block.indexOf(' const tie='));
 const helper=ui.slice(ui.indexOf('function duplicatePeople('),ui.indexOf('function collection()'));
 const duplicates=new Function(helper+';return duplicatePeople;')();
 const run=new Function('state','form','M','reservesOnly','positionFilter','filter','collectionDuplicatesOnly','duplicatePeople','collectionShinyOnly',expr+';return items;');
 const state={lineup:{C:'2'},collection:[{id:'1'},{id:'2',shiny:true},{id:'3',brilliant:true},{id:'4',shiny:true},{id:'5'}]};
 const form=b=>({person:['1','2','3'].includes(b.id)?'p1':'p'+b.id,name:b.id==='4'?'Other':'Example',year:1990,rarity:5,pos:b.id==='4'?['SP']:['C']});
 const ids=(reserve,pos,search,dup,shiny)=>run(state,form,M,reserve,pos,search,dup,duplicates,shiny).map(b=>b.id);
 assert.deepEqual(ids(false,'all','',false,false),['1','2','3','4','5']);
 assert.deepEqual(ids(false,'all','',false,true),['2','3','4']);
 assert.deepEqual(ids(true,'C','',true,true),['3']);
 assert.deepEqual(ids(false,'all','Other',false,true),['4']);
 assert.deepEqual(ids(false,'SP','',true,true),[]);
 assert.ok(block.includes('id="collection-shiny-only"'));
 assert.ok(block.includes("collectionShinyOnly=document.getElementById('collection-shiny-only').checked;page=0;render()"));
 assert.ok(block.includes("'collection-duplicates-only','collection-shiny-only'].includes"));
});


test('automatic position-player bench ranks effective ability and excludes starter identities and a wager stake',()=>{
 const make=(id,person,pos,value)=>({id,person,name:person,year:1990,rarity:5,pos,stats:Array(6).fill(value),pitch:Array(4).fill(50),contact:value});
 const catalog=M.SLOTS.map((slot,i)=>make('starter'+i,'starter'+i,[slot],50));
 catalog.push(make('same','starter0',['C'],100),make('low','low',['C'],60),make('shiny','shiny',['C','1B'],58),make('brilliant','brilliant',['C','1B'],40),make('other','other',['1B'],65),make('pitch','pitch',['SP'],99));
 const collection=catalog.map((f,i)=>({id:String(i+1),form:f.id,shiny:f.id==='shiny'||f.id==='brilliant',brilliant:f.id==='brilliant',xp:0}));
 const s={lineup:Object.fromEntries(M.SLOTS.map((slot,i)=>[slot,collection[i].id])),collection};
 const bench=M.benchCandidates(s,catalog);
 assert.deepEqual(bench.C.map(p=>p.id),['brilliant']);
 assert.deepEqual(bench['1B'].map(p=>p.id),['other']);
 assert.equal(bench.SS.length,0);
 assert.ok(!bench.SP);
 assert.equal(M.benchCandidates(s,catalog,collection.find(b=>b.form==='brilliant').id).C[0].id,'shiny');
});
test('fatigue substitutions use each identity once, preserve starters, and award XP only to participants',()=>{
 const p=(person,slot,hp=1)=>({id:person,person,name:person,owned:person,pos:[slot],stats:[hp,50,50,50,50,50],pitch:[50,50,50,90],contact:50});
 const home=Object.fromEntries(M.SLOTS.map(slot=>[slot,p('h'+slot,slot)]));
 const away=Object.fromEntries(M.SLOTS.map(slot=>[slot,p('a'+slot,slot)]));
 const utility={...p('utility','C',100),pos:['C','1B']},other=p('other','1B',100),spare=p('unused','C',100);
 const bench={C:[utility,spare],'1B':[utility,other]};
 const before=JSON.stringify(home),r=M.play({rng:123456},home,away,[M.BAT,M.BAT],9,bench);
 assert.equal(r.innings,9);assert.equal(JSON.stringify(home),before);
 assert.equal(r.substitutions.length,2);
 assert.equal(new Set(r.substitutions.map(x=>x.in)).size,2);
 assert.equal(new Set(r.substitutions.map(x=>x.slot)).size,2);
 assert.ok(r.substitutions.every(x=>x.inning>=2&&r.participants.includes(x.in)));
 assert.ok(r.logs.some(l=>l.includes('(fatigue)')));
 const entered=r.substitutions.map(x=>x.in);
 const unused=[utility,other,spare].find(x=>!entered.includes(x.owned));
 const s={collection:[...entered,unused.owned].map(id=>({id,xp:0}))};
 M.awardXP(s,r);assert.deepEqual(s.collection.map(b=>b.xp),[1,1,0]);
 assert.ok(M.positionFatigue(home.C,10)>0);
 assert.equal(M.positionFatigue(home.C,0),0);
 assert.ok(M.positionFatigueLimit(utility)>M.positionFatigueLimit(home.C));
});

test('Shiny reward dialog displays the actual produced bobblehead and requires acknowledgement',()=>{
 const ui=require('node:fs').readFileSync(require('node:path').join(__dirname,'../app/src/main/assets/ui.js'),'utf8');
 const block=ui.slice(ui.indexOf('function showMergeNotice(){'),ui.indexOf('function lineupProfile('));
 const f=C.find(x=>x.rarity===5);
 const n={seq:1,kind:'shiny-factory',form:f.id,shiny:true,received:'123',slot:null};
 let existing=null,shown=0,prevented=false;
 const document={getElementById:()=>existing,createElement:()=>({dataset:{},setAttribute(){},addEventListener(type,cb){if(type==='cancel')cb({preventDefault(){prevented=true}})},showModal(){shown++},remove(){existing=null}}),body:{append(d){existing=d}}};
 const state={mergeNotices:[n]};
 const run=new Function('state','document','F','M','esc','variantName','toy','button',block+';showMergeNotice();');
 const render=()=>run(state,document,F,M,String,()=> 'Mythical Shiny',()=> 'bobblehead',(_,label)=>label);
 render();
 assert.equal(shown,1);assert.ok(prevented);
 assert.ok(existing.innerHTML.includes('A new Shiny has arrived!'));
 assert.ok(existing.innerHTML.includes(f.name));
 assert.ok(existing.innerHTML.includes(String(f.year)));
 assert.ok(existing.innerHTML.includes('Mythical Shiny'));
 assert.ok(existing.innerHTML.includes('Tap to continue'));
 assert.ok(!existing.innerHTML.includes('seven-day'));
 render();assert.equal(shown,1);
 state.mergeNotices.shift();render();assert.equal(existing,null);
 // Reward notices remain queued during offline settlement and are shown
 // as soon as the last batch has been checkpointed.
 const pump=ui.slice(ui.indexOf('function pump(){'),ui.indexOf("document.addEventListener('click'"));
 assert.ok(pump.includes('catchingUp=r.more||more'));
 assert.ok(pump.includes('if(!catchingUp)showMergeNotice();if(catchingUp)setTimeout(pump,0)'));
 assert.ok(ui.includes('M.repairShinyDeadline(M.migrate(JSON.parse(raw)),Date.now())'));
});

test('random duplicate wager and repeat plans stay at the original rarity',()=>{
 let s=M.create(90,C);s.badges=[0,1,2,3,4,5,6,7];
 const active=s.collection[0],af=F.get(active.form),tier=af.rarity;
 const used=new Set(s.collection.map(b=>F.get(b.form).person));
 const other=C.find(f=>f.rarity===tier&&!used.has(f.person)&&f.pos.some(p=>af.pos.includes(p)));
 assert.ok(other);
 const add=(f,shiny=false)=>{const b={id:String(s.nextId++),form:f.id,shiny,xp:0};s.collection.push(b);return b};
 const first=add(af),second=add(af,true),third=add(other),fourth=add(other);
 const singleton=C.find(f=>f.rarity===tier&&!used.has(f.person)&&f.person!==other.person&&f.pos.some(p=>af.pos.includes(p)));
 const lone=add(singleton);
 const ids=M.randomWagerPools(s,C)[tier].map(b=>b.id);
 assert.deepEqual(new Set(ids),new Set([first.id,third.id,fourth.id]));
 assert.ok(!ids.includes(active.id)&&!ids.includes(lone.id));
 const before=JSON.stringify(s),plan=M.randomWagerPlan(s,C,tier);
 assert.ok(ids.includes(plan.id));assert.equal(JSON.stringify(s),before);
 assert.deepEqual(plan,M.randomWagerPlan(s,C,tier));
 assert.equal(M.randomWagerPlan(s,C,(tier+1)%6),null);
 assert.throws(()=>M.randomWager(s,C,tier,'not-the-stake'),/changed/);
 const outcome=M.randomWager(s,C,tier,plan.id);
 assert.equal(outcome.lastWager.wager,plan.id);assert.equal(outcome.lastWager.stakeTier,tier);
 assert.equal(JSON.stringify(s),before);
 // Explicitly exercise a surviving stake and a lost stake independently of the seeded result.
 const won={wager:first.id,stakeTier:tier,lost:false};
 assert.equal(M.repeatWagerPlan(s,C,won).id,first.id);
 const lost={wager:first.id,stakeTier:tier,lost:true};
 const after={...s,collection:s.collection.filter(b=>b.id!==first.id),lastWager:lost};
 const next=M.repeatWagerPlan(after,C);
 assert.ok([third.id,fourth.id].includes(next.id));
 assert.ok(M.wagerCandidates(s,C).some(b=>b.id===second.id),'Manual Shiny wagering remains available');
 assert.equal(M.repeatWagerPlan(s,C,{wager:second.id,stakeTier:tier,lost:false}).id,second.id);
 assert.equal(next.tier,tier);
 assert.throws(()=>M.repeatWager(after,C,first.id),/changed/);
 const repeat=M.repeatWager(after,C,next.id);
 assert.equal(repeat.lastWager.wager,next.id);assert.equal(repeat.lastWager.stakeTier,tier);
 const empty={...after,collection:s.collection.filter(b=>!ids.includes(b.id)),lastWager:lost};
 assert.equal(M.repeatWagerPlan(empty,C),null);
 assert.throws(()=>M.repeatWager(empty,C,first.id),/No eligible duplicate/);
});
test('wager random and repeat controls require explicit stake confirmation',()=>{
 const ui=require('node:fs').readFileSync(require('node:path').join(__dirname,'../app/src/main/assets/ui.js'),'utf8');
 assert.ok(ui.includes('M.randomWagerPools(state,C,eligible)'));
 assert.ok(ui.includes("button('wager-random','Wager random'"));
 assert.ok(ui.includes("button('wager-repeat','Repeat wager · '"));
 assert.ok(ui.includes('r.wager?repeatWagerControls(r)'));
 assert.ok(ui.includes("if(confirm('Permanently risk '+f.name"));
 assert.ok(ui.includes('M.repeatWager(state,C,plan.id)'));
 assert.ok(ui.includes('M.randomWager(state,C,tier,plan.id)'));
});

test('random wagers never risk Shiny or Brilliant copies, even if they are the only duplicates',()=>{
 const catalog=[{id:'myth',person:'myth',rarity:5,pos:['C']}];
 const shiny={id:'1',form:'myth',shiny:true},brilliant={id:'2',form:'myth',shiny:true,brilliant:true};
 const state={rng:123,badges:[0,1,2,3],lineup:{},collection:[shiny,brilliant]};
 assert.ok(M.wagerCandidates(state,catalog).some(b=>b.id===shiny.id));
 assert.equal(M.randomWagerPools(state,catalog)[5].length,0);
 assert.equal(M.randomWagerPlan(state,catalog,5),null);
 assert.equal(M.repeatWagerPlan(state,catalog,{wager:'3',stakeTier:5,lost:true}),null);
 const normal={id:'3',form:'myth',shiny:false};
 const mixed={...state,collection:[shiny,brilliant,normal]};
 assert.deepEqual(M.randomWagerPools(mixed,catalog)[5].map(b=>b.id),['3']);
 for(let rng=0;rng<100;rng++)assert.equal(M.randomWagerPlan({...mixed,rng},catalog,5).id,'3');
 assert.equal(M.repeatWagerPlan(mixed,catalog,{wager:'4',stakeTier:5,lost:true}).id,'3');
});

test('battle commentary stays manually scrollable and repeat wager sits beside skip',()=>{
 const ui=require('node:fs').readFileSync(require('node:path').join(__dirname,'../app/src/main/assets/ui.js'),'utf8');
 const block=ui.slice(ui.indexOf('function battleView(){'),ui.indexOf('function modal('));
 assert.ok(!block.includes('scrollTop')&&!block.includes('scrollIntoView')&&!block.includes('scrollTo('));
 assert.ok(block.includes('log.append(div)'));
 assert.ok(block.includes('class="row battle-actions"'));
 assert.ok(block.includes('id="skip-result"'));
 assert.ok(block.includes('id="repeat-wager" disabled'));
 const view=block.slice(0,block.indexOf('function repeatWagerControls'));
 assert.ok(view.indexOf("button('skip','Skip to result'")<view.indexOf("button('wager-repeat','Repeat wager · '"));
 const helper=block.slice(block.indexOf('function repeatWagerControls'),block.indexOf('function finishBattle'));
 const repeat={disabled:true},document={getElementById:id=>id==='repeat-wager'?repeat:null};
 const state={},r={wager:'1',stakeTier:0,lost:true};
 const run=(plan)=>new Function('state','C','M','document','esc','button','r',helper+';return repeatWagerControls(r);')(state,[],{RARITY:['Common'],repeatWagerPlan:()=>plan},document,String,(_,label)=>label,r);
 assert.ok(run({id:'2'}).includes('Next random eligible duplicate'));assert.equal(repeat.disabled,false);
 assert.ok(run(null).includes('No eligible stake remains'));assert.equal(repeat.disabled,true);
 assert.ok(block.includes('if(skip)skip.disabled=true'));
});
test('repeat wager starts immediately while initial random wagers still confirm',()=>{
 const ui=require('node:fs').readFileSync(require('node:path').join(__dirname,'../app/src/main/assets/ui.js'),'utf8');
 const repeat=ui.slice(ui.indexOf("else if(a==='wager-repeat')"),ui.indexOf("else if(a==='wager-random')"));
 assert.ok(repeat.includes('save(M.repeatWager(state,C,plan.id))'));
 assert.ok(!repeat.includes('confirm('));
 assert.ok(repeat.includes("screen='Battle';render()"));
 const random=ui.slice(ui.indexOf("else if(a==='wager-random')"),ui.indexOf("else if(a==='wager'){"));
 assert.ok(random.includes('if(confirm('));
 assert.ok(random.includes('save(M.randomWager(state,C,tier,plan.id))'));
});


test('automatic bench has unique identities and maximizes coverage then ability',()=>{
 const make=(id,person,pos,value)=>({id,person,name:person,year:1990,rarity:5,pos,stats:Array(6).fill(value),pitch:Array(4).fill(50),contact:value});
 const catalog=M.SLOTS.map((slot,i)=>make('starter'+i,'starter'+i,[slot],50));
 catalog.push(make('trout17','trout',['CF','DH'],95),make('trout19','trout',['DH'],99),
  make('fox33','fox',['1B','SS'],90),make('fox34','fox',['1B'],95),
  make('first','first',['1B'],60),make('dh','dh',['DH'],55),
  make('catcher','catcher',['C'],65),make('activeClone','starter0',['C'],100));
 const collection=catalog.map((f,i)=>({id:String(i+1),form:f.id,shiny:false,xp:0}));
 const s={lineup:Object.fromEntries(M.SLOTS.map((slot,i)=>[slot,collection[i].id])),collection};
 const bench=M.benchCandidates(s,catalog);
 const all=Object.values(bench).flat();
 assert.equal(all.length,5);
 assert.equal(new Set(all.map(p=>p.person)).size,all.length);
 assert.equal(new Set(all.map(p=>p.owned)).size,all.length);
 assert.equal(bench.CF[0].id,'trout17');
 assert.equal(bench.DH[0].id,'dh');
 assert.equal(bench.SS[0].id,'fox33');
 assert.equal(bench['1B'][0].id,'first');
 assert.equal(bench.C[0].id,'catcher');
 assert.ok(Object.entries(bench).every(([slot,ps])=>ps.length<=1&&ps.every(p=>p.pos.includes(slot))));
 // With two alternative assignments, choose the stronger combined team.
 const extra=make('cf','cf',['CF'],98);catalog.push(extra);collection.push({id:String(collection.length+1),form:extra.id,shiny:false,xp:0});
 // index caches immutable catalogs: use a new catalog array for the extended fixture.
 const stronger=M.benchCandidates(s,catalog.slice());
 assert.equal(stronger.CF[0].id,'cf');assert.equal(stronger.DH[0].id,'trout19');
 const excluded=M.benchCandidates(s,catalog.slice(),collection.find(b=>b.form==='trout19').id);
 assert.equal(excluded.DH[0].id,'trout17');
 assert.equal(excluded.CF[0].id,'cf');
 assert.equal(new Set(Object.values(excluded).flat().map(p=>p.person)).size,Object.values(excluded).flat().length);
 // Every real substitution must use its designated slot's reserve.
 const home=M.team(s,catalog.slice()),away=Object.fromEntries(M.SLOTS.map(slot=>[slot,{...home[slot],owned:undefined,person:'away'+slot}]));
 const played=M.play({rng:123456},home,away,[M.BAT,M.BAT],9,stronger);
 assert.ok(played.substitutions.length>0);
 assert.ok(played.substitutions.every(sub=>stronger[sub.slot][0].owned===sub.in));
});

test('bulk packs preserve seeded single-pull odds, cost and atomicity',()=>{
 const s=M.create(4,C);s.bp=100000000;
 assert.deepEqual(M.PACK_QUANTITIES,[1,10,100,1000]);
 for(const tier of [0,2,5]){
  let single=s;const bobbles=[];
  for(let i=0;i<10;i++){const r=M.openPack(single,C,tier);single=r.state;bobbles.push(r.bobble)}
  const bulk=M.openPacks(s,C,tier,10);
  assert.deepEqual(bulk.bobbles,bobbles);
  assert.deepEqual(bulk.state,single);
 }
 for(const q of [100,1000]){
  const r=M.openPacks(s,C,0,q);
  assert.equal(r.bobbles.length,q);
  assert.equal(r.state.collection.length,s.collection.length+q);
  assert.equal(r.state.bp,s.bp-M.PRICES[0]*q);
  assert.equal(new Set(r.bobbles.map(b=>b.id)).size,q);
 }
 const before=JSON.stringify(s);
 assert.throws(()=>M.openPacks(s,C,0,9),/quantity/);
 assert.throws(()=>M.openPacks({...s,bp:999},C,0,10),/Not enough BP/);
 assert.equal(JSON.stringify(s),before);
});
test('bulk pack summary consolidates automatic merges and retains only Shiny reward cards',()=>{
 let s=M.create(4,C);s.bp=100000000;
 const raw=M.openPacks(s,C,0,100);
 const expected=raw.bobbles.filter(b=>b.shiny);
 let settled=raw.state,more,count=0;
 do{const r=M.settleAutoMerges(settled,C,256);settled=r.state;more=r.more;count+=r.count}while(more);
 const r=M.openBulkPacks(s,C,0,100);
 assert.deepEqual(r.shinies,expected);
 assert.equal(r.mergeCount,count);
 assert.deepEqual(r.state.collection,settled.collection);
 assert.equal(r.state.bp,s.bp-M.PRICES[0]*100);
 assert.equal(r.state.mergeNotices.length,s.mergeNotices.length);
 assert.ok(r.mergeShinies.every(b=>b.shiny));
 assert.equal(M.settleAutoMerges(r.state,C).count,0);
 const ui=require('node:fs').readFileSync(require('node:path').join(__dirname,'../app/src/main/assets/ui.js'),'utf8');
 const block=ui.slice(ui.indexOf('function bulkPackSummary('),ui.indexOf('function ',ui.indexOf('function bulkPackSummary(')+10));
 const summary=new Function('money','esc','M','figure',block+';return bulkPackSummary;')(String,String,M,b=>'<card>'+b.id+'</card>');
 const html=summary({quantity:10,price:1000,shinies:[{id:'shiny'}],mergeShinies:[],mergeCount:0,lineupChanges:0},0);
 assert.ok(html.includes('<card>shiny</card>'));assert.ok(html.includes('1 Shinies pulled'));
 assert.ok(summary({quantity:10,price:1000,shinies:[],mergeShinies:[],mergeCount:0,lineupChanges:0},0).includes('No Shinies pulled'));
});

test('auto wagers run bounded instantaneous batches at a fixed rarity and stop when exhausted',()=>{
 let s=M.create(90,C);s.badges=[0,1,2,3,4,5,6,7];
 const active=s.collection[0],tier=F.get(active.form).rarity;
 const add=(shiny)=>{const b={id:String(s.nextId++),form:active.form,shiny,xp:0};s.collection.push(b);return b};
 const protectedShiny=add(true);for(let i=0;i<4;i++)add(false);
 // Reserve the tier so the initial fixture cannot be consumed by auto exchanges.
 s.fusionReserve[tier]=true;
 const before=JSON.stringify(s),r=M.autoWagerBatch(s,C,tier,3);
 assert.equal(JSON.stringify(s),before);
 assert.ok(r.battles>=1&&r.battles<=3);
 assert.equal(r.wins+r.losses+r.draws,r.battles);
 assert.equal(r.state.lastWager.stakeTier,tier);
 assert.ok(r.state.collection.some(b=>b.id===protectedShiny.id));
 assert.ok(Object.values(s.lineup).every(id=>r.state.collection.some(b=>b.id===id)));
 assert.equal(r.state.history,undefined);assert.ok(r.state.lastWager.wager);
 assert.equal(r.state.mergeNotices.length,0);
 assert.deepEqual(r.state.idle,s.idle);assert.deepEqual(r.state.leagueIdle,s.leagueIdle);
 const empty={...s,collection:s.collection.filter(b=>b.shiny||Object.values(s.lineup).includes(b.id))};
 const done=M.autoWagerBatch(empty,C,tier,3);
 assert.equal(done.battles,0);assert.equal(done.exhausted,true);
 assert.throws(()=>M.autoWagerBatch(s,C,tier,9),/batch/);
});
test('auto wager Shiny rewards are granted and counted without popups',()=>{
 let s=M.create(90,C);s.badges=[0,1,2,3,4,5,6,7];
 const a=s.collection[0],tier=F.get(a.form).rarity;
 s.collection.push({id:String(s.nextId++),form:a.form,shiny:false,xp:0});s.fusionReserve[tier]=true;
 // Search deterministic seeds until a genuine Shiny win is drawn.
 let hit=null;
 for(let seed=1;seed<=40000&&!hit;seed++){
  const r=M.autoWagerBatch({...s,rng:Math.imul(seed,0x9e3779b9)>>>0},C,tier,1);
  if(r.shinies>0)hit=r;
 }
 assert.ok(hit,'Expected a seeded Shiny wager prize');
 assert.equal(hit.shinies,1);
 assert.equal(hit.state.mergeNotices.length,0);
 assert.ok(hit.state.collection.some(b=>b.id===hit.state.lastWager.prize&&b.shiny));
 const restored=M.migrate(JSON.parse(JSON.stringify(hit.state)));
 M.validate(restored,C,false,true);
 assert.equal(restored.mergeNotices.length,0);
});
test('auto wager controls use the saved scheduler without a foreground-only loop',()=>{
 const ui=require('node:fs').readFileSync(require('node:path').join(__dirname,'../app/src/main/assets/ui.js'),'utf8');
 assert.ok(ui.includes("button('wager-auto-start','Auto wager'"));
 assert.ok(ui.includes("button('wager-auto-stop','Stop auto wagers'"));
 assert.ok(ui.includes('M.beginAutoWager(state,C,tier,Date.now())'));
 assert.ok(ui.includes('save(M.stopAutoWager(state))'));
 assert.ok(ui.includes('state.autoWager?.active'));
 assert.ok(!ui.includes('scheduleAutoWager('));
 assert.equal(M.AUTO_WAGER_MS,10000);
});

test('page sale sells only exact displayed ordinary spare IDs and credits BP once',()=>{
 const s=M.create(79,C),f=C.find(x=>x.rarity===5);
 const add=(shiny=false,brilliant=false)=>{const b={id:String(s.nextId++),form:f.id,shiny,brilliant,xp:0};s.collection.push(b);return b};
 const normal=add(),second=add(),shiny=add(true),brilliant=add(true,true),outside=add();
 const ids=[s.lineup.C,normal.id,second.id,shiny.id,brilliant.id];
 const before=JSON.stringify(s),plan=M.pageSalePlan(s,C,ids);
 assert.deepEqual(plan.items.map(b=>b.id),[normal.id,second.id]);
 assert.equal(plan.amount,2*M.SELL_BP[5]);assert.equal(plan.protectedCount,3);
 const r=M.sellPage(s,C,ids);
 assert.equal(JSON.stringify(s),before);
 assert.equal(r.count,2);assert.equal(r.state.bp,s.bp+plan.amount);
 assert.deepEqual(r.state.lineup,s.lineup);
 assert.ok([shiny.id,brilliant.id,outside.id,s.lineup.C].every(id=>r.state.collection.some(b=>b.id===id)));
 assert.ok(!r.state.collection.some(b=>b.id===normal.id||b.id===second.id));
 assert.equal(r.state.inventoryHistory.filter(h=>h.kind==='sale').length,2);
 assert.throws(()=>M.sellPage(r.state,C,ids),/page changed/);
 assert.throws(()=>M.sellPage(s,C,[normal.id,normal.id]),/Invalid collection page/);
 assert.throws(()=>M.sellPage(s,C,Array.from({length:21},(_,i)=>String(i))),/Invalid collection page/);
 assert.throws(()=>M.sellPage(s,C,[shiny.id,brilliant.id,s.lineup.C]),/No eligible/);
 assert.equal(M.sellBobblehead(s,C,shiny.id).amount,2*M.SELL_BP[5]);
});
test('collection page sale uses the same filtered and sorted slice as the displayed cards',()=>{
 const ui=require('node:fs').readFileSync(require('node:path').join(__dirname,'../app/src/main/assets/ui.js'),'utf8');
 const block=ui.slice(ui.indexOf('function collection(){'),ui.indexOf('function applyCollectionFilters()'));
 assert.ok(block.includes('visible=items.slice(page*20,page*20+20)'));
 assert.ok(block.includes('visibleIds=visible.map(b=>b.id)'));
 assert.ok(block.includes('M.pageSalePlan(state,C,visibleIds)'));
 assert.ok(block.includes('visible.map(figure)'));
 assert.ok(block.includes("button('sell-page','Sell all on this page'"));
 const handler=ui.slice(ui.indexOf("else if(a==='sell-page')"),ui.indexOf("else if(a==='sell'){"));
 assert.ok(handler.includes('b.dataset.ids'));
 assert.ok(handler.includes('if(confirm('));
 assert.ok(handler.includes('M.sellPage(state,C,ids)'));
});

test('three appearance themes persist independently of collection data',()=>{
 const fs=require('node:fs'),path=require('node:path');
 const ui=fs.readFileSync(path.join(__dirname,'../app/src/main/assets/ui.js'),'utf8');
 const block=ui.slice(ui.indexOf("const THEMES="),ui.indexOf('function save(next)'));
 const document={documentElement:{dataset:{}}};let stored='light';
 const storage={loadTheme:()=>stored,saveTheme:v=>{stored=v}};
 const helper=new Function('document','globalThis','BaseMonStorage','localStorage',block+';return {applyTheme,readTheme,themePanel};')(document,{BaseMonStorage:storage},storage,{});
 assert.equal(document.documentElement.dataset.theme,'light');
 assert.ok(helper.themePanel().includes('aria-pressed="true"'));
 assert.equal(helper.applyTheme('dark'),true);
 assert.equal(stored,'dark');assert.equal(document.documentElement.dataset.theme,'dark');
 assert.equal(helper.applyTheme('green'),true);assert.equal(stored,'green');
 assert.equal(helper.applyTheme('invalid'),false);assert.equal(stored,'green');
 stored='invalid';assert.equal(helper.readTheme(),'green');
 const css=fs.readFileSync(path.join(__dirname,'../app/src/main/assets/style.css'),'utf8');
 assert.ok(css.includes('html[data-theme="dark"]'));assert.ok(css.includes('html[data-theme="light"]'));
 assert.ok(css.includes('color-scheme:light'));assert.ok(css.includes('color-scheme:dark'));
 assert.ok(css.includes('html[data-theme="light"] .ability-white .bar'));
 const java=fs.readFileSync(path.join(__dirname,'../app/src/main/java/com/basemon/game/MainActivity.java'),'utf8');
 assert.ok(java.includes('getSharedPreferences(APPEARANCE,MODE_PRIVATE)'));
 assert.ok(java.includes('applyNativeTheme(savedTheme())'));
 assert.ok(ui.includes("if(a==='theme'){if(applyTheme(b.dataset.theme))render();return}"));
});

test('whole-rarity sale is exact-tier, atomic, and not limited to twenty players',()=>{
 const s=M.create(79,C),myth=C.find(x=>x.rarity===5),rare=C.find(x=>x.rarity===2);
 const add=(f,shiny=false,brilliant=false)=>{const b={id:String(s.nextId++),form:f.id,shiny,brilliant,xp:0};s.collection.push(b);return b};
 const normal=Array.from({length:125},()=>add(myth)),shiny=add(myth,true),brilliant=add(myth,true,true),outside=add(rare);
 const before=JSON.stringify(s),plan=M.raritySalePlan(s,C,5);
 assert.equal(plan.items.length,125);assert.equal(plan.amount,125*M.SELL_BP[5]);
 assert.ok(plan.protectedCount>=2);
 const r=M.sellRarity(s,C,5);
 assert.equal(JSON.stringify(s),before);
 assert.equal(r.count,125);assert.equal(r.state.bp,s.bp+plan.amount);
 assert.deepEqual(r.state.lineup,s.lineup);
 assert.ok([shiny.id,brilliant.id,outside.id,...Object.values(s.lineup)].every(id=>r.state.collection.some(b=>b.id===id)));
 const sold=new Set(normal.map(b=>b.id));
 assert.ok(!r.state.collection.some(b=>sold.has(b.id)));
 assert.equal(r.state.inventoryHistory.length,100);
 assert.equal(r.state.inventoryHistory[0].id,normal.at(-1).id);
 assert.throws(()=>M.sellRarity(r.state,C,5),/No eligible/);
 assert.throws(()=>M.sellRarity(s,C,6),/Invalid sale rarity/);
 const starterTier=F.get(s.collection[0].form).rarity;
 const starterSale=M.raritySalePlan(s,C,starterTier);
 assert.ok(!starterSale.items.some(b=>Object.values(s.lineup).includes(b.id)));
});
test('rarity sale dropdown previews all eligible copies and confirms before selling',()=>{
 const ui=require('node:fs').readFileSync(require('node:path').join(__dirname,'../app/src/main/assets/ui.js'),'utf8');
 const block=ui.slice(ui.indexOf('function raritySaleControls(){'),ui.indexOf('function collection(){'));
 assert.ok(block.includes('id="sale-rarity"'));assert.ok(block.includes('M.RARITY.map'));
 assert.ok(block.includes('M.raritySalePlan(state,C,Number(saleRarity))'));
 assert.ok(block.includes("button('sell-rarity','Sell all of selected rarity'"));
 const handler=ui.slice(ui.indexOf("else if(a==='sell-rarity')"),ui.indexOf("else if(a==='sell-page')"));
 assert.ok(handler.includes('if(confirm('));assert.ok(handler.includes('M.sellRarity(state,C,tier)'));
 assert.ok(handler.includes('Current filters and pages do not limit this sale'));
});

test('auto wagers preserve deadline and stats across restart and stop when exhausted',()=>{
 let s=M.create(90,C);s.badges=[0,1,2,3,4,5,6,7];
 const a=s.collection[0],tier=F.get(a.form).rarity,now=1000000;
 const add=(shiny)=>{const b={id:String(s.nextId++),form:a.form,shiny,xp:0};s.collection.push(b);return b};
 const protectedShiny=add(true);for(let i=0;i<20;i++)add(false);
 s.fusionReserve.fill(true);
 const started=M.beginAutoWager(s,C,tier,now);assert.equal(started.autoWager.due,now+10000);
 assert.equal(s.autoWager.active,false);assert.equal(M.tick(started,C,now+9999).state,started);
 const restored=M.migrate(JSON.parse(JSON.stringify(started)));
 const fast=M.tick(restored,C,now+60000,64);
 assert.ok(fast.wagerCompleted>0);assert.ok(fast.wagerCompleted<=6);
 assert.equal(fast.state.autoWager.battles,fast.wagerCompleted);
 assert.equal(fast.state.autoWager.wins+fast.state.autoWager.losses+fast.state.autoWager.draws,fast.state.autoWager.battles);
 assert.ok(fast.state.collection.some(b=>b.id===protectedShiny.id));assert.equal(fast.state.mergeNotices.length,0);
 let slow=restored;
 for(let i=0;i<6;i++)slow=M.tick(slow,C,now+60000,1).state;
 assert.deepEqual(fast.state,slow);
 assert.equal(M.tick(fast.state,C,now+60000).completed,0);
 const stopped=M.stopAutoWager(fast.state);assert.equal(stopped.autoWager.active,false);assert.equal(stopped.autoWager.due,0);
 assert.equal(M.tick(stopped,C,now+86400000).wagerCompleted,0);
 const empty=M.migrate(restored);empty.collection=empty.collection.filter(b=>Object.values(empty.lineup).includes(b.id)||b.shiny);
 const end=M.tick(empty,C,now+10000);assert.equal(end.wagerCompleted,0);assert.equal(end.state.autoWager.active,false);assert.equal(end.state.autoWager.reason,'No eligible duplicates remain');
 const capped=M.tick(restored,C,now+3*M.OFFLINE_MS,1);
 if(capped.state.autoWager.active)assert.equal(capped.state.autoWager.due,now+2*M.OFFLINE_MS+20000);
 const legacy=M.migrate({...s,autoWager:undefined});assert.equal(legacy.autoWager.active,false);
});
test('offline wager settlement preserves unrelated queued Shiny notifications',()=>{
 let s=M.create(90,C);s.badges=[0,1,2,3,4,5,6,7];const a=s.collection[0],tier=F.get(a.form).rarity,now=1000000;
 s.collection.push({id:String(s.nextId++),form:a.form,shiny:false,xp:0});s.fusionReserve.fill(true);
 s.mergeNotices.push({seq:++s.noticeSeq,kind:'shiny-factory',form:a.form,shiny:true,received:a.id,slot:null});
 s=M.beginAutoWager(s,C,tier,now);
 const r=M.tick(s,C,now+10000,1);assert.equal(r.wagerCompleted,1);assert.deepEqual(r.state.mergeNotices,s.mergeNotices);
});

test('natural Shiny chance is one in 512, with exact seeded threshold',()=>{
 assert.equal(M.SHINY_DENOMINATOR,512);
 const fs=require('node:fs'),path=require('node:path');
 const game=fs.readFileSync(path.join(__dirname,'../app/src/main/assets/game.js'),'utf8');
 const block=game.slice(game.indexOf('const SHINY_DENOMINATOR='),game.indexOf('function validate('));
 const grantAt=value=>new Function('random',block+';return grant;')(()=>value)({nextId:1,collection:[]},{id:'test'});
 assert.equal(grantAt(0).shiny,true);
 assert.equal(grantAt(1/512-1/4294967296).shiny,true);
 assert.equal(grantAt(1/512).shiny,false);
 assert.equal(grantAt(0.007).shiny,false);
 const ui=fs.readFileSync(path.join(__dirname,'../app/src/main/assets/ui.js'),'utf8');
 assert.ok(ui.includes('money(M.SHINY_DENOMINATOR)'));
 assert.equal(M.SHINY_FACTORY_MS,86400000);
});

test('expanded campaign migrates old saves without taking away titles or facilities',()=>{
 let s=M.create(93,C);s.badges=M.GYMS.map((_,i)=>i);s.league.titles=100;s.league.rewardedTitles=99;s.league.wins=400;
 s=M.estateCommand(s,C,'open',1000000);s=M.beginLeagueIdle(s,C,1000000);
 s.badges=s.badges.slice(0,8);s.gymProgress=s.gymProgress.slice(0,8);s.gymProgress[7]=2;s.league.stage=3;
 const old=JSON.stringify(s),r=M.migrate(s);
 assert.equal(JSON.stringify(s),old);assert.equal(r.gymProgress.length,20);assert.equal(r.gymProgress[7],2);assert.equal(r.gymProgress[8],0);
 assert.equal(r.league.titles,100);assert.equal(r.league.stage,3);assert.equal(r.leagueIdle.active,true);assert.equal(r.leagueIdle.due,s.leagueIdle.due);
 assert.deepEqual(r.estate,s.estate);assert.deepEqual(r.collection,s.collection);assert.equal(r.bp,s.bp);assert.equal(M.maxAllowance(r),1800);
 assert.ok(M.estateUnlocked(r));assert.equal(M.highestGym(r),8);M.validate(r,C,false,true);
 assert.ok(M.leagueUnlocked(r));assert.ok(M.beginLeagueIdle(M.stopLeagueIdle(r),C,1000000).leagueIdle.active);
 const rewards=M.grantTitleRewards(r,C);
 assert.deepEqual(rewards.map(x=>x.tier),[0,1,2,3,4]);assert.equal(r.league.rewardedTitles,100);
 assert.deepEqual(M.grantTitleRewards(r,C),[]);
});
test('expanded gym and League rosters, rewards, and cap progression',()=>{
 assert.equal(M.GYMS.length,20);assert.equal(M.LEAGUE.length,14);assert.equal(M.RUN_SECONDS.length,20);
 const s=M.create(21,C),win={won:true,draw:false,home:5};
 for(const i of [8,13,19]){
  const spec=M.GYMS[i],roster=M.opponent(s,C,i,3);
  assert.equal(new Set(Object.values(roster).map(p=>p.person)).size,11);
  assert.ok(Object.values(roster).reduce((a,p)=>a+p.cost,0)<=spec.cap);
  const old=s.bp,r=M.recordGymResult(s,C,i,win,3,500);
  assert.ok(r.firstClear);assert.ok(r.reward>=spec.firstBP);assert.equal(s.bp-old,r.reward);
  assert.ok(F.get(s.collection.find(b=>b.id===r.prize).form).rarity>=spec.reward);
 }
 for(const i of [0,7,13]){
  const roster=M.opponent(s,C,M.GYMS.length+i,3),ps=Object.values(roster);
  assert.equal(new Set(ps.map(p=>p.person)).size,11);
  assert.ok(ps.reduce((a,p)=>a+p.cost,0)<=M.LEAGUE[i].cap);
  assert.ok(ps.some(p=>p.shiny));assert.ok(ps.every(p=>p.stats.every(x=>x<=M.MAX_ABILITY)));
 }
 const final=M.opponent(s,C,M.GYMS.length+13,3);
 assert.ok(Object.values(final).some(p=>p.brilliant));
 assert.equal(M.LEAGUE.at(-1).cap,1800);
 assert.equal(M.leagueReward(13,win),2050);
 assert.equal(M.leagueReward(13,{draw:true}),205);assert.equal(M.leagueReward(13,{}),410);
 assert.equal(M.LEAGUE.reduce((a,_,i)=>a+M.leagueReward(i,win),0),19600);
});

test('eight original badges unlock expanded League even after campaign migration',()=>{const s=M.create(42,C);s.badges=Array.from({length:8},(_,i)=>i);s.league.wins=20;assert.ok(M.leagueUnlocked(s));assert.ok(M.leagueBattle(s,C).lastLeague);assert.ok(M.beginLeagueIdle(s,C,1000000).leagueIdle.active);s.badges.pop();assert.equal(M.leagueUnlocked(s),false);assert.throws(()=>M.leagueBattle(s,C),/8 gym badges/);});

test('optimized catch-up preserves exact seeded outcomes across training milestones and independent clocks',()=>{
 let s=M.create(93,C),now=1000000;s.badges=M.GYMS.map((_,i)=>i);s.league.titles=1;s.league.rewardedTitles=1;s.league.wins=20;
 s=M.beginIdle(s,C,'highest',0,now);s=M.beginLeagueIdle(s,C,now);s=M.estateCommand(s,C,'open',now);
 s.bp=10000000;s=M.estateCommand(s,C,'upgrade-factory',now);
 for(const b of s.collection)b.xp=M.xpForLevel(100)-1;
 for(let i=0;i<25;i++){const f=C.find(x=>x.rarity===2&&x.pos.includes(M.SLOTS[i%9]));s.collection.push({id:String(s.nextId++),form:f.id,shiny:false,xp:M.xpForLevel(100)-1})}
 const before=JSON.stringify(s),until=now+600000,fast=M.tick(s,C,until,1000);
 let slow=s,count=0;
 for(let i=0;i<1000;i++){const r=M.tick(slow,C,until,1);slow=r.state;count+=r.completed;if(!r.more)break}
 assert.equal(JSON.stringify(s),before);
 assert.equal(fast.completed,count);assert.deepEqual(fast.state,slow);
 assert.ok(fast.gymCompleted>0&&fast.leagueCompleted>0&&fast.defenseCompleted>0&&fast.factoryCompleted>0);
 assert.ok(fast.state.collection.some(b=>M.levelOf(b)>=100));
});
test('offline catch-up consolidates checkpoints without changing merge cadence',()=>{
 const ui=require('node:fs').readFileSync(require('node:path').join(__dirname,'../app/src/main/assets/ui.js'),'utf8');
 const block=ui.slice(ui.indexOf('function pump(){'),ui.indexOf("document.addEventListener('click'"));
 assert.ok(block.includes('M.tick(next,C,now,24)'));
 assert.ok(block.includes('M.settleAutoMerges(step.state,C)'));
 assert.ok(block.includes('if(changed)checkpoint(next,more)'));
 assert.ok(block.includes('performance.now()-started>=100'));
 assert.ok(block.includes('if(catchingUp)setTimeout(pump,0)'));
});

test('offline pump defers reward notices only while catch-up is unfinished',()=>{
 const ui=require('node:fs').readFileSync(require('node:path').join(__dirname,'../app/src/main/assets/ui.js'),'utf8');
 const block=ui.slice(ui.indexOf('function pump(){'),ui.indexOf("document.addEventListener('click'"));
 let step=0,shown=0,scheduled=0,saved=0;
 const fake={tick(s){step++;return {state:{...s,bp:s.bp+10},completed:1,gymCompleted:0,rewardCount:0,more:step<2}},settleAutoMerges(s){return {state:s,more:false}}};
 const run=new Function('M','performance','setTimeout','onShow','onSave',`let state={idle:{mode:'off'},bp:0},C=[],mergeWork=false,catchingUp=false,pumpBusy=false,catchupCount=0,screen='Home',battleKind='last';const header=()=>{},updateIdleStatus=()=>{},notify=()=>{},showMergeNotice=onShow,checkpoint=(s,more)=>{state=s;mergeWork=more;onSave()};${block};return {pump,status:()=>({catchingUp,catchupCount,bp:state.bp})};`);
 let clock=0;const h=run(fake,{now:()=>{clock+=101;return clock}},()=>scheduled++,()=>shown++,()=>saved++);
 h.pump();assert.equal(shown,0);assert.equal(scheduled,1);assert.equal(saved,1);assert.equal(h.status().catchingUp,true);
 h.pump();assert.equal(shown,1);assert.equal(scheduled,1);assert.equal(saved,2);assert.deepEqual(h.status(),{catchingUp:false,catchupCount:0,bp:20});
});

test('heritage UI uses true progression and all six automation states',()=>{
 const fs=require('node:fs'),path=require('node:path');
 const ui=fs.readFileSync(path.join(__dirname,'../app/src/main/assets/ui.js'),'utf8');
 const block=ui.slice(ui.indexOf('function dashboardValues('),ui.indexOf('function automationMarkup('));
 const values=new Function('M','money','timeLeft',block+';return dashboardValues;')(M,String,ms=>String(ms));
 const s=M.create(88,C);s.idle.mode='highest';s.idle.earned=100;s.idle.elapsed=36000;s.leagueIdle.active=true;s.leagueIdle.earned=1000;s.leagueIdle.elapsed=360000;s.estate.shinyProducing=true;s.estate.shinyDue=2000;
 const d=values(s,1000);
 assert.equal(d.collection,'11');assert.equal(d.bpRate,'20000');assert.equal(d.shiny,'1000');assert.equal(d.automation.length,6);
 assert.ok(d.automation.find(([n,on])=>n==='Gyms'&&on));
 assert.ok(d.automation.find(([n,on])=>n==='Wagers'&&!on));
 assert.ok(ui.includes('function updateHomeDashboard()'));assert.ok(ui.includes('data-screen="My Gym"'));
 const css=fs.readFileSync(path.join(__dirname,'../app/src/main/assets/style.css'),'utf8');
 assert.ok(css.includes('url("stadium.svg")'));assert.ok(css.includes('.figure.shiny'));assert.ok(css.includes('.figure.brilliant'));
 assert.ok(css.includes('position:fixed;top:auto;bottom:0'));assert.ok(fs.existsSync(path.join(__dirname,'../app/src/main/assets/stadium.svg')));
});
test('heritage collectible cards retain canonical rarity, level, cost and profile action',()=>{
 const ui=require('node:fs').readFileSync(require('node:path').join(__dirname,'../app/src/main/assets/ui.js'),'utf8');
 const block=ui.slice(ui.indexOf('function toy('),ui.indexOf('const NAV_TABS='));
 const esc=v=>String(v??'').replace(/[<>&"]/g,'');
 const card=new Function('M','form','esc','button','attrs',block+';return figure;')(M,b=>F.get(b.form),esc,(a,l,attr)=>'<button data-action="'+a+'" '+attr+'>'+l+'</button>',b=>'data-id="'+b.id+'"');
 const f=C.find(x=>x.rarity===5),b={id:'123',form:f.id,shiny:true,brilliant:true,xp:0};
 const html=card(b);assert.ok(html.includes('tier-6 shiny brilliant'));assert.ok(html.includes('Brilliant Mythical'));assert.ok(html.includes(f.name));assert.ok(html.includes('data-id="123"'));assert.ok(html.includes('data-action="detail"'));assert.ok(html.includes('<svg'));assert.ok(html.includes(String(M.cost(f,b))));
});

test('retired match history is discarded on migration without changing progression or replay',()=>{
 const s=M.battle(M.create(42,C),C,0);
 const old={...s,history:Array.from({length:100},()=>({gym:0,home:3,away:2,reward:50,won:true}))};
 const copy=JSON.stringify(old),migrated=M.migrate(old);
 assert.equal(JSON.stringify(old),copy);
 assert.equal(migrated.history,undefined);
 assert.deepEqual(migrated,s);
 assert.ok(migrated.lastGym.logs.length>0);
 M.validate(migrated,C,false,true);
 const next=M.battle(migrated,C,0);
 assert.equal(next.history,undefined);
 assert.equal(next.wins+next.losses,s.wins+s.losses+Number(!next.last.draw));
 assert.ok(next.lastGym.logs.length>0);
 assert.deepEqual(next.inventoryHistory,s.inventoryHistory);
});
test('History tab and per-match history writes are removed, while battle replay remains',()=>{
 const fs=require('node:fs'),path=require('node:path');
 const ui=fs.readFileSync(path.join(__dirname,'../app/src/main/assets/ui.js'),'utf8');
 const game=fs.readFileSync(path.join(__dirname,'../app/src/main/assets/game.js'),'utf8');
 const tabs=new Function(ui.slice(ui.indexOf('const NAV_TABS='),ui.indexOf('function header()'))+';return NAV_TABS;')();
 assert.deepEqual(tabs,['Home','Collection','Merge','Lineup','Gyms','League','My Gym','Packs','Wagers']);
 assert.ok(!ui.includes('function history()'));
 assert.ok(ui.includes('Battle:battleView'));
 assert.ok(!game.includes('next.history.unshift'));
 assert.ok(!game.includes('next.history.slice'));
 assert.ok(game.includes('next.inventoryHistory'));
});
