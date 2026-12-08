'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const M=require('../app/src/main/assets/game.js');
require('../app/src/main/assets/catalog.js');
const C=globalThis.BASEMON_CATALOG,F=M.index(C);
test('real historical catalog and canonical rarity',()=>{
 assert.ok(C.length>30000);
 assert.equal(new Set(C.map(f=>f.id)).size,C.length);
 assert.equal(new Set(C.filter(f=>f.rarity===5).map(f=>f.person)).size,23);
 assert.ok(C.some(f=>f.name==='Madison Bumgarner'&&f.year===2014&&f.feat==='Game 7 Relief'&&f.pos.includes('RP')));
 assert.ok(C.some(f=>f.name==='Babe Ruth'&&f.rarity===5));
 for(const f of C) {assert.ok(f.year>=1871&&f.year<=2025);assert.ok(f.stats.every(x=>Number.isInteger(x)&&x>=1&&x<=100));assert.ok(f.pos.every(x=>M.SLOTS.includes(x)))}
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
 assert.deepEqual(r,q);assert.equal(s.history.length,0);assert.equal(r.history.length,1);assert.ok(r.bp>0);assert.ok(r.last.logs.length>0);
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
