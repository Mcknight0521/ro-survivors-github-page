import test from 'node:test';
import assert from 'node:assert/strict';
import {Meadow,FieldKit,normalizeSkills,autoOptions,kitFor,panelStats,allocate,noahOnlyConfig,manaStats} from '../ro-survivors-frontend-2026-12-02/noah-meadow-combat.js';
function fixture(job="mage"){
 const skills=kitFor({id:job}),config=normalizeSkills();
 const options=config.pages[0].automation;
 const mob={x:115,y:100,hp:100,def:{damage:3,radius:4}};
 const stats=()=>({int:20,maxHp:100,matk:20,castHaste:0,speedMult:1,damageReduction:0});
 const g={state:'playing',time:1,basicAttack:'atk_rod',weapons:[],hp:100,stats:stats(),player:{x:100,y:100},enemies:[mob],
  loadout:{noahMeadowConfig:config,noahMeadowStarts:[],noahSP:16,noahMeadowCatalog:skills},
  walk:{lineClear:()=>true},inView:()=>true,moveTo(x,y){this.movePath=[{x,y}]},
  recomputeStats(int){this.stats=stats();this.stats.int=int},healPlayer(amount){this.hp=Math.min(100,this.hp+amount)}};
 const c=new Meadow(g,10);c.auto=true;c.restoreTimers([]);
 return {g,c,k:c.kit,options,mob};
}
test('INT on panel, combat, passives and regeneration',()=>{
 const {g,k}=fixture();
 assert.equal(k.max,600);k.mp=100;g.time+=.25;k.tick();assert.equal(k.mp,104);
 const hero={job:'mage',jobLevel:16,noahMeadowSkills:normalizeSkills()};
 let p=hero.noahMeadowSkills.pages[0];
 for(const i of [1,1,2])p=allocate(p,2,16,i,1);
 hero.noahMeadowSkills.pages[0]=p;
 const s=panelStats({int:20,maxHp:100,matk:30,castHaste:0},hero);
 assert.equal(s.maxMp,666);assert.equal(s.mpPerSec,16.999);
 assert.deepEqual(manaStats(2,[0,2,1,0],20),{maxMp:666,mpPerSec:16.999});
});
test('INT recompute clamps without refilling or stacking',()=>{
 const {g,k}=fixture();k.mp=560;
 g.recomputeStats(5);assert.equal(k.mp,375);g.recomputeStats(40);g.recomputeStats(40);assert.equal(k.max,900);assert.equal(k.mp,375);
});
test('Dodge closes neither distance nor into a warning; no boss-only retreat',()=>{
 const {g,c,mob}=fixture();c.trackWarning((x,y)=>y<99,()=>true);c.prepare();
 assert.ok(g.movePath[0].x<100&&g.movePath[0].y>=99);
 mob.def.boss=true;g.movePath=null;g.time++;c.prepare();assert.ok(!g.movePath);
});
test('Toggle, melee target and blocked routes',()=>{
 const {g,c,options}=fixture();options.evade=false;c.prepare();assert.ok(!g.movePath);
 options.evade=true;g.walk.lineClear=()=>false;g.time++;c.prepare();assert.ok(!g.movePath);
 g.walk.lineClear=()=>true;g.basicAttack='atk_sword';g.weapons=[{id:g.basicAttack,cfg:{range:25}}];c.kit.j=0;g.time++;c.prepare();assert.ok(!g.movePath);
});
test('Manual path is preserved; auto resumes on arrival; stop remains explicit',()=>{
 const {c,g}=fixture();c.manualWalk();g.moveTo(90,80);const path=g.movePath;c.prepare();assert.equal(g.movePath,path);assert.ok(c.auto);
 g.movePath=null;g.time+=.01;c.prepare();assert.ok(c.auto&&g.movePath);c.stop();assert.equal(c.auto,false);
});
test('Thresholds are independent; no repeated deductions per frame',()=>{
 const {g,k,c,options}=fixture();g.hp=50;k.mp=180;g.time++;c.prepare();assert.equal(k.flasks.hp,30);
 Object.assign(options,{hp:true,mp:true});k.mp=180;g.time++;c.prepare();assert.equal(g.hp,80);assert.deepEqual(k.flasks,{hp:20,mp:20});
 g.hp=1;g.time+=.1;c.prepare();assert.equal(k.flasks.hp,20);
 g.time++;c.prepare();assert.deepEqual(k.flasks,{hp:10,mp:20});
 assert.equal(k.drink('hp'),true);assert.equal(k.flasks.hp,0);
});
test('Dungeon blocks auto but permits manual flask',()=>{
 const {g,k,c,options}=fixture();g.noahManual=true;g.hp=10;k.mp=0;options.hp=options.mp=true;g.time++;c.prepare();
 assert.equal(c.auto,false);assert.ok(!g.movePath);assert.deepEqual(k.flasks,{hp:30,mp:30});assert.ok(k.drink('mp'));
});
test('Options stay on one page after save; reject malformed values',()=>{
 const {c,options}=fixture();Object.assign(options,{hp:true,hpAt:63,evade:false});
 const config=noahOnlyConfig(JSON.parse(JSON.stringify(c.config)),kitFor({id:'mage'}));
 assert.deepEqual(config.pages[0].automation,options);assert.deepEqual(config.pages[1].automation,autoOptions());
 assert.deepEqual(autoOptions({hpAt:101,mpAt:-1,hp:'true'}),autoOptions());
});
import {readFileSync} from 'node:fs';
test('Player MP bar tracks MP alone and stays hidden outside supported combat',()=>{
 const src=readFileSync(new URL('../ro-survivors-frontend-2026-12-02/build/main-B5fPZH1M.js',import.meta.url),'utf8');
 const fn=Function('ut','return ({'+src.slice(src.indexOf('placePlayerBar(){'),src.indexOf('placeHpBars(){'))+'}).placePlayerBar')({});
 const rects=[],g={clear(){rects.length=0},rect(...r){rects.push(r);return this},fill(){},position:{set(){}},scale:{set(){}}};
 const {g:game,k}=fixture();Object.assign(game,{playerBar:{g,frac:-1},noahMeadow:{kit:k},pixelScale:()=>1,screenPos:()=>({x:10,y:10})});
 game.player.view={visible:true};fn.call(game);assert.deepEqual(rects.at(-1),[-25,7,50,3]);
 k.mp=300;fn.call(game);assert.deepEqual(rects.at(-1),[-25,7,25,3]);
 game.noahMeadow=null;fn.call(game);assert.equal(rects.length,3);
});
test('Auto options do not consume charges when disabled, dead, paused or empty',()=>{
 const {g,k,c,options}=fixture();g.hp=10;options.hp=true;c.auto=false;k.autoDrink();c.auto=true;g.state='pause';k.autoDrink();
 g.state='playing';g.player.dead=true;k.autoDrink();assert.equal(k.flasks.hp,30);
 g.player.dead=false;k.flasks.hp=9;k.autoDrink();assert.equal(g.hp,10);
});

