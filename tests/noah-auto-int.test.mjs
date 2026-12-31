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
