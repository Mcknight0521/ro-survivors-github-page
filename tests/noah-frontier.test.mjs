import test from 'node:test';
import assert from 'node:assert/strict';
import {geometry,makeMap} from '../ro-survivors-frontend-2026-12-02/noah-route.js';
import {regionAt} from '../ro-survivors-frontend-2026-12-02/noah-atlas.js';
import {frontier,HOMES} from '../ro-survivors-frontend-2026-12-02/noah-meadow-combat.js';
import {stations} from '../ro-survivors-frontend-2026-12-02/noah-prologue.js';
function flood({mask,w},x,y){
 const seen=new Set([x+y*w]);
 for(const k of seen)for(const n of [k-1,k+1,k-w,k+w])if(mask[n])seen.add(n);
 return (a,b)=>seen.has(a+b*w);
}
test('connected round trip to all objectives, preserving party and town footprints',()=>{
 const {walk,tiles}=geometry("field",true);
 assert.equal(geometry("field").walk.w,160);assert.equal(walk.w,308);
 const reachable=flood(walk,80,25),back=flood(walk,278,60);
 for(const [x,y] of [...HOMES,...frontier,[80,31],[87,112],[278,60],[160,80],[238,60]]){
   assert.ok(reachable(x,y)&&back(x,y),[x,y].join(","));
 }
 assert.ok(!reachable(160,30)&&!reachable(239,80));assert.ok(tiles.includes(6)&&tiles.includes(4));
 const town=flood(geometry("town").walk,174,48);
 for(const [,,x,y] of stations)assert.ok(town(x,y));
 assert.deepEqual([80,158,235,236,302].map(x=>regionAt({x:x*10},10)),[1,2,2,3,3]);
});
test('map mesh and minimap can be built with valid atlas UVs',()=>{
 globalThis.document={createElement(){return {getContext:()=>({fillRect(){},strokeRect(){}}),toDataURL:()=>"mock"}}};
 try{
 for(const wide of [false,true]){
  const map=makeMap("field",wide);
  assert.equal(map.cells.length,map.width*map.height*8);
  assert.ok(map.cells.every(x=>x>=0&&x<=1));assert.ok(map.walls.every(Number.isFinite));
 }
 }finally{delete globalThis.document}
});
import {journal,talk,gather,retreat,fieldPrompt} from '../ro-survivors-frontend-2026-12-02/noah-prologue.js';
import {Meadow} from '../ro-survivors-frontend-2026-12-02/noah-meadow-combat.js';
test('old quest save through wolf, investigation, library and final lock',()=>{
 let hero={noahPrologue:{version:1,step:13,claimed:[1]},exp:41};
 for(let step=13;step<22;step++){
  const j=journal(hero);assert.equal(j.step,step);
  if(!j.inField)hero.noahPrologue=talk(hero,j.npc,step);
  else {
   const g={noahRoute:true,state:"playing",player:{x:805,y:805},noahGateReturn:false,killsBy:new Map(),noahMeadow:{},noahQuest:step};
   assert.match(fieldPrompt(g,10),/翠野深處/);
   assert.equal(retreat(hero,{...g,noahGateReturn:true},false,true),false);
   if(step===14)g.killsBy.set("baby_desert_wolf",1);
   else {
     assert.equal(gather(g,10),false);g.player={x:2785,y:605};
     assert.equal(gather({...g,noahTraining:true},10),false);
     assert.equal(gather({...g,player:{...g.player,dead:true}},10),false);
     assert.equal(gather(g,10),true);assert.equal(gather(g,10),false);
   }
   assert.equal(retreat(hero,g,false,true),false);
   g.noahGateReturn=true;
   assert.equal(retreat(hero,{...g,player:{dead:true}},false,true),false);
   assert.equal(retreat(hero,g,false,true),true);assert.equal(retreat(hero,g,false,true),false);
  }
  hero=JSON.parse(JSON.stringify(hero));
 }
 assert.equal(hero.exp,41);assert.deepEqual(journal(hero).pending,[2,3,4,5,6,7]);
 assert.equal(talk(hero,"格蘭",22),null);
});
test('added world spawns survive resumption without changing base slots',()=>{
 const game={loadout:{noahMeadowStarts:[]},script:{noahFrontier:true},state:'playing',time:1,player:{},spawnEnemy(id,m,b,p){return {...p,def:{id},hp:30,maxHp:30}}};
 const c=new Meadow(game,10);c.populate();
 const ids=c.slots.map(s=>s.enemy.def.id);
 assert.ok(ids.includes('baby_desert_wolf'));assert.equal(ids.length,HOMES.length+frontier.length);
 const copy=new Meadow(game,10,{meadowSlots:c.snapshot()});copy.populate();
 assert.deepEqual(copy.slots.map(s=>s.enemy.def.id),ids);
});
import {atlas,localMap} from '../ro-survivors-frontend-2026-12-02/noah-atlas.js';
test('while open, player pin and regional label follow actual coordinates independently of selected quest',()=>{
 const fields={},buttons=[{},{},{}],el=k=>fields[k]??={setAttribute(a,v){this[a]=v}};
 const dialog={querySelector:el,querySelectorAll:()=>buttons,addEventListener(){},showModal(){},close(){this.onclose()},remove(){}};
 const before=globalThis.setInterval,clear=globalThis.clearInterval;
 let tick;
 globalThis.document={createElement:()=>dialog,body:{append(){}}};
 globalThis.setInterval=fn=>{tick=fn;return 1};globalThis.clearInterval=()=>{tick=null};
 try{
   const p={x:805,y:315};
   atlas(1,()=>p,10,{isConnected:true},{done:4,inField:true,title:"異常的魔物"});
   const goal=el('[data-goal]').transform;
   for(const [x,label] of [[80,"翠野"],[180,"翠野深處"],[260,"蟻穴"],[80,"翠野"]]){
     p.x=x*10;p.y=605;tick();
     assert.ok(el('[data-pos]').textContent.includes(label+'　('));assert.equal(el('[data-local]').transform,'translate('+(x+.5)+' 60.5)');
     assert.equal(el('[data-goal]').transform,goal);
   }
   buttons[0].onclick();assert.equal(tick,null);assert.match(localMap(1,false),/0 0 160 160/);
 }finally{globalThis.setInterval=before;globalThis.clearInterval=clear;delete globalThis.document}
});
test('terrain keeps neutral multiplicative shadow and zero additive light in every scene',()=>{
 globalThis.document={createElement:()=>{const c={fillRect(){},strokeRect(){}};return {getContext:()=>c,toDataURL:()=>"mock"}}};
 try{
  for(const [scene,wide] of [["town",false],["field",false],["field",true]]){
    const m=makeMap(scene,wide);
    const color=t=>t.source.resource.getContext("2d").fillStyle;
    assert.equal(color(m.shadow),'white');assert.equal(color(m.light),'black');
  }
 }finally{delete globalThis.document}
});
import {objectiveMet} from '../ro-survivors-frontend-2026-12-02/noah-prologue.js';
test('outbound map changes to delivery only with the correct objective',()=>{
 const g={killsBy:new Map([['poring',1]]),noahCrystal:true};
 for(const step of [8,11,14,17]){
  assert.equal(journal({noahPrologue:{version:1,step}}).returning,false);
  assert.equal(objectiveMet(g,step),step===17);
  assert.equal(journal({noahPrologue:{version:1,step:step+1}}).returning,true);
 }
});