test('New and existing pursuit segments stop before crossing a warning, then resume',()=>{
 for(const existing of [false,true]){
  const {c,g,mob}=fixture();mob.x=250;
  if(existing)g.moveTo(250,100);
  let active=true;c.trackWarning(x=>x>=130&&x<=150,()=>active);
  c.prepare();assert.ok(!g.movePath);
  active=false;g.time++;c.prepare();assert.equal(g.movePath[0].x,250);
 }
});
test('Manual movement through warnings wins, even with a fresh red zone',()=>{
 const {c,g}=fixture();c.manualWalk();g.moveTo(200,100);const path=g.movePath;
 c.trackWarning(x=>x<160,()=>true);c.prepare();assert.equal(g.movePath,path);
 g.movePath=null;g.time++;c.prepare();assert.ok(g.movePath[0].x>=160);
});
test('Blocked retreat must not fall through to pursuit',()=>{
 const {c,g,mob}=fixture();mob.x=250;
 g.enemies.push({...mob,x:110});
 const attempts=[];g.moveTo=(x,y)=>{attempts.push(x);g.movePath=null};
 c.prepare();assert.equal(attempts.length,1);assert.ok(attempts[0]<100);
});
test('No automatic pursuit during pause or death',()=>{
 for(const dead of [false,true]){
  const {c,g,mob}=fixture();mob.x=250;
  if(dead)g.player.dead=true;else g.state='pause';
  c.prepare();assert.ok(!g.movePath);
 }
});

