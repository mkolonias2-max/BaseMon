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
 if(r.last.won){assert.ok(r.badges.includes(0));assert.equal(r.collection.length,12)}
});
test('wagers locked early and active players never wagered',()=>{
 const s=M.create(10,C);
 assert.equal(M.wagerCandidates(s,C).length,0);
 assert.throws(()=>M.wager(s,C,s.lineup.C),/unlock/);
});
