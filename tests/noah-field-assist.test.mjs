import test from 'node:test';
import assert from 'node:assert/strict';
import {Meadow,FieldKit,normalizeSkills,autoOptions,kitFor,panelStats,allocate,noahOnlyConfig,manaStats} from '../ro-survivors-frontend-2026-12-02/noah-meadow-combat.js';
function fixture(job="mage"){
 const skills=kitFor({id:job}),config=normalizeSkills();
 const options=config.pages[0].automation;
 const mob={x:115,y:100,hp:100,def:{damage:3,radius:4}};
 const stats=()=>({int:20,maxHp:100,matk:20,castHaste:0,speedMult:1,damageReduction:0});
 const g={noahTraining:true,state:'playing',time:1,basicAttack:'atk_rod',weapons:[],hp:100,stats:stats(),player:{x:100,y:100},enemies:[mob],
  loadout:{noahMeadowConfig:config,noahMeadowStarts:[],noahSP:16,noahMeadowCatalog:skills},
  walk:{lineClear:()=>true},inView:()=>true,moveTo(x,y){this.movePath=[{x,y}]},
  recomputeStats(int){this.stats=stats();this.stats.int=int},healPlayer(amount){this.hp=Math.min(this.stats.maxHp,this.hp+amount)}};
 const c=new Meadow(g,10);c.auto=true;c.restoreTimers([]);
 return {g,c,k:c.kit,options,mob};
}
import {readFileSync} from 'node:fs';
import {safeRoute,wants} from '../ro-survivors-frontend-2026-12-02/noah-field-assist.js';
import {Shrines} from '../ro-survivors-frontend-2026-12-02/noah-shrines.js';
const host=readFileSync(new URL('../ro-survivors-frontend-2026-12-02/build/main-B5fPZH1M.js',import.meta.url),'utf8');
test("stalled retreat drops its blocked heading, never teleports",()=>{
 const {g,c}=fixture();c.prepare();assert.ok(g.movePath[0].x<100);
 for(let i=0;i<6;i++){g.time+=.16;c.prepare()}
 assert.ok(g.movePath.some(q=>Math.abs(q.y-100)>2));
 assert.equal(g.player.x,100);assert.equal(g.player.y,100);
});
test("corner with only a short sideways exit follows connected walkable segments",()=>{
 const {g,c,mob}=fixture();
 g.walk.lineClear=(x,y,a,b)=>Math.hypot(x-a,y-b)<=8.1&&a>=100&&b>=100&&a<=130&&b<=145;
 c.trackWarning((x,y)=>x>109,()=>true);
 c.prepare();assert.ok(g.movePath.length>1);assert.equal(g.movePath[0].x,100);
 assert.ok(safeRoute(c,g.movePath,[mob]));assert.ok(g.movePath.at(-1).y>120);
 c.manualWalk();g.moveTo(101,106);const manual=g.movePath;g.time++;c.prepare();assert.equal(g.movePath,manual);
});
test('elite pays once, walking required, manual input and warning win',()=>{
 const {g,c,mob,options}=fixture();g.enemies=[];g.noahShrineRandom=()=>0;
 Object.assign(mob,{elite:true,x:146});const s=c.shrines;
 s.kill(mob);s.kill(mob);assert.equal(s.drops.length,1);
 c.prepare();assert.equal(g.movePath[0].x,146);assert.ok(!s.active("威力"));
 c.trackWarning(x=>x>119&&x<130,()=>true);g.time+=.5;c.prepare();assert.ok(!g.movePath);
 c.warnings.clear();g.time+=2;options.seekBlessing=false;c.prepare();assert.ok(!g.movePath);
 c.auto=false;g.player.x=146;c.prepare();assert.ok(s.active("威力"));assert.equal(s.drops.length,0);
 g.time+=10;s.kill({...mob});c.prepare();g.time+=19.9;assert.ok(s.active("威力"));g.time+=.1;assert.ok(!s.active("威力"));
});
test("no AI movement through walls and no activation across a thin wall",()=>{
 const {g,c,mob}=fixture();g.enemies=[];g.noahShrineRandom=()=>0;g.walk.lineClear=()=>false;
 c.shrines.kill({...mob,elite:true,x:102});c.prepare();assert.equal(c.shrines.drops.length,1);assert.ok(!g.movePath);
});
test('quality selection defaults to everything, card paths and unknowns bypass',()=>{
 const opts=autoOptions({qualities:[2,2,4,-1,77,'1']});
 assert.deepEqual(opts.qualities,[2,4]);
 for(let q=0;q<6;q++){
  for(const kind of ["loot","drop"]){
    const d={kind,quality:q,value:0};
    assert.equal(wants(d,[]),true);assert.equal(wants(d,opts.qualities),[2,4].includes(q));
  }
  for(const d of [{kind:"card"},{kind:"drop",value:1},{kind:'meat'},{kind:"zeny"}])assert.ok(wants({...d,quality:q},[3]));
 }
 assert.ok(wants({kind:'loot'},[2]));
 const cfg=normalizeSkills({v:2,pages:[{automation:opts}]});
 assert.deepEqual(normalizeSkills(JSON.parse(JSON.stringify(cfg))).pages[0].automation.qualities,[2,4]);
});
test('actual host pickup loop checks quality before vacuum, never consumes skipped loot',()=>{
 const {c,options,g}=fixture();options.qualities=[3];
 const code=host.slice(host.indexOf('updatePickups(e){var o;'),host.indexOf('if(this.pickups.some(i=>i.dead)',host.indexOf('updatePickups(e){var o;')));
 const step=Function('Ci','return ({'+code+'}}).updatePickups')(()=>10000);
 const got=[];Object.assign(g,{noahMeadow:c,chestCost:()=>0,buffValue:()=>0,collect:i=>got.push(i.kind),pickups:['loot','card','chest'].map(kind=>({kind,quality:1,x:100,y:80,magnet:true,vacuum:true,update(){}}))});
 step.call(g,.1);assert.deepEqual(got,['card']);assert.ok(!g.pickups[0].dead&&!g.pickups[0].magnet);assert.ok(g.pickups[2].dead);
 options.qualities=[];step.call(g,.1);assert.deepEqual(got,['card','loot']);
});
test("only elites get a 10% roll; equal seven buckets including the final boundary",()=>{
 const {g,c,mob}=fixture(),s=c.shrines;let rolls=0;
 g.noahShrineRandom=()=>{rolls++;return .10};
 s.kill(mob);assert.equal(rolls,0);
 const failed={...mob,elite:true};s.kill(failed);s.kill(failed);assert.equal(rolls,1);assert.equal(s.drops.length,0);
 for(let i=0;i<7;i++){
  const seq=[.0999999,(i+.5)/7];g.noahShrineRandom=()=>seq.shift();s.kill({...mob,elite:true});
 }
 assert.deepEqual(s.drops.map(b=>b.name),['威力','魔力','狂暴','神速','生命','擴張','雷霆']);
 assert.equal(new Shrines(c,s.save()).drops.length,7);
});
test('single-target and DoT host share exactly one power multiplier, no extra level',()=>{
 const {g,c}=fixture();g.noahMeadow=c;
 const a=host.indexOf('if(this.noahMeadow&&!o&&!h){'),b=host.indexOf('const g=50*',a);
 const calc=Function('noahFactor','s','let i=1,o=false,h=false,e={def:{}},n={};'+host.slice(a,b)+'return i');
 c.shrines.activate("威力");c.shrines.activate("威力");
 for(const part of ["普攻","點燃","流血","落焰地面"])assert.equal(calc.call(g,()=>.5,{part}),.6);
 g.time+=20;assert.equal(calc.call(g,()=>.5,{}),.5);
});
test("lightning hits every valid monster once each second, 20 pulses, no invisible hits; regen is flat",()=>{
 const {g,c,mob}=fixture();g.hp=1;g.stats.maxHp=5000;
 const b={...mob,x:140,def:{radius:0}},far={...b,x:141},hidden={...b,hiddenUntil:100};
 g.enemies=[mob,b,mob,far,hidden,{...mob,dead:true}];
 const hits=[];g.damageEnemy=(m,v,info)=>hits.push([m,v,info.noahElement]);
 c.shrines.activate("雷霆");c.shrines.activate("生命");c.shrines.tick(false);assert.equal(hits.length,0);
 for(let t=1;t<=21;t++){
  g.time++;c.shrines.tick(false);c.shrines.tick(false);
  if(t===7)c.shrines=new Shrines(c,JSON.parse(JSON.stringify(c.shrines.save())));
  assert.equal(hits.length,2*Math.min(t,20));assert.equal(g.hp,1+100*Math.min(t,20));
 }
 assert.ok(hits.every(([m,v,el],i)=>m===(i%2?b:mob)&&v===1000&&el==='lightning'));
});
test("expansion adds area; haste multiplies existing speed and leaves cooldown alone",()=>{
 const {c,g,k,mob}=fixture();k.ranks[4]=1;g.stats.areaMult=1.25;g.stats.castHaste=.25;
 const r=k.areaRadius(10),cost=k.cost(8);assert.ok(cost>0);
 for(const name of ['擴張','神速','狂暴','魔力'])c.shrines.activate(name);
 k.sync();assert.equal(g.stats.speedMult,1.2);assert.equal(k.cost(8),0);
 assert.ok(Math.abs(k.areaRadius(10)/r-Math.sqrt(1.75/1.25))<1e-6);
 let dt=0;c.tickWeapon({id:g.basicAttack,update:t=>dt=t},1);assert.equal(dt,1.4);
 c.target=mob;g.player.cast=()=>{};k.mp=0;
 assert.ok(k.cast(8));assert.ok(Math.abs(k.casts[0].end-g.time-1/1.25/1.4)<1e-6);
 g.time+=20;k.sync();assert.equal(g.stats.speedMult,1);assert.equal(k.areaRadius(10),r);assert.equal(k.cost(8),cost);
});
test("training feature isolated from field and manual maps; challenge disabled",()=>{
 const {g,c}=fixture();assert.equal(c.shrines.open,undefined);
 for(const mode of [{noahTraining:false},{noahManual:true},{noahRoute:true}]){
  const n=new Meadow({...g,...mode},10);assert.equal(n.shrines,null);
 }
});
test('expansion updates projected thunder area and hit region, and checks obstacles',()=>{
 const {g,c,k,mob}=fixture();const targets=[];
 g.damageEnemy=m=>targets.push(m);
 const outer={...mob,x:146,def:{radius:0}},blocked={...mob,y:107};
 g.enemies=[outer,blocked];g.walk.lineClear=(x,y,a,b)=>b!==107;
 k.thunderPulse();assert.equal(targets.length,0);
 c.shrines.activate("擴張");k.thunderPulse();
 assert.deepEqual(targets,[outer]);assert.equal(k.effects.findLast(e=>e.n===26).r,40*Math.sqrt(1.5));
});
test('walking chooses another reachable shrine and cancels safely on steering',()=>{
 const {g,c}=fixture();g.enemies=[];
 c.shrines.drops=[{x:120,y:100,name:"威力"},{x:100,y:140,name:"生命"}];
 g.walk.pathTo=(x,y,a,b)=>a===120?null:[{x:a,y:b}];c.prepare();
 assert.deepEqual(g.movePath,[{x:100,y:140}]);g.touchMove={x:1,y:0};g.time+=.1;c.prepare();
 assert.equal(g.movePath,null);assert.equal(c.shrines.drops.length,2);
});
test('replica does not request an excluded quality and still asks for the card',()=>{
 const {c,options,g}=fixture();options.qualities=[4];
 const start=host.indexOf('replicaPickups(e,t){const s=this.player');
 const step=Function('return ({'+host.slice(start,host.indexOf('sweepPickups(){',start))+'}).replicaPickups')();
 const taken=[];Object.assign(g,{noahMeadow:c,chestCost:()=>0,sweepPickups(){},coop:{take(o){taken.push(o.kind)}},
 pickups:['loot','card'].map(kind=>({kind,quality:0,x:100,y:80,update(){},view:{}}))});
 step.call(g,.1,400);assert.deepEqual(taken,['card']);
});