test('Melee pursuit checks the first segment but leaves a safe detour alone',()=>{
 const {c,g,mob}=fixture();mob.x=250;g.basicAttack='atk_sword';c.kit.j=0;
 g.weapons=[{id:g.basicAttack,cfg:{range:25}}];
 c.trackWarning((x,y)=>x>=130&&x<=150&&y<110,()=>true);
 c.prepare();assert.ok(!g.movePath);
 g.moveTo(100,140);const path=g.movePath;c.prepare();assert.equal(g.movePath,path);
});

test('Movement preference is scoped to page and class, apart from attacks',()=>{
 const {c,options}=fixture('swordsman');
 options.movement='noah_lv1_2';
 const saved=JSON.parse(JSON.stringify(c.config));
 const pages=noahOnlyConfig(saved,kitFor({id:'swordsman'})).pages;
 assert.equal(pages[0].automation.movement,options.movement);
 assert.equal(pages[1].automation.movement,null);
 assert.deepEqual(pages[0].autoSkills,[]);
 assert.equal(noahOnlyConfig(saved,kitFor({id:'mage'})).pages[0].automation.movement,null);
 assert.equal(autoOptions({movement:'noah_lv1_0'}).movement,null);
});
test('Movement readiness needs no target and cannot spend MP or bypass restrictions',()=>{
 for(const [job,n] of [['swordsman',2],['archer',7]]){
  const {g,c,k,options}=fixture(job);g.enemies=[];g.loadout.weapon={wtype:'활'};
  options.movement='noah_lv1_'+n;
  const before=k.mp;assert.equal(c.readyMovement()?.n,n);assert.equal(k.mp,before);
  assert.ok(!c.target);assert.equal(k.left(n),0);
  for(const [obj,key] of [[c,'manualMove'],[g,'noahManual'],[g.player,'dead'],[k,'spin'],[g.loadout,'missingWeapon']]){
    obj[key]=true;assert.equal(c.readyMovement(),null);obj[key]=false;
  }
  k.mp=0;assert.equal(c.readyMovement(),null);k.mp=before;
  k.ready.set(n,g.time+1);assert.equal(c.readyMovement(),null);g.time+=2;
  k.ranks[4+n%4]=0;assert.equal(c.readyMovement(),null);
 }
});

