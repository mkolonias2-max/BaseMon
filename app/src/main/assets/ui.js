(function(){
'use strict';
const app=document.getElementById('app'),wallet=document.getElementById('wallet'),nav=document.getElementById('nav'),notice=document.getElementById('notice');
const M=globalThis.BaseMon,C=globalThis.BASEMON_CATALOG;
if(!M||!Array.isArray(C)||!C.length){app.textContent='Historical catalog unavailable. Install a verified BaseMon build.';return}
const F=M.index(C),esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=n=>n.toLocaleString('en-US');
let state=null,screen='Home',page=0,filter='',sort='newest',positionFilter='all',reservesOnly=false,collectionDuplicatesOnly=false,collectionShinyOnly=false,saleRarity='',wagerDuplicatesOnly=false,selectedSlot='C',changeSort='cost-desc',changePage=0,wagerPage=0,wagerSelected=null,playback=null,noticeTimer=null,replay=null,catchingUp=false,pumpBusy=false,battleKind='last',mergeWork=false,fusionPreview=null;
const storage={load(){return globalThis.BaseMonStorage?BaseMonStorage.load():localStorage.getItem('basemon-v1')||''},write(s){if(globalThis.BaseMonStorage)return BaseMonStorage.write(s);localStorage.setItem('basemon-v1',s);return true}};
let autoWager=null,autoWagerTimer=null,autoWagerRefresh=0,catchupCount=0;
const THEMES=['green','dark','light'];
function readTheme(){
 try{
  const value=globalThis.BaseMonStorage?BaseMonStorage.loadTheme():localStorage.getItem('basemon-theme');
  return THEMES.includes(value)?value:'green';
 }catch(_){return 'green'}
}
let appearance=readTheme();
function applyTheme(value,persist=true){
 if(!THEMES.includes(value))return false;
 appearance=value;document.documentElement.dataset.theme=value;
 if(persist){
  try{if(globalThis.BaseMonStorage)BaseMonStorage.saveTheme(value);else localStorage.setItem('basemon-theme',value)}catch(_){}
 }
 return true;
}
applyTheme(appearance,false);
function themePanel(){
 return '<div class="panel"><h2>Appearance</h2><div class="theme-options" role="group" aria-label="App theme">'+THEMES.map(value=>'<button class="theme-option '+(appearance===value?'primary':'')+'" data-action="theme" data-theme="'+value+'" aria-pressed="'+(appearance===value)+'"><span class="theme-swatch '+value+'" aria-hidden="true"></span>'+value[0].toUpperCase()+value.slice(1)+'</button>').join('')+'</div></div>';
}
function checkpoint(next,more){M.validate(next,C,false,true);if(!storage.write(JSON.stringify(next)))throw Error('Save failed; previous game is unchanged');state=next;mergeWork=more}
function save(next){M.validate(next,C,false,true);const r=M.settleAutoMerges(next,C);checkpoint(r.state,r.more)}
function notify(msg){notice.textContent=msg;notice.classList.add('show');clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>notice.classList.remove('show'),4000)}
function form(b){return F.get(b.form)}
function owned(id){return state.collection.find(x=>x.id===id)}
function button(action,label,attrs='',cls=''){return '<button class="'+cls+'" data-action="'+action+'" '+attrs+'>'+esc(label)+'</button>'}
function attrs(b){return 'data-id="'+esc(b.id)+'"'}
function toy(b){const f=form(b);return '<div class="toy" aria-hidden="true"><div class="base"></div><div class="body">'+esc(f.year%100)+'</div><div class="spring"></div><div class="head"><div class="hat"></div><div class="eyes"></div></div></div>'}
function variantName(b){return b.brilliant?'Brilliant Mythical':M.RARITY[form(b).rarity]+(b.shiny?' · ✦ Shiny':'')}
function figure(b){const f=form(b);return '<article class="figure '+(b.brilliant?'shiny brilliant':b.shiny?'shiny':'')+'"><span class="rarity r'+(b.brilliant?'6':f.rarity)+'">'+esc(variantName(b))+'</span>'+toy(b)+'<strong>'+esc(f.name)+'</strong><small>'+f.year+' · '+esc(f.pos.join('/'))+'</small><div class="tagline">Cost '+M.cost(f,b)+' · Lv '+M.levelOf(b)+(f.feat?' · '+esc(f.feat):'')+'</div>'+button('detail','View bobblehead',attrs(b))+'</article>'}
const NAV_TABS=['Home','Collection','Merge','Lineup','Gyms','League','My Gym','Packs','Wagers','History'];
function header(){
 wallet.innerHTML=state?'<strong>'+money(state.bp)+' BP</strong>Cap '+M.allowance(state)+' / '+M.maxAllowance(state):'';
 if(!state){nav.replaceChildren();return}
 // Keep the existing scroll container and tab elements intact during automatic updates.
 if(nav.children.length!==NAV_TABS.length)nav.innerHTML=NAV_TABS.map(x=>button('nav',x,'data-screen="'+x+'"',screen===x?'active':'')).join('');
 for(const tab of nav.children){const selected=tab.dataset.screen===screen;tab.classList.toggle('active',selected);if(selected)tab.setAttribute('aria-current','page');else tab.removeAttribute('aria-current')}
}
function navScrollTarget(tabs,i,scroll,width,maxScroll){
 if(i<0||i>=tabs.length||width<=0)return scroll;
 const selected=tabs[i],left=tabs[Math.max(0,i-2)],right=tabs[Math.min(tabs.length-1,i+2)],pad=10;
 const center=(selected.left+selected.right)/2,mid=scroll+width/2;
 let target=scroll;
 if(center>=mid&&right.right+pad>scroll+width){
  // Reveal the next two tabs, but keep the selected tab visible on narrow screens.
  target=Math.min(right.right+pad-width,selected.left-pad);
 }else if(center<mid&&left.left-pad<scroll){
  target=Math.max(left.left-pad,selected.right+pad-width);
 }
 // Also handle a partially clipped selected tab.
 if(selected.left<target)target=selected.left-pad;
 if(selected.right>target+width)target=selected.right+pad-width;
 return Math.max(0,Math.min(maxScroll,target));
}
function nudgeNav(name){
 const children=[...nav.children],i=children.findIndex(b=>b.dataset.screen===name);
 if(i<0)return;
 const box=nav.getBoundingClientRect(),scroll=nav.scrollLeft,width=nav.clientWidth;
 const bounds=children.map(b=>{const r=b.getBoundingClientRect();return {left:r.left-box.left+scroll,right:r.right-box.left+scroll}});
 const target=navScrollTarget(bounds,i,scroll,width,Math.max(0,nav.scrollWidth-width));
 if(Math.abs(target-scroll)>1)nav.scrollTo({left:target,behavior:'smooth'});
}
function render(){
 if(playback){clearInterval(playback);playback=null}
 header();updateIdleStatus();
 if(!state){app.innerHTML='<h1>Welcome, collector.</h1><p>Build your first collection of eleven historical bobbleheads. The original starter set was manufactured in the 1970s, so every player form is from 1979 or earlier.</p><div class="panel"><label>Career seed <input id="seed" type="number" value="2026" min="0" max="4294967295"></label>'+button('start','Open starter collection','','primary')+' '+button('import-save','Import existing save')+'</div>'+themePanel()+'<p class="muted">Offline campaign · no ads · no purchases. Historical data attribution appears on Home.</p>';return}
 const renderers={Home:home,Collection:collection,Merge:mergeScreen,Lineup:lineup,Gyms:gyms,League:league,'My Gym':estateScreen,Packs:packs,Wagers:wagers,History:history,Battle:battleView};
 (renderers[screen]||home)();
}
function home(){app.innerHTML='<h1>Your clubhouse</h1><p class="muted">Historical bobbleheads. Season forms. Baseball battles.</p>'+themePanel()+'<div class="metrics"><div class="metric"><small>Collection</small><b>'+state.collection.length+'</b></div><div class="metric"><small>Record</small><b>'+state.wins+'–'+state.losses+'</b></div><div class="metric"><small>Gym badges</small><b>'+state.badges.length+'/'+M.GYMS.length+'</b></div></div><div class="panel"><h2>Active team</h2><p>Roster cost '+M.validate(state,C,false,true)+' / '+M.allowance(state)+'</p><div class="bar"><span style="width:'+100*M.validate(state,C,false,true)/M.allowance(state)+'%"></span></div><p>'+button('nav','Manage lineup','data-screen="Lineup"','primary')+' '+button('nav','Challenge a gym','data-screen="Gyms"')+'</p></div><div class="panel"><h2>Save backup</h2><p class="muted">Export a copy before installing a future update. Import restores your collection, BP, lineup and progression.</p>'+button('export-save','Export save')+' '+button('import-save','Import save')+'</div><div class="panel"><h2>Historical catalog</h2><p>'+money(C.length)+' season forms, 1871–2025. Rarity follows player identity, not season strength. All grades are provisional game estimates.</p><p class="muted">Source: SABR Lahman Baseball Database, 2025 release, created by Sean Lahman; CC BY-SA 3.0. Derived catalog adapted for BaseMon. Player illustrations are generic original stylized figures, not official likenesses. Unaffiliated with MLB.</p></div>'}
const COLLECTION_SORTS=[['newest','Newest'],['rarity','Rarity'],['cost','Cost'],['name','Name'],['position','Position']];
function collectionPosition(f){return Math.min(...f.pos.map(p=>{const i=M.SLOTS.indexOf(p);return i<0?M.SLOTS.length:i}),M.SLOTS.length)}
function duplicatePeople(collection,lookup){
 const counts=new Map();
 for(const b of collection){const person=lookup(b).person;counts.set(person,(counts.get(person)||0)+1)}
 return new Set([...counts].filter(([,n])=>n>1).map(([person])=>person));
}
function raritySaleControls(){
 const selected=saleRarity!==''&&M.RARITY[Number(saleRarity)]!==undefined;
 const plan=selected?M.raritySalePlan(state,C,Number(saleRarity)):null;
 return '<h2>Sell all by rarity</h2><p class="muted">Entire collection, across all pages and filters. Active starters, Shinies and Brilliants are protected. Ordinary substitutes can be sold.</p><div class="row"><label>Rarity <select id="sale-rarity"><option value="" '+(!selected?'selected':'')+'>Select rarity</option>'+M.RARITY.map((name,tier)=>'<option value="'+tier+'" '+(saleRarity===String(tier)?'selected':'')+'>'+esc(name)+'</option>').join('')+'</select></label>'+button('sell-rarity','Sell all of selected rarity',plan?.items.length?'':'disabled')+'</div>'+(plan?'<p class="muted">'+money(plan.items.length)+' eligible · '+money(plan.amount)+' BP · '+money(plan.protectedCount)+' protected</p>':'');
}
function collection(){
 const active=new Set(Object.values(state.lineup)),duplicates=duplicatePeople(state.collection,form);
 let items=state.collection.filter(b=>{const f=form(b);return (!collectionDuplicatesOnly||duplicates.has(f.person))&&(!collectionShinyOnly||b.shiny||b.brilliant)&&(!reservesOnly||!active.has(b.id))&&(positionFilter==='all'||f.pos.includes(positionFilter))&&(f.name+' '+f.year+' '+M.RARITY[f.rarity]+' '+f.pos.join(' ')+(b.shiny?' shiny':'')+(b.brilliant?' brilliant':'')).toLowerCase().includes(filter.toLowerCase())});
 const tie=(a,b)=>M.cost(form(b),b)-M.cost(form(a),a)||form(a).name.localeCompare(form(b).name)||Number(b.id)-Number(a.id);
 items.sort((a,b)=>(sort==='rarity'?(b.brilliant?6:form(b).rarity)-(a.brilliant?6:form(a).rarity):sort==='cost'?M.cost(form(b),b)-M.cost(form(a),a):sort==='name'?form(a).name.localeCompare(form(b).name):sort==='position'?collectionPosition(form(a))-collectionPosition(form(b)):Number(b.id)-Number(a.id))||tie(a,b));
 page=Math.min(page,Math.max(0,Math.ceil(items.length/20)-1));
 const visible=items.slice(page*20,page*20+20),visibleIds=visible.map(b=>b.id),sale=M.pageSalePlan(state,C,visibleIds);
 const sellControl='<div class="row">'+button('sell-page','Sell all on this page','data-ids="'+esc(visibleIds.join(','))+'" '+(sale.items.length?'':'disabled'))+'<span class="muted">'+sale.items.length+' eligible · '+money(sale.amount)+' BP'+(sale.protectedCount?' · '+sale.protectedCount+' protected':'')+'</span></div>';
 app.innerHTML='<h1>Collection</h1><div class="row"><label>Search <input id="search" value="'+esc(filter)+'" placeholder="Name, year, rarity"></label><label>Sort <select id="sort">'+COLLECTION_SORTS.map(([x,label])=>'<option value="'+x+'" '+(sort===x?'selected':'')+'>'+label+'</option>').join('')+'</select></label><label>Position <select id="collection-position"><option value="all" '+(positionFilter==='all'?'selected':'')+'>All positions</option>'+M.SLOTS.map(p=>'<option value="'+p+'" '+(positionFilter===p?'selected':'')+'>'+p+'</option>').join('')+'</select></label>'+button('filter','Apply')+'</div><label class="reserve-filter"><input type="checkbox" id="reserves-only" '+(reservesOnly?'checked':'')+'> Not in active lineup</label><label class="reserve-filter"><input type="checkbox" id="collection-duplicates-only" '+(collectionDuplicatesOnly?'checked':'')+'> Display only duplicates</label><label class="reserve-filter"><input type="checkbox" id="collection-shiny-only" '+(collectionShinyOnly?'checked':'')+'> Display only Shiny / Brilliant players</label><p class="muted">'+items.length+' bobbleheads · page '+(page+1)+'/'+Math.max(1,Math.ceil(items.length/20))+(sort==='position'?' · grouped by first eligible position':'')+'</p>'+sellControl+'<div class="panel" id="rarity-sale">'+raritySaleControls()+'</div><div class="collection">'+visible.map(figure).join('')+'</div><div class="row">'+button('prev','Previous',page===0?'disabled':'')+button('next','Next',(page+1)*20>=items.length?'disabled':'')+'</div>';
}
function applyCollectionFilters(){
 filter=document.getElementById('search').value;sort=document.getElementById('sort').value;positionFilter=document.getElementById('collection-position').value;reservesOnly=document.getElementById('reserves-only').checked;collectionDuplicatesOnly=document.getElementById('collection-duplicates-only').checked;collectionShinyOnly=document.getElementById('collection-shiny-only').checked;page=0;render();
}
document.addEventListener('change',ev=>{
 if(screen==='Collection'&&ev.target.id==='sale-rarity'){
  saleRarity=ev.target.value;document.getElementById('rarity-sale').innerHTML=raritySaleControls();
 }
 if(screen==='Collection'&&['sort','collection-position','reserves-only','collection-duplicates-only','collection-shiny-only'].includes(ev.target.id)&&!state?.mergeNotices?.length)applyCollectionFilters();
});
function mergeScreen(){
 app.innerHTML='<h1>Duplicate exchange</h1><p class="muted">Ordinary duplicates merge automatically unless reserved for Shiny fusion. Shinies are never used automatically. Review and confirm Shiny recipes to produce guaranteed higher-tier Shinies or a Brilliant Mythical.</p><div class="panel"><h2>Automatic exchanges: '+money(state.autoMergeCount)+'</h2><p>Reward popups require acknowledgement.</p></div>'+M.MERGE_COUNTS.map((n,t)=>{
  const available=M.autoCandidates(state,C,t,t!==5).length,plan=M.shinyFusionPlan(state,C,t),reserved=state.fusionReserve[t];
  return '<div class="panel"><h2>'+esc(M.RARITY[t])+'</h2><p>Normal auto-merge: '+available+' / '+n+' eligible duplicates'+(reserved?' · Paused':'')+'</p><div class="bar"><span style="width:'+Math.min(100,100*available/n)+'%"></span></div>'+button('fusion-reserve',reserved?'Resume ordinary merging':'Reserve normal duplicates','data-tier="'+t+'"')+'<h2>'+(t===5?'Brilliant Mythical':'Shiny '+esc(M.RARITY[t+1]))+'</h2><p>'+plan.shiny.length+' / '+plan.need+' Shinies · '+plan.normals.length+' / '+plan.normalNeed+' normal duplicates</p>'+(plan.slot?'<p>Active replacement: '+esc(plan.slot)+'</p>':'')+button('fusion-preview','Review Shiny fusion','data-tier="'+t+'" '+(plan.ready?'':'disabled'),'primary')+'</div>';
 }).join('');
}
function reviewFusion(tier){
 const p=M.shinyFusionPlan(state,C,tier);if(!p.ready)throw Error('Insufficient ingredients or no legal active replacement');
 const copies=[...p.shiny,...p.normals];fusionPreview={tier,ids:copies.map(b=>b.id)};
 modal('<h1>Confirm Shiny fusion</h1><p class="danger">These '+copies.length+' bobbleheads will be permanently consumed. The new random '+(tier===5?'Brilliant Mythical':'Shiny '+esc(M.RARITY[tier+1]))+' starts at level 1.</p>'+copies.map(b=>'<p>'+esc(form(b).name)+' '+form(b).year+' · '+esc(variantName(b))+' · Lv '+M.levelOf(b)+'</p>').join('')+(p.slot?'<p>Replaces active '+esc(p.slot)+' with a legal same-position reward.</p>':'')+button('fusion-confirm','Confirm permanent fusion','','primary'));
}
function showMergeNotice(){
 const n=state?.mergeNotices?.[0],existing=document.getElementById('merge-alert');
 if(!n){existing?.remove();return}
 if(existing?.dataset.seq===String(n.seq))return;
 existing?.remove();
 const f=F.get(n.form),d=document.createElement('dialog'),factory=n.kind==='shiny-factory',wagerReward=n.kind==='wager-shiny',fusion=n.kind==='shiny-fusion';d.id='merge-alert';d.dataset.seq=String(n.seq);
 d.setAttribute('aria-labelledby','merge-title');d.addEventListener('cancel',e=>e.preventDefault());
 const virtual={id:n.received,form:n.form,shiny:n.shiny,brilliant:n.brilliant,xp:0};
 const heading=factory?'Shiny Factory':wagerReward?'Auto wager':fusion?'Shiny fusion':'Automatic exchange';
 const title=factory?'A new Shiny has arrived!':wagerReward?'Shiny wager prize!':fusion?(n.brilliant?'Brilliant Mythical created!':'Shiny tier raised!'):n.fromTier===5?'Shiny upgrade!':'Tier raised!';
 const message=factory?'Your Shiny Factory has completed a production cycle. This '+esc(M.RARITY[f.rarity])+' Shiny has been added to your collection.':wagerReward?'You won this '+esc(M.RARITY[f.rarity])+' Shiny in an automatic wager.':fusion?M.SHINY_COUNTS[n.fromTier]+' Shinies and '+(M.MERGE_COUNTS[n.fromTier]-M.SHINY_COUNTS[n.fromTier])+' normal duplicates fused.':M.MERGE_COUNTS[n.fromTier]+' '+esc(M.RARITY[n.fromTier])+' duplicates exchanged for '+(n.fromTier===5?'a Shiny upgrade':'a '+esc(M.RARITY[f.rarity])+' bobblehead')+'.';
 d.innerHTML='<div class="merge-celebration"><p class="muted">'+heading.toUpperCase()+' · '+state.mergeNotices.length+' awaiting acknowledgement</p><h1 id="merge-title">'+title+'</h1><div class="figure '+(n.brilliant?'shiny brilliant':n.shiny?'shiny':'')+'"><span class="rarity r'+(n.brilliant?'6':f.rarity)+'">'+esc(variantName(virtual))+'</span>'+toy(virtual)+'<strong>'+esc(f.name)+'</strong><small>'+f.year+' · '+esc(f.pos.join('/'))+'</small></div><p>'+message+'</p>'+(n.slot?'<p><b>Active lineup:</b> '+esc(f.name)+' now occupies '+esc(n.slot)+'.</p>':'')+'<p>'+button('merge-ack','Tap to continue','data-seq="'+n.seq+'"','primary')+(wagerReward?' '+button('wager-auto-stop','Stop auto wagers'):'')+'</p></div>';
 document.body.append(d);d.showModal();
}
function lineupProfile(slot){const b=owned(state.lineup[slot]);return button('detail',form(b).name+(b.brilliant?' ✦✦':b.shiny?' ✦':''),attrs(b)+' aria-label="View '+esc(form(b).name)+' bobblehead profile"','profile-link')}
function lineup(){let used=M.validate(state,C,false,true),bench=M.benchCandidates(state,C);app.innerHTML='<h1>Lineup</h1><p class="muted">11 bobbleheads, ten batting slots. SP and RP share the pitcher batting slot. No duplicate player identities. Tap a player’s name to view their bobblehead profile.</p><p><b>'+used+' / '+M.allowance(state)+'</b> roster cost</p>'+(used>M.allowance(state)?'<p class="danger">New roster prices exceed your allowance. Select cheaper replacements before battling.</p>'+(state.legacyRebalance?button('rebalance','Rebalance legacy lineup','','primary'):''):'')+'<div class="bar"><span style="width:'+100*used/M.allowance(state)+'%"></span></div><h2>Position assignments</h2><div class="slots">'+M.SLOTS.map(slot=>{const b=owned(state.lineup[slot]),f=form(b);return '<div class="slot"><span class="position">'+slot+'</span><div class="lineup-player">'+lineupProfile(slot)+'<small>'+f.year+' · '+esc(variantName(b))+' · Lv '+M.levelOf(b)+' · Cost '+M.cost(f,b)+'</small></div>'+button('choose','Change','data-slot="'+slot+'"')+'</div>'}).join('')+'</div><h2>Automatic substitutes</h2><p class="muted">One distinct reserve per position, selected to fill as many slots as possible and maximize combined effective ability. Each player identity can appear only once, including across different season forms. Starters are excluded. Bench players do not count toward the starting roster cap.</p><div class="slots">'+M.SLOTS.slice(0,9).map(slot=>{const p=bench[slot][0];if(!p)return '<div class="slot"><span class="position">'+slot+'</span><span class="muted">No eligible reserve</span></div>';const b=owned(p.owned);return '<div class="slot"><span class="position">'+slot+'</span><div class="lineup-player">'+button('detail',p.name+(b.brilliant?' ✦✦':b.shiny?' ✦':''),attrs(b),'profile-link')+'<small>'+p.year+' · '+esc(variantName(b))+' · Lv '+M.levelOf(b)+' · Ability '+M.positionAbility(p).toFixed(1)+'</small></div></div>'}).join('')+'</div><h2>Batting order</h2>'+state.order.map((p,i)=>'<div class="order"><span>'+String(i+1)+'. '+(p==='P'?'<span class="pitcher-profiles">'+lineupProfile('SP')+' / '+lineupProfile('RP')+'</span>':lineupProfile(p))+' · '+p+'</span><div>'+button('up','↑','data-index="'+i+'" '+(i===0?'disabled':''))+button('down','↓','data-index="'+i+'" '+(i===9?'disabled':''))+'</div></div>').join('')}
function gyms(){
 const over=M.validate(state,C,false,true)>M.allowance(state),active=state.idle.mode!=='off';
 app.innerHTML='<h1>Gym circuit</h1><p class="muted">Four opponents per run. Losses retry the current stage. Defeating the leader resets that gym to challenger 1. Times below assume four consecutive wins.</p><div class="panel"><h2>Idle challenge</h2><p>Automatically advance to your highest unlocked gym, or farm any cleared gym. Up to 24 hours of elapsed battles are settled when you return.</p>'+button('auto-highest','Auto-challenge highest gym',over?'disabled':'','primary')+' '+button('auto-stop','Stop auto-battle',active?'':'disabled')+'</div>'+(over?'<p class="danger">Lineup over allowance. Reduce roster cost before battling.</p>':'')+M.GYMS.map((g,i)=>{const done=state.badges.includes(i),open=i<=M.highestGym(state),stage=M.gymStage(state,i);return '<div class="panel"><div class="gym"><div><h2>'+esc(g.name)+(done?' ✓':'')+'</h2><p>'+esc(M.stageName(stage))+' · '+stage+'/'+M.STAGES+' defeated</p><p class="muted">'+M.RUN_SECONDS[i]+'s full run · '+M.stageCap(i,stage)+' opponent cap</p>'+(!done?'<p class="muted">First clear: '+esc(M.RARITY[g.reward])+' or higher'+(g.firstBP?' + '+money(g.firstBP)+' bonus BP':'')+'</p>':'')+'</div>'+button('battle',open?'Challenge':'Locked','data-gym="'+i+'" '+(!open||over?'disabled':''),open?'primary':'')+'</div><div class="bar"><span style="width:'+100*stage/M.STAGES+'%"></span></div>'+(done?'<p>'+button('auto-farm','Auto-farm this gym','data-gym="'+i+'" '+(over?'disabled':''))+'</p>':'')+'</div>'}).join('');
}
function league(){
 const unlocked=M.leagueUnlocked(state),over=M.validate(state,C,false,true)>M.allowance(state),stage=state.league.stage,auto=state.leagueIdle.active,eligible=unlocked&&state.league.wins>=M.LEAGUE_AUTO_WINS;
 app.innerHTML='<h1>BaseMon League</h1><p>Challenge '+M.LEAGUE.length+' reigning champions after earning the first '+M.ORIGINAL_GYMS+' badges. League auto-challenge unlocks after '+M.LEAGUE_AUTO_WINS+' individual League match victories.</p><div class="metrics"><div class="metric"><small>League titles</small><b>'+state.league.titles+'</b></div><div class="metric"><small>League wins</small><b>'+state.league.wins+'</b></div><div class="metric"><small>League losses</small><b>'+state.league.losses+'</b></div></div><div class="panel"><h2>Roster allowance milestone</h2><p>'+Math.min(state.league.titles,M.ALLOWANCE_TITLES)+' / '+M.ALLOWANCE_TITLES+' League titles · maximum cap '+M.maxAllowance(state)+'</p><p class="muted">Win '+M.ALLOWANCE_TITLES+' championships to unlock a maximum roster allowance of '+money(M.MAX_ALLOWANCE)+'. Existing titles count.</p></div><div class="panel"><h2>League automation</h2><p>'+Math.min(state.league.wins,M.LEAGUE_AUTO_WINS)+' / '+M.LEAGUE_AUTO_WINS+' wins · '+(auto?'Active':eligible?'Unlocked':'Locked')+'</p><p class="muted">'+(M.LEAGUE_BATTLE_MS/1000)+' seconds per automatic match. Runs independently of gym automation. Stop League automation to play a manual League match.</p>'+button('league-auto','Auto-challenge League',!eligible||over||auto?'disabled':'','primary')+' '+button('league-stop','Stop League auto-challenge',auto?'':'disabled')+'</div>'+M.LEAGUE.map((c,i)=>'<div class="panel gym"><div><h2>'+esc(c.name)+'</h2><p class="muted">Roster allowance '+c.cap+' · '+esc(c.theme)+'</p><p>'+(i<stage?'Defeated this run':i===stage?'Current opponent':'Locked in this run')+'</p></div>'+button('league-battle','Challenge',!unlocked||over||auto||i!==stage?'disabled':'','primary')+'</div>').join('')+'<div class="panel"><h2>Recurring title rewards</h2>'+M.TITLE_INTERVALS.map((n,t)=>'<p>'+esc(M.RARITY[t])+' · '+(n===1?'Every title':'Every '+n+' titles')+' · next at '+(Math.floor(state.league.titles/n)+1)*n+'</p>').join('')+'<p class="muted">Rewards stack at shared milestones. Victories earn 750–2,050 BP; defeats earn 150–410 BP; draws earn 75–205 BP. Your first title also awards 15,000 BP.</p></div>';
}
function timeLeft(ms){
 const sec=Math.max(0,Math.ceil(ms/1000)),d=Math.floor(sec/86400),h=Math.floor(sec%86400/3600),m=Math.floor(sec%3600/60);
 return d?d+'d '+h+'h':h?h+'h '+m+'m':m?m+'m '+sec%60+'s':sec+'s';
}
function estateButton(action,label,disabled=false,extra=''){return button('estate',label,'data-command="'+action+'" '+extra+' '+(disabled?'disabled':''),'primary')}
function estateScreen(){
 const e=state.estate;
 if(!M.estateUnlocked(state)){app.innerHTML='<h1>My Gym</h1><div class="panel"><h2>Become a gym owner</h2><p>Win your first BaseMon League title to open your own gym, earn BP defending it, and build bobblehead factories.</p>'+button('nav','Go to League','data-screen="League"')+'</div>';return}
 if(!e.level){app.innerHTML='<h1>My Gym</h1><div class="panel"><h2>Your first gym</h2><p>Open your gym for free. AI challengers will face your current lineup automatically. Upgrade it with BP to attract stronger challengers and earn more.</p>'+estateButton('open','Open gym')+'</div>';return}
 const upgrade=M.GYM_UPGRADE_COST[e.level],fc=M.FACTORY_UPGRADE_COST[e.factoryLevel];
 const record=e.wins+'–'+e.losses+'–'+e.draws;
 let html='<h1>My Gym</h1><div class="metrics"><div class="metric"><small>Gym level</small><b>'+e.level+'/'+M.MAX_GYM_LEVEL+'</b></div><div class="metric"><small>Defense W–L–D</small><b>'+record+'</b></div><div class="metric"><small>Lifetime defense BP</small><b>'+money(e.earned)+'</b></div></div><div class="panel"><h2>Gym defenses</h2><p>Uses your current active lineup. Nine innings maximum; a tied score is a draw. Earn '+money(100*e.level)+' BP for a win, '+money(25*e.level)+' for a defeat, '+money(50*e.level)+' for a draw.</p><p>Challenger every '+M.defenseDuration(e)/1000+'s. '+(e.defending?'Active':'Paused')+'</p>'+estateButton(e.defending?'pause-defense':'defend',e.defending?'Pause defenses':'Resume defenses')+' '+(upgrade===undefined?'<p>Gym fully upgraded</p>':estateButton('upgrade-gym','Upgrade · '+money(upgrade)+' BP',state.bp<upgrade))+(state.lastDefense?'<p class="muted">Last: '+esc(state.lastDefense.challenger)+' · '+state.lastDefense.home+'–'+state.lastDefense.away+' · '+state.lastDefense.reward+' BP</p>':'')+'</div>';
 html+='<div class="panel"><h2>Bobblehead factory · '+e.factoryLevel+'/6</h2><p>Invest to unlock each rarity. One exact-tier bobblehead per production cycle, no per-item fee. Higher tiers take longer.</p>'+(fc===undefined?'<p>All tiers unlocked</p>':estateButton('upgrade-factory',(e.factoryLevel?'Upgrade factory':'Build factory')+' · '+money(fc)+' BP',state.bp<fc));
 if(e.factoryLevel){html+='<p>Produced: '+money(e.produced)+' · '+(e.producing?'Producing '+esc(M.RARITY[e.factoryTier]):'Paused')+'</p><div class="row">'+M.FACTORY_MS.slice(0,e.factoryLevel).map((ms,t)=>estateButton('set-tier',M.RARITY[t]+' · '+timeLeft(ms),t===e.factoryTier,'data-tier="'+t+'"')).join('')+'</div><p>'+estateButton(e.producing?'pause-factory':'produce',e.producing?'Pause factory':'Resume factory')+'</p>'+(e.lastProduced&&owned(e.lastProduced)?'<div class="collection">'+figure(owned(e.lastProduced))+'</div>':'')}
 html+='</div><div class="panel"><h2>Shiny Factory</h2><p>One guaranteed Shiny every 24 hours. Rarity is random.</p>'+M.SHINY_FACTORY_WEIGHTS.map((w,t)=>'<p>'+M.RARITY[t]+' · '+w/10000+'%</p>').join('')+(e.shinyBuilt?'<p>Produced: '+e.shinyProduced+' · '+(e.shinyProducing?'Production active':'Paused')+'</p>'+(!e.shinyProducing?estateButton('resume-shiny','Resume daily production'):'')+(e.lastShiny&&owned(e.lastShiny)?'<div class="collection">'+figure(owned(e.lastShiny))+'</div>':''):estateButton('build-shiny','Build · '+money(M.SHINY_FACTORY_COST)+' BP',state.bp<M.SHINY_FACTORY_COST))+'</div>';
 app.innerHTML=html;
}
function packs(){app.innerHTML='<h1>Bobblehead shop</h1><p class="muted">One historical bobblehead per pack. Higher tiers and strong season forms are much less likely in cheap packs. Shiny chance is 1 in '+money(M.SHINY_DENOMINATOR)+' ('+(100/M.SHINY_DENOMINATOR)+'%). Bulk purchases show only Shiny rewards.</p>'+M.PRICES.map((price,i)=>'<div class="panel"><h2><span class="rarity r'+i+'">'+esc(M.RARITY[i])+'</span></h2><div class="pack-quantities">'+M.PACK_QUANTITIES.map(q=>button('pack',(q===1?'Open 1 pack':'Open '+money(q)+' packs')+' · '+money(price*q)+' BP','data-tier="'+i+'" data-quantity="'+q+'" '+(state.bp<price*q?'disabled':''),q===1?'primary':'')).join('')+'</div><details><summary>Rarity odds</summary><p class="muted">'+M.PACK_WEIGHTS[i].map((w,j)=>w?esc(M.RARITY[j])+': '+String(w/10000)+'%':'').filter(Boolean).join(' · ')+'</p></details></div>').join('')}
function bulkPackSummary(r,tier){
 const cards=items=>'<div class="collection">'+items.map(figure).join('')+'</div>';
 return '<h1>'+money(r.quantity)+' '+esc(M.RARITY[tier])+' packs opened!</h1><p>'+money(r.price)+' BP spent · '+r.shinies.length+' Shinies pulled</p>'+(r.shinies.length?cards(r.shinies):'<p>No Shinies pulled in this batch.</p>')+(r.mergeCount?'<p class="muted">'+money(r.mergeCount)+' automatic merges completed'+(r.lineupChanges?' · '+r.lineupChanges+' active lineup replacements':'')+'.</p>':'')+(r.mergeShinies.length?'<h2>Shinies from automatic merges</h2>'+cards(r.mergeShinies):'');
}
function sortWagerPlayers(pool){
 return [...pool].sort((a,b)=>form(b).rarity-form(a).rarity||M.cost(form(b),b)-M.cost(form(a),a)||form(a).name.localeCompare(form(b).name)||Number(b.id)-Number(a.id));
}
function wagerRarity(b){const f=form(b);return '<span class="rarity r'+f.rarity+'">'+esc(M.RARITY[f.rarity])+(b.shiny?' · ✦ Shiny':'')+'</span>'}
function wagerProfile(b){return button('detail','View profile',attrs(b)+' aria-label="View '+esc(form(b).name)+' '+form(b).year+' bobblehead profile"','wager-profile')}
function wagers(){
 const eligible=M.wagerCandidates(state,C),duplicates=duplicatePeople(state.collection,form),randomPools=M.randomWagerPools(state,C,eligible);
 const pool=sortWagerPlayers(eligible.filter(b=>!wagerDuplicatesOnly||duplicates.has(form(b).person)));
 const selected=pool.find(b=>b.id===wagerSelected);if(!selected)wagerSelected=null;
 const size=40,pages=Math.max(1,Math.ceil(pool.length/size));wagerPage=Math.max(0,Math.min(wagerPage,pages-1));
 const pager='<div class="row">'+button('wager-prev','Previous',wagerPage===0?'disabled':'')+'<span class="muted">Page '+(wagerPage+1)+' / '+pages+'</span>'+button('wager-next','Next',wagerPage+1>=pages?'disabled':'')+'</div>';
 let previous=-1,rows='';
 for(const b of pool.slice(wagerPage*size,(wagerPage+1)*size)){
  const f=form(b);if(f.rarity!==previous){rows+='<h2 class="wager-tier">'+wagerRarity({...b,shiny:false})+'</h2>';previous=f.rarity}
  rows+='<div class="wager-entry"><button type="button" class="wager-player '+(b.id===wagerSelected?'selected':'')+'" data-action="wager-select" '+attrs(b)+' aria-pressed="'+(b.id===wagerSelected)+'"><span class="wager-player-info"><strong>'+esc(f.name)+' · '+f.year+'</strong><span class="muted">'+esc(f.pos.join('/'))+' · Lv '+M.levelOf(b)+' · Cost '+M.cost(f,b)+'</span><span class="muted">'+Math.round(M.WAGER_UPGRADE[f.rarity]*100)+'% tier upgrade on win</span></span>'+wagerRarity(b)+'</button>'+wagerProfile(b)+'</div>';
 }
 const autoPanel='<div class="panel"><h2>Automatic wagers</h2><p class="muted">Choose a rarity and wager one ordinary duplicate every '+(M.AUTO_WAGER_MS/1000)+' seconds until stopped or exhausted. All rewards, including Shinies, are silent. No offline wagers.</p><div class="slots">'+M.RARITY.map((name,tier)=>'<div class="slot"><span class="rarity r'+tier+'">'+esc(name)+'</span><span class="muted">'+randomPools[tier].length+' eligible</span>'+button('wager-auto-start','Auto wager','data-tier="'+tier+'" '+(!randomPools[tier].length||autoWager?.active?'disabled':''),'primary')+'</div>').join('')+'</div>'+(autoWager?autoWagerStatus():'')+'</div>';
 const randomPanel='<div class="panel"><h2>Wager random duplicate</h2><p class="muted">Choose a rarity. One eligible ordinary duplicate is selected at random. Shinies and Brilliant Mythicals are excluded. Review the exact stake before confirming.</p><div class="slots">'+M.RARITY.map((name,tier)=>'<div class="slot"><span class="rarity r'+tier+'">'+esc(name)+'</span><span class="muted">'+randomPools[tier].length+' eligible</span>'+button('wager-random','Wager random','data-tier="'+tier+'" '+(randomPools[tier].length?'':'disabled'))+'</div>').join('')+'</div></div>';
 app.innerHTML='<h1>Wager battles</h1><p class="danger">A loss permanently removes the selected spare bobblehead. Your active lineup is protected. A win grants a position-compatible bobblehead, with a 15–30% chance of one higher rarity (except Mythical). Gym and League automation continue. Draws transfer nothing.</p>'+(state.badges.length>=4?autoPanel+randomPanel:'')+'<label class="reserve-filter"><input type="checkbox" id="wager-duplicates-only" '+(wagerDuplicatesOnly?'checked':'')+'> Display only duplicates</label>'+(state.badges.length<4?'<div class="panel">Unlock after four gym badges.</div>':!pool.length?'<div class="panel">'+(wagerDuplicatesOnly?'No eligible duplicate bobbleheads. Uncheck the filter to see other eligible stakes.':'Collect more comparable replacements before wagering.')+'</div>':'<div class="panel"><h2>Selected stake</h2>'+(selected?wagerRarity(selected)+'<p>'+esc(form(selected).name)+' '+form(selected).year+' · Lv '+M.levelOf(selected)+'</p>'+wagerProfile(selected)+' ':'<p class="muted">Tap a bobblehead below to choose your stake, or View profile to inspect it without selecting it.</p>')+button('wager','Confirm wager',selected?'':'disabled','primary')+'</div><p class="muted">'+pool.length+' eligible bobbleheads · highest rarity first, then highest cost</p>'+pager+'<div class="wager-list">'+rows+'</div>'+pager);
}
document.addEventListener('change',ev=>{
 if(screen==='Wagers'&&ev.target.id==='wager-duplicates-only'&&!state?.mergeNotices?.length){wagerDuplicatesOnly=ev.target.checked;wagerPage=0;render()}
});
function history(){app.innerHTML='<h1>Battle history</h1>'+(!state.history.length?'<p>No battles yet.</p>':state.history.map(h=>'<div class="panel">'+(h.estate?'Gym defense · '+esc(h.challenger):h.league?esc(h.champion||M.LEAGUE[h.leagueStage].name):esc(M.GYMS[h.gym].name))+' · '+(h.wager?'Wager · ':Number.isInteger(h.stage)?esc(M.stageName(h.stage))+' · ':'')+(h.draw?'Draw':h.won?'Win':'Loss')+' '+h.home+'–'+h.away+' · '+h.reward+' BP</div>').join(''))+(state.last?button('nav','Last battle','data-screen="Battle"'):'')}
function battleView(){if(battleKind==='gym'&&state.idle.mode==='single'){app.innerHTML='<h1>Gym battle in progress</h1><p>'+esc(M.GYMS[state.idle.gym].name)+' · '+esc(M.stageName(M.gymStage(state,state.idle.gym)))+'</p><p>Result will appear when the timer finishes.</p>'+button('auto-stop','Cancel battle');return}const r=battleKind==='league'?state.lastLeague:battleKind==='gym'?state.lastGym:battleKind==='wager'?state.lastWager:state.last;if(!r){screen='Gyms';render();return}replay=r;app.innerHTML='<h1>'+(r.league?esc(r.champion):esc(M.GYMS[r.gym].name))+'</h1><p class="muted">'+(r.league?'BaseMon League':r.wager?'Wager battle':esc(M.stageName(r.stage??0)))+'</p><div class="panel"><div class="score"><div><small>GYM</small><span id="away">0</span></div><div>–</div><div><small>YOU</small><span id="home">0</span></div></div><div class="diamond"><i></i><i></i><i></i><i></i></div><div class="battleline" id="battleline">Play ball!</div><div class="row battle-actions">'+button('skip','Skip to result','id="skip-result"')+(r.wager?button('wager-repeat','Repeat wager · '+(M.RARITY[r.stakeTier]||'original rarity'),'id="repeat-wager" disabled','primary'):'')+'</div><div id="result"></div></div><div class="panel"><h2>Play-by-play</h2><div class="log" id="log"></div></div>';let i=0;
 function step(){if(i>=r.logs.length){finishBattle();return}const line=r.logs[i++];document.getElementById('battleline').textContent=line;const match=line.match(/(\d+)–(\d+)$/);if(match){document.getElementById('away').textContent=match[1];document.getElementById('home').textContent=match[2]}const log=document.getElementById('log'),div=document.createElement('div');div.textContent=line;log.append(div)}
 playback=setInterval(step,65);
}
function repeatWagerControls(r){
 const plan=M.repeatWagerPlan(state,C,r),tier=r.stakeTier,name=M.RARITY[tier]||'original rarity';
 const repeat=document.getElementById('repeat-wager');if(repeat)repeat.disabled=!plan;
 return '<p class="muted">'+esc(name)+' · '+(plan?(r.lost||plan.id!==r.wager?'Next random eligible duplicate':'Repeat with the retained stake'):'No eligible stake remains at this rarity')+'</p>'+button('nav','Return to Wagers','data-screen="Wagers"');
}
function finishBattle(){clearInterval(playback);playback=null;const r=replay||state.last,a=document.getElementById('away'),h=document.getElementById('home');if(!a||!h)return;const skip=document.getElementById('skip-result');if(skip)skip.disabled=true;a.textContent=r.away;h.textContent=r.home;document.getElementById('battleline').textContent='Final · '+r.innings+' innings';document.getElementById('log').innerHTML=r.logs.map(x=>'<div>'+esc(x)+'</div>').join('');document.getElementById('result').innerHTML='<h2>'+(r.draw?'Draw':r.won?'Victory!':'Defeat')+'</h2><p>'+r.reward+' BP earned'+(r.lost?' · Wager lost permanently':r.upgraded?' · Higher-rarity wager prize!':'')+'</p>'+(r.prize&&owned(r.prize)?'<div class="collection">'+figure(owned(r.prize))+'</div>':'')+(r.prizes?.length?'<h2>Title rewards</h2><div class="collection">'+r.prizes.map(p=>owned(p.id)?figure(owned(p.id)):'<p>'+esc(M.RARITY[p.tier])+' reward · no longer owned</p>').join('')+'</div>':'')+(r.league?('<p>'+(r.title?'League title won!':'Next: '+esc(M.LEAGUE[state.league.stage].name))+'</p>'+button('league-battle','Challenge again',state.leagueIdle.active?'disabled':'','primary')+' '+button('nav','Return to League','data-screen="League"')):r.wager?repeatWagerControls(r):('<p>'+(r.cleared?'Gym cleared! Next run starts at challenger 1.':'Next opponent: '+esc(M.stageName(M.gymStage(state,r.gym))))+'</p>'+button('battle','Challenge again','data-gym="'+r.gym+'"','primary')))+(!r.wager?button('nav','Return to gyms','data-screen="Gyms"'):'')}
function modal(html){document.querySelector('dialog:not(#merge-alert)')?.remove();const d=document.createElement('dialog');d.innerHTML=html+'<p>'+button('close','Close')+'</p>';document.body.append(d);d.showModal()}
function abilityRow(label,v){const band=M.abilityBand(v);return '<div class="statrow ability-'+band+'"><span>'+esc(label)+'</span><div class="bar"><span style="width:'+(v/M.MAX_ABILITY*100)+'%"></span></div><b>'+v+'</b></div>'}
function detail(id){const b=owned(id);if(!b)throw Error('Bobblehead no longer owned');const f=form(b),lv=M.levelOf(b),xp=b.xp??0;const labels=['HP','Attack','Defense','Sp. Attack','Sp. Defense','Speed'];modal('<h1>'+esc(f.name)+' · '+f.year+'</h1><div class="collection">'+figure(b)+'</div><h2>Training · Level '+lv+' / '+M.MAX_LEVEL+'</h2><p>'+money(xp)+' XP · +'+M.trainingBonus(b)+' to attributes</p>'+(b.brilliant?'<p class="brilliant-label">Brilliant Mythical · base abilities 120–130 before training. Fusion-exclusive.</p>':'')+'<p class="muted">'+(lv===M.MAX_LEVEL?'Maximum level':money(M.xpForLevel(lv+1)-xp)+' XP to next level')+'</p><p class="muted ability-legend"><span class="ability-red">1–29</span> · <span class="ability-yellow">30–49</span> · <span class="ability-green">50–69</span> · <span class="ability-blue">70–100</span> · <span class="ability-white">101–140</span></p><p>Positions: '+esc(f.pos.join(', '))+' · Cost '+M.cost(f,b)+'</p>'+M.attributes(f,b).map((v,i)=>abilityRow(labels[i],v)).join('')+abilityRow('Contact',M.trainedRating(f.contact,b))+'<p class="muted">Handedness (flavor): '+esc(f.hand)+'</p>'+(f.pos.some(x=>x==='SP'||x==='RP')?'<h2>Pitching</h2>'+M.pitchStats(f,b).map((x,i)=>abilityRow(['Stuff','Command','Movement','Stamina'][i],x)).join(''):'')+(f.feat?'<p><b>Historic Feat:</b> '+esc(f.feat)+'</p>':'')+'<p class="muted">Historical line: '+f.line[0]+' AB, '+f.line[1]+' H, '+f.line[2]+' HR, '+f.line[3]+' pitching outs, '+f.line[4]+' pitching K.</p>'+(Object.values(state.lineup).includes(id)?'<p class="muted">Active lineup · protected from sale. Automatic fusion can replace this player with a legal higher-tier bobblehead.</p>':button('sell','Sell for '+money(M.sellPrice(f,b))+' BP',attrs(b))))}
const CHANGE_SORTS=[['cost-desc','Cost: highest first'],['cost-asc','Cost: lowest first'],['ability','Ability: highest first'],['rarity','Rarity: highest first'],['level','Training level: highest first'],['name','Name: A–Z']];
function choose(slot,reset=true){
 selectedSlot=slot;if(reset)changePage=0;
 const items=state.collection.filter(b=>form(b).pos.includes(slot)).map(b=>{
  const f=form(b);return {b,f,cost:M.cost(f,b),ability:M.strength({...f,stats:M.attributes(f,b),pitch:M.pitchStats(f,b),contact:M.trainedRating(f.contact,b)}),level:M.levelOf(b)};
 });
 const tie=(a,b)=>b.cost-a.cost||b.f.rarity-a.f.rarity||a.f.name.localeCompare(b.f.name)||Number(a.b.id)-Number(b.b.id);
 items.sort((a,b)=>(changeSort==='cost-asc'?a.cost-b.cost:changeSort==='ability'?b.ability-a.ability:changeSort==='rarity'?(b.b.brilliant?6:b.f.rarity)-(a.b.brilliant?6:a.f.rarity):changeSort==='level'?b.level-a.level:changeSort==='name'?a.f.name.localeCompare(b.f.name):b.cost-a.cost)||tie(a,b));
 const pageSize=40,pages=Math.max(1,Math.ceil(items.length/pageSize));changePage=Math.max(0,Math.min(changePage,pages-1));
 const current=owned(state.lineup[slot]),budget=M.allowance(state)-M.validate(state,C,false,true)+M.cost(form(current),current);
 const controls='<div class="row"><label>Sort players<select id="change-sort">'+CHANGE_SORTS.map(([v,label])=>'<option value="'+v+'" '+(v===changeSort?'selected':'')+'>'+esc(label)+'</option>').join('')+'</select></label></div>';
 const pager='<div class="row">'+button('change-prev','Previous',changePage===0?'disabled':'')+'<span class="muted">Page '+(changePage+1)+' / '+pages+'</span>'+button('change-next','Next',changePage+1>=pages?'disabled':'')+'</div>';
 modal('<h1>Assign '+esc(slot)+'</h1><p class="muted">'+items.length+' eligible bobbleheads · Available cost '+budget+'. The engine checks eligibility, unique identities and team allowance.</p>'+controls+pager+items.slice(changePage*pageSize,(changePage+1)*pageSize).map(({b,f,cost,ability,level})=>'<div class="panel row"><div class="change-player-info"><strong>'+esc(f.name)+(b.shiny?' ✦':'')+'</strong><p class="muted">'+f.year+' · '+esc(variantName(b))+' · Lv '+level+' · Ability '+Math.round(ability)+' · Cost '+cost+(b.id===current.id?' · Current player':'')+'</p></div>'+button('assign','Assign',attrs(b)+(b.id===current.id?' disabled':''))+'</div>').join('')+pager);
}
document.addEventListener('change',ev=>{
 if(ev.target.id==='change-sort'&&CHANGE_SORTS.some(([v])=>v===ev.target.value)&&!state?.mergeNotices?.length){changeSort=ev.target.value;changePage=0;choose(selectedSlot,false)}
});
const idlePanel=document.createElement('section');idlePanel.className='panel';idlePanel.id='idle-status';idlePanel.style.margin='8px 14px';idlePanel.hidden=true;nav.after(idlePanel);
function autoWagerStatus(){
 const a=autoWager;if(!a)return '';
 return '<p><strong>Auto wagers · '+esc(M.RARITY[a.tier])+'</strong> · '+(a.active?'Active':esc(a.reason||'Stopped'))+'</p><p class="muted">'+money(a.battles)+' battles · '+a.wins+'W / '+a.losses+'L / '+a.draws+'D · '+a.shinies+' Shinies</p>'+(a.active?'<p class="muted" data-auto-wager-countdown>'+autoWagerCountdown()+'</p><div class="bar"><span data-auto-wager-progress style="width:'+autoWagerProgress()+'%"></span></div>'+button('wager-auto-stop','Stop auto wagers','','primary'):'');
}
function stopAutoWager(reason='Stopped'){
 if(autoWager?.active){autoWager.active=false;autoWager.reason=reason}
 if(autoWagerTimer!==null){clearTimeout(autoWagerTimer);autoWagerTimer=null}
}
function autoWagerCountdown(){
 if(document.hidden)return 'Paused while app is hidden';
 const remaining=Math.max(0,autoWager.due-Date.now());
 return remaining?(remaining/1000).toFixed(1)+'s to next wager':'Waiting to settle next wager…';
}
function autoWagerProgress(){return Math.max(0,Math.min(100,100*(1-(autoWager.due-Date.now())/M.AUTO_WAGER_MS)))}
function scheduleAutoWager(delay=null){
 if(!autoWager?.active||autoWagerTimer!==null||document.hidden)return;
 const wait=delay===null?Math.max(0,autoWager.due-Date.now()):delay;
 autoWagerTimer=setTimeout(()=>{autoWagerTimer=null;runAutoWager()},wait);
}
document.addEventListener('visibilitychange',()=>{
 if(!autoWager?.active)return;
 if(autoWagerTimer!==null){clearTimeout(autoWagerTimer);autoWagerTimer=null}
 // A return to the foreground starts a fresh cycle; never catch up missed wagers.
 autoWager.due=Date.now()+M.AUTO_WAGER_MS;
 if(!document.hidden)scheduleAutoWager();
 updateIdleStatus();
});
function runAutoWager(){
 if(!autoWager?.active||!state)return;
 if(document.hidden)return;
 if(Date.now()<autoWager.due){scheduleAutoWager();return}
 // Other existing dialogs and clock catch-up retain their original priority.
 if(pumpBusy||catchingUp||mergeWork||state.mergeNotices?.length||document.querySelector('dialog')){scheduleAutoWager(150);return}
 try{
  const a=autoWager,r=M.autoWagerBatch(state,C,a.tier,1);
  if(r.state!==state)save(r.state);
  a.battles+=r.battles;a.wins+=r.wins;a.losses+=r.losses;a.draws+=r.draws;a.shinies+=r.shinies;
  a.due=Date.now()+M.AUTO_WAGER_MS;
  if(r.exhausted)stopAutoWager('No eligible duplicates remain');
  if(screen==='Wagers'&&(!a.active||Date.now()-autoWagerRefresh>=500)){autoWagerRefresh=Date.now();render()}
  else {header();updateIdleStatus()}
  showMergeNotice();
  if(a.active)scheduleAutoWager();
 }catch(e){stopAutoWager('Stopped: '+(e.message||String(e)));if(screen==='Wagers')render();else updateIdleStatus();notify(e.message||String(e))}
}
function updateIdleStatus(){
 if(!state||state.idle.mode==='off'&&!state.leagueIdle.active&&!state.estate.defending&&!state.estate.producing&&!state.estate.shinyProducing&&!catchingUp&&!autoWager?.active){idlePanel.hidden=true;return}
 idlePanel.hidden=false;
 let html=catchingUp?'<p><strong>Settling elapsed battles and title rewards… '+money(catchupCount)+' processed</strong></p>':'';
 if(state.idle.mode!=='off'){
  const i=state.idle,g=M.idleGym(state),stage=M.gymStage(state,g),remaining=Math.max(0,i.due-Date.now()),duration=M.stageDuration(g,stage),pct=Math.min(100,Math.max(0,100*(1-remaining/duration))),rate=i.elapsed?Math.round(i.earned*3600000/i.elapsed):0;
  html+='<strong>'+(i.mode==='highest'?'Auto-challenge':i.mode==='farm'?'Auto-farm':'Manual challenge')+'</strong> · '+esc(M.GYMS[g].name)+' · '+esc(M.stageName(stage))+'<p class="muted">'+(remaining/1000).toFixed(1)+'s remaining · '+i.battles+' battles · '+money(i.earned)+' BP · '+money(rate)+' BP/h</p><div class="bar"><span style="width:'+pct+'%"></span></div>';
 }
 if(state.leagueIdle.active){
  const i=state.leagueIdle,remaining=Math.max(0,i.due-Date.now()),pct=Math.min(100,Math.max(0,100*(1-remaining/M.LEAGUE_BATTLE_MS))),rate=i.elapsed?Math.round(i.earned*3600000/i.elapsed):0;
  html+='<p><strong>League auto-challenge</strong> · '+esc(M.LEAGUE[state.league.stage].name)+'</p><p class="muted">'+(remaining/1000).toFixed(1)+'s remaining · '+i.battles+' battles · '+money(i.earned)+' BP · '+money(rate)+' BP/h</p><div class="bar"><span style="width:'+pct+'%"></span></div>';
 }
 const e=state.estate;
 if(e.defending)html+='<p><strong>My Gym</strong> · '+timeLeft(e.defenseDue-Date.now())+' to next challenger · '+money(e.earned)+' BP earned</p>';
 if(e.producing)html+='<p><strong>Factory</strong> · '+esc(M.RARITY[e.factoryTier])+' · '+timeLeft(e.factoryDue-Date.now())+' remaining</p>';
 if(e.shinyProducing)html+='<p><strong>Shiny Factory</strong> · '+timeLeft(e.shinyDue-Date.now())+' remaining</p>';
 if(autoWager?.active)html+=autoWagerStatus();
 idlePanel.innerHTML=html;
 if(autoWager?.active){for(const node of document.querySelectorAll('[data-auto-wager-countdown]'))node.textContent=autoWagerCountdown();for(const node of document.querySelectorAll('[data-auto-wager-progress]'))node.style.width=autoWagerProgress()+'%'}
}
function pump(){
 if(!state||pumpBusy)return;
 pumpBusy=true;
 try{
  const before=state.idle.mode,now=Date.now(),started=performance.now();
  let next=state,more=mergeWork,changed=false,r={completed:0,gymCompleted:0,rewardCount:0,more:false};
  // Keep the existing 24-event merge cadence, but checkpoint several chunks together.
  for(let i=0;i<8;i++){
   const step=M.tick(next,C,now,24);
   if(step.state!==next||more){const m=M.settleAutoMerges(step.state,C);next=m.state;more=m.more;changed=true}
   r.completed+=step.completed;r.gymCompleted+=step.gymCompleted;r.rewardCount+=step.rewardCount;r.more=step.more;
   if(!r.more&&!more||performance.now()-started>=100)break;
  }
  if(changed)checkpoint(next,more);
  catchingUp=r.more||more;
  catchupCount=catchingUp?catchupCount+r.completed:0;
  if(r.gymCompleted&&screen==='Battle'&&battleKind==='gym'&&before==='single'&&state.idle.mode==='off')render();
  else if((r.completed||r.rewardCount)&&!r.more&&['Gyms','League','Merge','Packs','My Gym'].includes(screen)&&!document.querySelector('dialog'))render();
  else if(changed)header();
  if(r.rewardCount)notify('Claimed '+r.rewardCount+' title reward'+(r.rewardCount===1?'':'s'))
  updateIdleStatus();
  if(!catchingUp)showMergeNotice();if(catchingUp)setTimeout(pump,0);
 }catch(e){catchingUp=false;try{save(M.stopAllIdle(state))}catch(_){}notify(e.message||String(e));updateIdleStatus()}
 finally{pumpBusy=false}
}
document.addEventListener('click',ev=>{
 const b=ev.target.closest('button[data-action]');if(!b||b.disabled)return;
 try{const a=b.dataset.action,id=b.dataset.id;
 if(a==='theme'){if(applyTheme(b.dataset.theme))render();return}
 if(a==='wager-auto-stop'){stopAutoWager();if(screen==='Wagers'&&!document.querySelector('dialog'))render();else updateIdleStatus();return}
 if(a==='merge-ack'){save(M.acknowledgeMerge(state,C,Number(b.dataset.seq)));document.getElementById('merge-alert')?.remove();if(!document.querySelector('dialog')&&screen!=='Battle')render();showMergeNotice();return}
 if(state?.mergeNotices?.length){showMergeNotice();return}
 if(state&&!['nav','detail','close','skip','filter','prev','next'].includes(a)){pump();if(catchingUp){notify('Settling elapsed battles. Try again when caught up.');return}if(state.mergeNotices?.length){showMergeNotice();return}}
 if(a==='start'){const seed=Number(document.getElementById('seed').value);if(!Number.isInteger(seed)||seed<0||seed>4294967295)throw Error('Invalid seed');save(M.create(seed,C));screen='Collection';render();notify('Your eleven starter bobbleheads are ready.')}
 else if(a==='nav'){screen=b.dataset.screen;if(screen==='Battle')battleKind='last';document.querySelector('dialog')?.remove();page=0;render();nudgeNav(screen)}
 else if(a==='export-save'){if(!globalThis.BaseMonStorage?.exportSave)throw Error('Backup export is available in the Android app');BaseMonStorage.exportSave(JSON.stringify(state))}
 else if(a==='import-save'){if(!globalThis.BaseMonStorage?.importSave)throw Error('Backup import is available in the Android app');if(!state||confirm('Choose a save file to replace your current playthrough. Export a backup first.'))BaseMonStorage.importSave()}
 else if(a==='filter')applyCollectionFilters()
 else if(a==='prev'||a==='next'){page+=a==='prev'?-1:1;render()}
 else if(a==='detail')detail(id);
 else if(a==='fusion-reserve'){const t=Number(b.dataset.tier);if(state.fusionReserve[t]&&!confirm('Resume normal merging? Reserved duplicates may be consumed automatically.'))return;save(M.setFusionReserve(state,C,t,!state.fusionReserve[t]));render()}
 else if(a==='fusion-preview')reviewFusion(Number(b.dataset.tier));
 else if(a==='fusion-confirm'){if(!fusionPreview)throw Error('Review fusion first');const q=fusionPreview,r=M.shinyFusion(state,C,q.tier,q.ids);save(r.state);fusionPreview=null;document.querySelector('dialog:not(#merge-alert)')?.remove();render()}
 else if(a==='sell-rarity'){
  if(screen!=='Collection'||saleRarity==='')throw Error('Select a rarity first');
  const tier=Number(saleRarity),plan=M.raritySalePlan(state,C,tier);
  if(!plan.items.length){render();throw Error('No eligible players of this rarity')}
  if(confirm('Permanently sell ALL '+money(plan.items.length)+' eligible '+M.RARITY[tier]+' bobbleheads across the entire collection for '+money(plan.amount)+' BP? Current filters and pages do not limit this sale. Active starters, Shinies and Brilliants are kept; ordinary substitutes may be sold.')){
   const r=M.sellRarity(state,C,tier);save(r.state);render();notify('Sold '+money(r.count)+' '+M.RARITY[tier]+' bobbleheads for '+money(r.amount)+' BP');
  }
 }
 else if(a==='sell-page'){
  if(screen!=='Collection')throw Error('Open the collection first');
  const ids=(b.dataset.ids||'').split(',').filter(Boolean),plan=M.pageSalePlan(state,C,ids);
  if(plan.missing){render();throw Error('Collection page changed; review it again')}
  if(!plan.items.length){render();throw Error('No eligible players on this page')}
  if(confirm('Permanently sell '+plan.items.length+' displayed bobbleheads for '+money(plan.amount)+' BP?'+(plan.protectedCount?' '+plan.protectedCount+' active or Shiny/Brilliant players will be kept.':'')+' Other pages are not included.')){
   const r=M.sellPage(state,C,ids);save(r.state);render();notify('Sold '+r.count+' bobbleheads for '+money(r.amount)+' BP');
  }
 }
 else if(a==='sell'){const x=owned(id);if(!x)throw Error('Bobblehead no longer owned');const amount=M.sellPrice(form(x),x);if(confirm('Permanently sell '+form(x).name+' '+form(x).year+' (level '+M.levelOf(x)+') for '+money(amount)+' BP?')){const r=M.sellBobblehead(state,C,id);save(r.state);document.querySelector('dialog')?.remove();render();notify('Sold for '+money(r.amount)+' BP')}}
 else if(a==='close')document.querySelector('dialog')?.remove();
 else if(a==='rebalance'){if(confirm('Rebuild an affordable lineup, keeping every owned bobblehead? If necessary, basic Common replacements will be added once.')){save(M.restartIdle(M.rebalanceLegacy(state,C),Date.now()));render();notify('Lineup rebalanced. Collection preserved.')}}
 else if(a==='choose')choose(b.dataset.slot);
 else if(a==='change-prev'||a==='change-next'){changePage+=a==='change-prev'?-1:1;choose(selectedSlot,false)}
 else if(a==='assign'){save(M.restartIdle(M.assign(state,C,selectedSlot,id),Date.now()));document.querySelector('dialog')?.remove();render();notify('Lineup saved')}
 else if(a==='up'||a==='down'){const i=Number(b.dataset.index),j=i+(a==='up'?-1:1),order=state.order.slice();if(j>=0&&j<10){[order[i],order[j]]=[order[j],order[i]];save(M.restartIdle(M.setOrder(state,C,order),Date.now()));render()}}
 else if(a==='battle'){save(M.beginIdle(state,C,'single',Number(b.dataset.gym),Date.now()));battleKind='gym';screen='Battle';render()}
 else if(a==='auto-highest'||a==='auto-farm'){save(M.beginIdle(state,C,a==='auto-highest'?'highest':'farm',Number(b.dataset.gym||0),Date.now()));screen='Gyms';render()}
 else if(a==='auto-stop'){save(M.stopIdle(state));if(screen==='Battle')screen='Gyms';render()}
 else if(a==='estate'){const cmd=b.dataset.command;if(['upgrade-gym','upgrade-factory','build-shiny','set-tier'].includes(cmd)&&!confirm(cmd==='set-tier'?'Change factory tier? Current unfinished production will restart.':'Confirm facility investment?'))return;save(M.estateCommand(state,C,cmd,Date.now(),Number(b.dataset.tier||0)));render()}
 else if(a==='league-auto'){save(M.beginLeagueIdle(state,C,Date.now()));screen='League';render()}
 else if(a==='league-stop'){save(M.stopLeagueIdle(state));render()}
 else if(a==='league-battle'){save(M.leagueBattle(state,C));battleKind='league';screen='Battle';render()}
 else if(a==='pack'){
  const tier=Number(b.dataset.tier),q=Number(b.dataset.quantity||1);
  if(q===1){const r=M.openPack(state,C,tier);save(r.state);render();modal('<h1>Pack opened!</h1><div class="collection">'+figure(r.bobble)+'</div>')}
  else {
   const r=M.openBulkPacks(state,C,tier,q);save(r.state);render();modal(bulkPackSummary(r,tier));
  }
 }
 else if(a==='skip')finishBattle();
 else if(a==='wager-select'){if(!M.wagerCandidates(state,C).some(x=>x.id===id&&(!wagerDuplicatesOnly||duplicatePeople(state.collection,form).has(form(x).person))))throw Error('This bobblehead is no longer eligible');wagerSelected=id;render()}
 else if(a==='wager-prev'||a==='wager-next'){wagerPage+=a==='wager-prev'?-1:1;render()}
 else if(a==='wager-auto-start'){
  if(autoWager?.active)throw Error('Stop the current auto wager first');
  const tier=Number(b.dataset.tier);
  if(!M.randomWagerPlan(state,C,tier))throw Error('No eligible duplicate of this rarity remains');
  if(confirm('Auto wager '+M.RARITY[tier]+' ordinary duplicates until stopped or exhausted? Defeats permanently lose the stake.')){
   autoWager={active:true,tier,battles:0,wins:0,losses:0,draws:0,shinies:0,due:Date.now()+M.AUTO_WAGER_MS};autoWagerRefresh=Date.now();render();scheduleAutoWager();
  }
 }
 else if(a==='wager-repeat'){
  const plan=M.repeatWagerPlan(state,C);
  if(!plan)throw Error('No eligible duplicate of this rarity remains');
  save(M.repeatWager(state,C,plan.id));
  wagerSelected=null;battleKind='wager';screen='Battle';render();
 }
 else if(a==='wager-random'){
  const tier=Number(b.dataset.tier),plan=M.randomWagerPlan(state,C,tier);
  if(!plan)throw Error('No eligible duplicate of this rarity remains');
  const stake=owned(plan.id),f=form(stake);
  if(confirm('Permanently risk '+f.name+' '+f.year+' ('+variantName(stake)+', level '+M.levelOf(stake)+')?')){
   save(M.randomWager(state,C,tier,plan.id));
   wagerSelected=null;battleKind='wager';screen='Battle';render();
  }
 }
 else if(a==='wager'){const id=wagerSelected,b=M.wagerCandidates(state,C).find(x=>x.id===id&&(!wagerDuplicatesOnly||duplicatePeople(state.collection,form).has(form(x).person)));if(!b)throw Error('Select an eligible stake first');if(confirm('Permanently risk '+form(b).name+' '+form(b).year+' ('+M.RARITY[form(b).rarity]+')?')){save(M.wager(state,C,id));wagerSelected=null;battleKind='wager';screen='Battle';render()}}
 }catch(e){notify(e.message||String(e))}finally{showMergeNotice()}
});
globalThis.BaseMonImport=function(raw){try{const restored=M.repairShinyDeadline(M.migrate(JSON.parse(raw)),Date.now()),next=M.stopLeagueIdle(M.stopIdle(restored));next.estate.defending=false;next.estate.defenseDue=0;M.validate(next,C,false,true);save(next);stopAutoWager();autoWager=null;screen='Home';render();showMergeNotice();notify('Save restored. Battles paused; factory clocks preserved.')}catch(e){notify('Import rejected: '+e.message)}};
try{const raw=storage.load();if(raw){if(raw==='!READ_ERROR')throw Error('Save unreadable; not overwritten');state=M.repairShinyDeadline(M.migrate(JSON.parse(raw)),Date.now());M.validate(state,C,false,true);save(state)}render();showMergeNotice();pump();setInterval(pump,500)}catch(err){app.innerHTML='<h1>Save could not be loaded</h1><p>'+esc(err.message)+'</p><p>Your existing save has not been overwritten.</p>'+button('import-save','Restore a backup')+themePanel();state=null;header()}
})();