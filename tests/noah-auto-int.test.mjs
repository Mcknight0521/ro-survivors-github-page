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
 assert.equal(s.maxMp,616);assert.equal(s.mpPerSec,17);
 assert.deepEqual(manaStats(2,[0,2,1,0],20),{maxMp:616,mpPerSec:17});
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
  assert.equal(g.player.x,x);assert.equal(k.mp,mp-15-5*level);assert.equal(k.left(27),15);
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
  c.request(options.movement);assert.equal(c.aimMove,n);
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
 key({...ev,code:'Digit8'});assert.equal(c.aimMove,27);c.prepare();
 mouse({...ev,button:0,clientX:145,clientY:120});
 assert.equal(c.aimMove,null);assert.equal(g.player.x,135);assert.equal(g.player.y,100);assert.equal(k.left(27),15);
});
test('Hold the movement cooldown for the chosen trigger without suppressing manual play',()=>{
 const {c,k,g,options,mob}=moving('swordsman');
 options.moveRed=true;c.config.pages[0].autoSkills=[options.movement];mob.x=135;g.enemies=[mob];c.target=mob;
 const calls=[];k.cast=(n,auto)=>calls.push([n,auto]);g.time++;c.prepare();assert.deepEqual(calls,[]);
 c.request(options.movement);assert.deepEqual(calls,[[2,undefined]]);
 options.moveRed=false;g.time++;c.prepare();assert.deepEqual(calls.at(-1),[2,true]);
});