function moving(job='mage',rank=1){
 const f=fixture(job),{g,c,k,options}=f;
 const n=job==='mage'?27:job==='archer'?7:2;
 if(n===27)k.ranks[11]=rank;
 if(n===7)g.loadout.weapon={wtype:'활'};
 g.enemies=[];options.movement='noah_lv1_'+n;
 return {...f,n};
}
test('Teleport levels, distance, MP, cooldown and ongoing cast',()=>{
 for(let level=1;level<=5;level++){
  const {g,c,k}=moving('mage',level),mp=k.mp,x=100+10*(level+3);
  const pending={n:8,end:20};k.casts.push(pending);
  assert.equal(k.cast(27,false,{x:x+.01,y:100}),false);
  assert.equal(k.mp,mp);assert.equal(k.left(27),0);
  assert.ok(k.cast(27,false,{x,y:100}));
  assert.equal(g.player.x,x);assert.equal(k.mp,mp-(15+5*level)/2);assert.equal(k.left(27),15);
  assert.equal(k.casts[0],pending);assert.ok(!c.target);
  assert.equal(k.cast(27,false,{x:100,y:100}),false);
 }
 let page={};for(let i=1;i<=5;i++)page=allocate(page,2,6,11,1);
 assert.equal(page.levels.noah_rank_51,5);assert.equal(allocate(page,2,6,11,1),null);
});
test('No spending on collision, out of bounds or invalid destination',()=>{
 for(const block of [g=>g.walk.lineClear=()=>false,g=>g.walk.walkable=()=>false,
   g=>g.walk.resolveSwept=()=>[110,100],g=>g.bounds={x0:0,x1:115,y0:0,y1:150}]){
  const {g,k}=moving();block(g);const before=k.mp;
  for(const x of [NaN,Infinity,100,120])assert.equal(k.cast(27,false,{x,y:100}),false);
  assert.equal(k.mp,before);assert.equal(k.left(27),0);assert.equal(g.player.x,100);
 }
});
test('Manual ground selection can be cancelled without auto-target or spending',()=>{
 for(const job of ['mage','archer','swordsman']){
  const {c,g,k,n,options}=moving(job);const before=k.mp;
  c.auto=false;c.request(options.movement);assert.equal(c.aimMove,n);
  c.request(options.movement);assert.equal(c.aimMove,null);assert.equal(k.mp,before);
  assert.ok(k.cast(n,false,{x:125,y:100}));assert.equal(g.player.x,125);
  assert.ok(!c.target);assert.equal(k.mp,before-k.cost(n));
 }
});
test('Opt-in red escape without enemies avoids a second warning and respects cooldown',()=>{
 for(const job of ['mage','archer','swordsman']){
  const {g,c,k,n,options}=moving(job);options.moveRed=true;
  c.trackWarning((x,y)=>Math.hypot(x-100,y-100)<12,()=>true);
  c.trackWarning(x=>x>110,()=>true);
  const before=k.mp;c.prepare();
  assert.ok(g.player.x<=110&&Math.hypot(g.player.x-100,g.player.y-100)>=12);
  assert.equal(k.mp,before-k.cost(n));assert.ok(k.left(n)>0);assert.ok(!c.target);
  assert.ok(!g.movePath);assert.equal(c.readyMovement(),null);
 }
});
test('Unsafe, manual, unselected and disabled movement never consume MP',()=>{
 for(const state of ['blocked','manual','unselected','off','overlap','dungeon','cooldown','unlearned']){
  const {g,c,k,options}=moving();options.moveRed=state!=='off';
  if(state==='manual'){c.manualWalk();g.moveTo(150,150)}
  if(state==='blocked')g.walk.lineClear=()=>false;
  if(state==='unselected')options.movement=null;
  if(state==='dungeon')g.noahManual=true;
  if(state==='cooldown')k.ready.set(27,10);
  if(state==='unlearned')k.ranks[11]=0;
  c.trackWarning((x,y)=>state==='overlap'||Math.hypot(x-100,y-100)<9,()=>true);
  const before=k.mp;c.prepare();assert.equal(k.mp,before,state);assert.equal(g.player.x,100);
  if(state==='off'||state==='cooldown')assert.ok(g.movePath?.length);
 }
});
test('Near-mob escape opt-in follows evade setting and page persistence',()=>{
 for(const enabled of [false,true]){
  const {g,c,k,mob,options}=moving();g.enemies=[mob];
  options.moveNear=true;options.evade=enabled;
  const saved=noahOnlyConfig(JSON.parse(JSON.stringify(c.config)),kitFor({id:'mage'}));
  assert.equal(saved.pages[0].automation.moveNear,true);assert.equal(saved.pages[1].automation.moveNear,false);
  c.prepare();assert.equal(k.left(27)>0,enabled);
  if(enabled)assert.ok(g.player.x<100);
 }
});

test('Digit8 arms teleport and a canvas pointer picks the ground once',()=>{
 const src=readFileSync(new URL('../ro-survivors-frontend-2026-12-02/noah-meadow-combat.js',import.meta.url),'utf8');
 const start=src.indexOf('const keys=e=>',src.indexOf('export function mountCombat'));
 const end=src.indexOf('window.addEventListener("keydown",keys',start);
 assert.ok(start>0&&end>start);
 const {g,c,k}=moving();class Canvas{getBoundingClientRect(){return {left:10,top:20,width:400,height:300}}}
 g.app={screen:{width:400,height:300}};g.world3d={pickGround:(x,y)=>({x,y})};
 const [key,mouse]=Function('game','controller','page','controls','HTMLCanvasElement',src.slice(start,end)+'return [keys,mouse]')(g,c,c.config.pages[0],{},Canvas);
 const ev={target:new Canvas(),preventDefault(){},stopImmediatePropagation(){}};
 c.auto=false;key({...ev,code:'Digit8'});assert.equal(c.aimMove,27);c.prepare();
 mouse({...ev,button:0,clientX:145,clientY:120});
 assert.equal(c.aimMove,null);assert.equal(g.player.x,135);assert.equal(g.player.y,100);assert.equal(k.left(27),15);
});
test('Hold the movement cooldown for the chosen trigger without suppressing manual play',()=>{
 const {c,k,g,options,mob}=moving('swordsman');
 options.moveRed=true;c.config.pages[0].autoSkills=[options.movement];mob.x=135;g.enemies=[mob];c.target=mob;
 const calls=[];k.cast=(n,auto)=>calls.push([n,auto]);g.time++;c.prepare();assert.deepEqual(calls,[]);
 c.request(options.movement);assert.deepEqual(calls,[[2,undefined]]);
 options.moveNear=false;options.moveRed=false;g.time++;c.prepare();assert.deepEqual(calls.at(-1),[2,true]);
});

test('Held joystick owns movement even after the host clears the path; release resumes',()=>{
 const {g,c,k,options}=moving();options.moveRed=true;
 c.trackWarning((x,y)=>Math.hypot(x-100,y-100)<12,()=>true);
 g.touchMove={x:0,y:-.5};c.manualWalk();const before=k.mp;
 for(let i=0;i<5;i++){
   g.movePath=null;g.time+=.1;c.prepare();
   assert.equal(k.mp,before);assert.equal(g.player.x,100);assert.ok(!g.movePath);
 }
 g.touchMove.y=0;g.time+=.1;c.prepare();
 assert.ok(k.left(27)>0);assert.equal(c.auto,true);
});
test('Host silence blocks manual and automatic displacement but not walking',()=>{
 const src=readFileSync(new URL('../ro-survivors-frontend-2026-12-02/build/main-B5fPZH1M.js',import.meta.url),'utf8');
 const method=src.slice(src.indexOf('canUseRunWeapon(weapon) {'),src.indexOf('updateRunWeapons(dt) {'));
 for(const job of ['mage','swordsman','archer']){
   const {g,c,k,options,n}=moving(job);options.moveRed=true;
   g.canUseRunWeapon=Function('return ({'+method+'}).canUseRunWeapon')();
   g.buffValue=name=>Number(name==='silence');
   const before=k.mp;
   assert.equal(k.cast(n,false,{x:120,y:100}),false);
   c.trackWarning((x,y)=>Math.hypot(x-100,y-100)<10,()=>true);
   c.prepare();assert.ok(g.movePath?.length);assert.equal(k.mp,before);assert.equal(k.left(n),0);
   g.buffValue=()=>0;assert.ok(k.cast(n,false,{x:120,y:100}));
 }
});
test('A second telegraph invalidates a cached escape immediately',()=>{
 const {g,c}=moving();c.trackWarning((x,y)=>Math.hypot(x-100,y-100)<9,()=>true);
 c.prepare();const old=g.movePath[0];assert.ok(old.x>100);
 c.trackWarning(x=>x>=old.x-5,()=>true);g.time+=.01;c.prepare();
 assert.ok(g.movePath?.length);assert.ok(g.movePath[0].x<old.x-5);
});
test('An expired warning cannot trap an ongoing manual aim or prevent the next escape',()=>{
 const {g,c,k,options}=moving();options.moveRed=true;let active=true;
 c.trackWarning(()=>true,()=>active);
 c.request(options.movement);active=false;g.time+=.1;c.prepare();assert.equal(c.warnings.size,0);
 c.request(options.movement);c.trackWarning((x,y)=>Math.hypot(x-100,y-100)<12,()=>true);
 g.time+=.1;c.prepare();assert.ok(k.left(27)>0);
});
test('A failed escape cannot leave a pursuit path running into danger',()=>{
 const {g,c}=moving();g.moveTo(220,100);c.approach=g.movePath;
 c.trackWarning(()=>true,()=>true);c.prepare();assert.ok(!g.movePath);
});

test('Host save and re-entry restore only the chosen character and page, including MP and cooldown',async()=>{
 const src=readFileSync(new URL('../ro-survivors-frontend-2026-12-02/build/main-B5fPZH1M.js',import.meta.url),'utf8');
 const meadow=await import('../ro-survivors-frontend-2026-12-02/noah-meadow-combat.js');
 const start=src.indexOf('function noahSkillModel('),end=src.indexOf('let noahSoloStarting',start);
 assert.ok(start>=0&&end>start);
 let db=JSON.stringify([{id:'a',job:'mage',jobLevel:5},{id:'b',job:'mage',jobLevel:2}]),checkpoints=0;
 const api=Function('meadow','Tn','jw','notifyCloudCheckpoint',`
 const st=id=>Tn().find(c=>c.id===id),FI=c=>({id:c.job}),K5=()=>({int:20}),yg=()=>({}),
 Ah=()=>true,xa=()=>0,Cw=0,Ht=null,progressSaved=async()=>true;
 ${src.slice(start,end)}
 return {noahSaveField,noahMeadowLoadout}`)(meadow,()=>JSON.parse(db),(_,data)=>{db=JSON.stringify(data);return true},()=>checkpoints++);
 const config=normalizeSkills();config.active=1;
 let page=config.pages[1];for(let i=0;i<5;i++)page=allocate(page,2,5,11,1);
 config.pages[1]=page;Object.assign(page.automation,{moveRed:true,movement:'noah_lv1_27',hp:true,hpAt:37});
 assert.equal(await api.noahSaveField('a','noahMeadowSkills',config,true),true);
 assert.equal(checkpoints,1);assert.equal(JSON.parse(db)[1].noahMeadowSkills,undefined);
 const enter=rows=>{
   const {g}=fixture();g.loadout=api.noahMeadowLoadout(JSON.parse(db)[0]);g.enemies=[];
   const ctrl=new Meadow(g,10);ctrl.restoreTimers(rows);return ctrl;
 };
 const c=enter([]);assert.equal(c.config.active,1);assert.equal(c.kit.rank(27),5);
 assert.ok(c.kit.cast(27,false,{x:180,y:100}));c.game.time+=4;
 const next=enter(JSON.parse(JSON.stringify(c.timers())));
 assert.equal(next.kit.left(27),11);assert.equal(next.kit.mp,c.kit.mp);
 assert.equal(next.config.pages[0].automation.moveRed,false);
 assert.deepEqual(next.config.pages[1].automation,page.automation);
 next.auto=true;assert.equal(next.readyMovement(),null);next.game.time+=11;
 assert.equal(next.readyMovement()?.n,27);
});

test('Phone pad reserves joystick width, fits eight skills, follows UI scale and rotation',async()=>{
 const {touchPadSize}=await import('../ro-survivors-frontend-2026-12-02/noah-meadow-combat.js');
 for(const [w,h,inset,bottom] of [[320,568,8,8],[375,667,8,8],[390,844,8,34],[430,932,8,34],
   [568,320,8,8],[667,375,8,8],[844,390,47,21],[932,430,59,21]]){
   for(const ui of [.75,1,1.3]){
     const pad=touchPadSize(w,h,ui),cols=w>h?5:4,rows=w>h?3:4;
     assert.ok(pad>=44);assert.ok(w-inset-cols*pad-(cols-1)*4>=116);
     assert.ok(h-bottom-rows*pad-(rows-1)*4>=140);
   }
 }
 assert.ok(touchPadSize(430,932,.8)<touchPadSize(430,932,1.1));
});
test('Phone combat mount, two-thumb movement, utilities and cleanup using a simulated DOM',async t=>{
 const {mountCombat}=await import('../ro-survivors-frontend-2026-12-02/noah-meadow-combat.js');
 class Element{
  constructor(tag='div'){
   this.tagName=tag.toUpperCase();this.children=[];this.style={setProperty(k,v){this[k]=v},removeProperty(k){delete this[k]}};
   this.dataset={};this.className='';this.listeners={};this.attrs={};
   const names=()=>new Set(this.className.split(' ').filter(Boolean));
   this.classList={contains:k=>names().has(k),add:(...keys)=>this.className=[...new Set([...names(),...keys])].join(' '),
    remove:(...keys)=>this.className=[...names()].filter(k=>!keys.includes(k)).join(' '),
    toggle:(k,on)=>on?this.classList.add(k):this.classList.remove(k)};
  }
  add(x){this.append(x)}
  setAttribute(k,v){this.attrs[k]=v}
  remove(){if(this.parent)this.parent.children=this.parent.children.filter(x=>x!==this)}
  append(...nodes){for(const x of nodes){if(typeof x==='string')continue;x.remove();x.parent=this;this.children.push(x)}}
  prepend(x){x.remove();x.parent=this;this.children.unshift(x)}
  replaceChildren(...nodes){this.children=[];this.append(...nodes)}
  addEventListener(k,fn){this.listeners[k]=fn}
  removeEventListener(k,fn){if(this.listeners[k]===fn)delete this.listeners[k]}
  querySelector(cls){return this.all().find(n=>n.classList.contains(cls.slice(1)))}
  querySelectorAll(){return this.children.filter(n=>!n.disabled)}
  getBoundingClientRect(){return {left:0,top:0,width:390,height:844,right:390,bottom:844}}
  after(){} getContext(){return {clearRect(){}}}
  all(){return [this,...this.children.flatMap(n=>n.all())]}
 }
 class Canvas extends Element{}
 class Observer{observe(){}disconnect(){}}
 const dock=new Element(),win=new Element(),doc={head:new Element(),body:new Element(),documentElement:{matches:()=>true},
   createTextNode:()=>new Element(),getElementById:()=>dock,querySelector:()=>new Element(),createElement:tag=>new Element(tag)};
 const env={window:win,document:doc,Option:Element,innerWidth:390,innerHeight:844,HTMLCanvasElement:Canvas,Image:Element,
   MutationObserver:Observer,ResizeObserver:Observer,getComputedStyle:()=>({getPropertyValue:()=>1}),
   requestAnimationFrame:()=>1,cancelAnimationFrame:()=>{},setInterval:()=>1,clearInterval:()=>{}};
 for(const [key,value] of Object.entries(env)){
   const old=Object.getOwnPropertyDescriptor(globalThis,key);
   Object.defineProperty(globalThis,key,{configurable:true,value});
   t.after(()=>{if(old)Object.defineProperty(globalThis,key,old);else delete globalThis[key]});
 }
 const {g,c,k}=moving();g.app={screen:{width:390,height:844}};g.world3d={pickGround:(x,y)=>({x,y})};
 g.touchMove={x:0,y:0};k.ranks.fill(1);
 const {Shrines}=await import('../ro-survivors-frontend-2026-12-02/noah-shrines.js');
 c.shrines=new Shrines(c);
 const dispose=mountCombat(g,c,id=>id,async()=>true);
 const find=cls=>dock.all().find(n=>n.classList.contains(cls));
 assert.ok(dock.classList.contains('noah-touch'));
 const buttons=dock.all().filter(n=>n.classList.contains('skill-slot'));
 assert.equal(buttons.length,8);assert.ok(buttons.every(b=>!b.disabled));
 assert.ok(find('pad-attack'));assert.equal(dock.all().filter(n=>n.dataset.flask).length,2);
 const tools=find('noah-tools'),more=find('pad-more');assert.ok(tools.hidden);
 const tap=()=>({preventDefault(){this.blocked=true},stopPropagation(){this.stopped=true},stopImmediatePropagation(){this.stopped=true}});
 more.listeners.touchstart(tap());assert.ok(!tools.hidden);
 tools.children.find(n=>n.textContent==='自動設定').onclick();
 const chooser=find('noah-loot');
 const boxes=()=>chooser.all().find(n=>n.style.cssText?.includes('repeat(3,1fr)')).children.map(n=>n.children[0]);
 assert.equal(boxes().length,6);
 const rare=boxes()[2];rare.checked=true;await rare.onchange();
 assert.deepEqual(c.config.pages[c.config.active].automation.qualities,[2]);
 assert.ok(boxes()[2].checked);
 const pick=chooser.children[2].children[0].children[0];assert.ok(pick.checked);
 pick.checked=false;await pick.onchange();
 assert.equal(c.config.pages[c.config.active].automation.seekBlessing,false);
 assert.ok(boxes()[2].checked);
 const reset=boxes()[2];reset.checked=false;await reset.onchange();
 assert.deepEqual(c.config.pages[c.config.active].automation.qualities,[]);
 chooser.all().find(n=>n.textContent==='完成').onclick();
 tools.children.find(n=>n.textContent==='物品與戰鬥選單').onclick();assert.ok(dock.classList.contains('show-native'));
 more.listeners.touchstart(tap());assert.ok(!dock.classList.contains('show-native'));
 c.auto=false;const press=tap();buttons[7].listeners.touchstart(press);
 assert.ok(press.blocked&&press.stopped);assert.equal(c.aimMove,27);
 g.touchMove.x=1;
 const finger={clientX:130,clientY:100},canvas=new Canvas(),before=k.mp;
 win.listeners.pointerdown({...tap(),target:canvas,pointerType:'touch',button:0,...finger});
 assert.equal(k.mp,before);
 const event={...tap(),target:canvas,changedTouches:[finger],touches:[{},finger]};
 win.listeners.touchstart(event);assert.ok(event.blocked&&event.stopped);
 assert.equal(k.mp,before-10);assert.equal(g.player.x,130);assert.equal(g.touchMove.x,1);
 const pinch={...tap(),target:canvas,changedTouches:[finger]};win.listeners.touchstart(pinch);
 assert.ok(!pinch.blocked);assert.equal(k.mp,before-10);
 dispose();assert.deepEqual(win.listeners,{});assert.ok(!dock.classList.contains('noah-touch'));
});

test('Saved six-slot bar clears touch controls without changing the desktop position',async()=>{
 const {layoutBars}=await import('../ro-survivors-frontend-2026-12-02/noah-meadow-combat.js');
 const el={offsetWidth:308,offsetHeight:78,style:{}},bar=Object.freeze({x:1,y:1,autoPosition:false});
 const reserved=[{left:170,right:382,top:610,bottom:810},{left:0,right:116,top:696,bottom:844}];
 layoutBars([{el,bar}],reserved,390,844,true);
 assert.ok(parseFloat(el.style.top)+78<=610);
 layoutBars([{el,bar}],reserved,390,844);
 assert.equal(el.style.top,'766px');assert.equal(el.style.left,'82px');
});
test('Auto chooses a safe landing without a ground prompt for each profession',()=>{
 for(const job of ['mage','swordsman','archer']){
  const {k,c,options,n}=moving(job);
  c.request(options.movement);assert.equal(c.aimMove,null);assert.ok(k.left(n)>0);
 }
});
test('Default learned movement handles a warning with no tap',()=>{
 const {k,c,options}=fixture('swordsman');
 assert.equal(options.movement,'noah_lv1_2');
 c.trackWarning((x,y)=>Math.hypot(x-100,y-100)<12,()=>true);
 c.prepare();assert.ok(k.left(2)>0);assert.ok(c.aimMove==null);
 assert.ok(autoOptions({moveOff:true}).moveOff);
});
test('Directional activation with or without target and while overriding auto',()=>{
 for(const job of ['mage','archer','swordsman'])for(const auto of [true,false]){
  const {c,k,g,options,n}=moving(job);c.auto=auto;c.manualMove=true;
  if(auto)c.target={x:900,y:900,hp:100,def:{radius:1}};
  g.touchMove={x:.3,y:.4};c.moveAxes=(x,y)=>[-y,x];
  const before=k.mp;assert.ok(c.request(options.movement));
  assert.equal(c.aimMove,null);assert.equal(g.player.x,68);assert.equal(g.player.y,124);
  assert.equal(k.mp,before-k.cost(n));assert.ok(k.left(n)>0);
  if(n===2)assert.ok(k.effects.some(e=>e.n===2&&e.travel));
 }
});
test('Arrow key direction respects walls and does not spend on failure',()=>{
 const {c,g,k,options}=moving();c.auto=false;g.keys=new Set(['arrowup']);
 const before=k.mp;g.walk.lineClear=()=>false;assert.equal(c.request(options.movement),false);
 assert.equal(k.mp,before);assert.equal(k.left(27),0);
 g.walk.lineClear=()=>true;assert.ok(c.request(options.movement));assert.equal(g.player.y,60);
});
