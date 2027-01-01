import assert from "node:assert/strict";
import test from "node:test";
import {FieldKit,kitFor,jobPoints,ranksFor,normalizeSkills,noahOnlyConfig,allocate,description,paintElement,skillAreaRadius} from "../ro-survivors-frontend-2026-12-02/noah-meadow-combat.js";
const skills=kitFor({id:"mage"});
function setup(indices,matk=100){
  const config=normalizeSkills();
  for(const i of indices)config.pages[0]=allocate(config.pages[0],2,indices.length,i+4,1);
  const saved=noahOnlyConfig(JSON.parse(JSON.stringify(config)),skills);
  const enemy=x=>({x,y:0,hp:10000,def:{radius:0}});
  const enemies=[enemy(40),enemy(61),enemy(67),enemy(30)],hits=[];
  const game={noahRandom:()=>1,time:1,state:"playing",hp:100,stats:{maxHp:100,matk,castHaste:0,speedMult:1,damageReduction:0},weapons:[],hitElem:new Map(),
    player:{x:0,y:0,cast(){}},walk:{lineClear:(x,y,a)=>a!==30},inView:()=>true,
    loadout:{noahSP:indices.length},damageEnemy(m,d,info){hits.push({m,d,...info});m.hp-=d}};
  const controller={game,target:enemies[0],size:10,candidates:()=>[...enemies,enemies[1]],config:saved};
  return {game,hits,controller,kit:new FieldKit(controller,skills)};
}
test('First rank, old save and job separation',()=>{
 assert.deepEqual(skills.map(s=>s.n),[8,9,10,11,24,25,26,27]);
 assert.equal(jobPoints({job:"mage",jobLevel:1}),3);
 for(let i=0;i<13;i++){
  const page=allocate({},2,1,i,1);
  assert.equal(ranksFor(page,2,1)[i],1);
  assert.equal(allocate(page,2,1,(i+1)%13,1),null);
  assert.deepEqual(ranksFor(allocate(page,2,1,i,-1),2,1),Array(13).fill(0));
 }
 const old={levels:Object.fromEntries(Array.from({length:8},(_,i)=>['noah_rank_'+(16+i),i===5?3:1]))};
 assert.deepEqual(ranksFor(old,2,3),[0,0,0,0,0,2,0,0,0,0,0,0,0]);
 for(const j of [0,1,3,4,5]){
   assert.deepEqual(ranksFor({},j,0),j<2?[0,0,0,0,...Array(j===1?6:4).fill(1),...Array(j===1?2:3).fill(0)]:Array(8).fill(1));
   const page=allocate({},j,1,4,1);
   assert.equal(ranksFor(page,j,1)[4],2);
   assert.equal(allocate(page,j,1,5,1),null);
 }
});
for(const [i,s] of skills.entries())test(s.name,()=>{
 const {kit,hits,game}=setup([i]),n=s.n;
 assert.match(description(2,i+4,1),/\d/);
 assert.equal(kit.cast(skills[(i+1)%8].n,true),false);
 const mp=kit.mp;
 assert.equal(kit.cast(n,false,n===27?{x:20,y:0}:null),true);
 assert.equal(kit.mp,mp-[20,15,32,10,32,25,32,20][i]/2);
 assert.equal(kit.cast(n),false);
 const saved=kit.save();
 const other=setup([i]).kit;other.restore(saved);
 assert.equal(other.left(n),kit.left(n));assert.equal(other.mp,kit.mp);
 game.time+=2.1;kit.tick();
 if(n===27){assert.equal(hits.length,0);assert.equal(game.player.x,20);return}
 if(n===11){assert.equal(hits.length,0);assert.equal(kit.splitWardDamage(10),9.5);return}
 const area=[10,24,26].includes(n);
 assert.equal(hits.length,area?2:1);
 for(const h of hits){
   assert.equal(h.noahElement,["fire","ice","fire",null,"ice","lightning","lightning"][i]);
   assert.equal(h.src,s.id);assert.equal(h.part,s.name);
   assert.equal(h.d,[180,135,160,0,160,210,160][i]);
 }
 if(area)assert.equal(skillAreaRadius(n,10,1,4),50);
});
test("Independent casts, resource and distance checks",()=>{
 const {kit,game,hits,controller}=setup([4,5,6],200);
 controller.target.x=150;assert.equal(kit.cast(24),false);
 controller.target.x=40;kit.mp=0;assert.equal(kit.cast(24),false);kit.mp=300;
 for(const n of [24,25,26])assert.ok(kit.cast(n));
 game.time+=1.51;kit.tick();assert.equal(hits.length,1);assert.equal(hits[0].d,410);
 game.time+=1;kit.tick();assert.equal(hits.length,5);
});
test("New visual effects draw finite paths",()=>{
 let lines=0;
 const coord=(x,y)=>{assert.ok(Number.isFinite(x+y));lines++};
 const ctx={save(){},restore(){},beginPath(){},stroke(){},moveTo:coord,lineTo:coord};
 for(const n of [24,25,26])for(const k of [0,.3,.8]){
   const before=lines;
   paintElement(ctx,n,{x:0,y:0},{x:20,y:30},25,k,n===25?null:{points:[{x:40,y:15}]});
   assert.ok(lines>before);
 }
});

test("Unlocked auto skill, obstacle and zero MP",()=>{
 const {kit,controller,game,hits}=setup([5]);
 controller.auto=true;controller.enabled=id=>id==="noah_lv1_25";
 game.walk.lineClear=()=>false;game.time+=.1;kit.tick();assert.equal(kit.casts.length,0);
 game.walk.lineClear=()=>true;game.time+=.1;kit.tick();assert.equal(kit.casts.length,1);
 game.time+=1.51;kit.tick();assert.equal(hits.length,1);
});
import {damageParts,paintNoahStatuses,arcLayout} from "../ro-survivors-frontend-2026-12-02/noah-meadow-combat.js";
test("Card increases and independent more multiplier",()=>{
 const stats={damageMult:1.03,dotDmg:.03,noahModifiers:[{tag:"spell",kind:"more",rate:.5}]};
 for(const [part,val] of [["hit",154.5],["ground",159],["ignite",106],["bleed",106]]){
   const r=damageParts(10,1,0,0,stats,part,100);
   assert.ok(Math.abs(r.host*1.03-val)<1e-8);
 }
});
test("Fire arrow, strongest ignite, expiry and independent bleed",()=>{
 const {kit,controller,game,hits}=setup([0]),m=controller.target;
 game.noahRandom=()=>.0999;kit.hit(8,m,150);kit.rollIgnite(m,10,10,1);
 kit.applyDot(m,5,"bleed",100,1);
 for(let i=0;i<5;i++){game.time++;if(i===1)m.x++;kit.tick()}
 assert.deepEqual(hits.filter(x=>x.part==="點燃").map(x=>x.d),[108,108,108]);
 assert.deepEqual(hits.filter(x=>x.part==="流血").map(x=>x.d),[50,75,50,50,50]);
 assert.equal(kit.burns.size+kit.dots.size,0);
 game.noahRandom=()=>.1;kit.rollIgnite(m,8,100,6);assert.equal(kit.burns.size,0);
});
test("Ground rolls each half second, deterministic catch-up, no duplicate targets",()=>{
 const {kit,controller,game,hits}=setup([2]),m=controller.target;
 controller.candidates=()=>[m,m];let rolls=0;
 game.noahRandom=()=>++rolls===2?0:1;
 kit.cast(10);game.time+=2;kit.tick();game.time+=4;kit.tick();
 assert.equal(rolls,7);
 assert.deepEqual(hits.filter(x=>x.part==="落焰地面").map(x=>x.d),Array(6).fill(48));
 assert.equal(hits.filter(x=>x.part==="點燃"&&Math.abs(x.d-28.8)<1e-8).length,3);
 assert.equal(kit.fields.length,0);
});
test("Combat clock VFX paths, death cleanup",()=>{
 const {kit,controller,game}=setup([2]),m=controller.target;
 kit.cast(10);game.time+=2;kit.tick();
 for(const k of ["bleed","ignite"])kit.applyDot(m,10,k,100,game.time);
 let draws=0;
 const ctx=new Proxy({},{get:()=> (...args)=>{draws++;assert.ok(args.every(Number.isFinite))}});
 for(let i=0;i<60;i++)paintNoahStatuses(ctx,kit,m=>m,m=>m,28,game.time+i/30);
 assert.ok(draws>1000);m.dead=true;game.time+=1/60;kit.tick();assert.equal(kit.burns.size+kit.dots.size,0);
});
test("Touch controls do not overlap",()=>{
 for(const [w,h] of [[320,568],[390,844],[844,390],[568,320]]){
   const {skills,tools,attack}=arcLayout(w,h),a=[...skills,...tools,attack];
   for(const [i,p] of a.entries()){
     assert.ok(p.x+p.size/2<w&&p.y+p.size/2<h);
     for(const q of a.slice(i+1))assert.ok(Math.hypot(p.x-q.x,p.y-q.y)>=(p.size+q.size)/2);
   }
 }
});
import {paintSkillChannel,paintSkillEffect,paintSkillStatus} from "../ro-survivors-frontend-2026-12-02/noah-skill-vfx.js";
function bow(){
 const {game,controller,hits,kit:previous}=setup([]);
 previous.detachDamage();
 controller.config=normalizeSkills();game.player.attack=()=>{};game.loadout.weapon={wtype:"활"};
 game.stats.atkRanged=100; // No free mastery on unallocated pages.
 controller.target.speedMult=2;
 const kit=new FieldKit(controller,kitFor({id:'archer'}));
 return {game,controller,hits,kit,m:controller.target};
}
for(const [n,d,count,mp,cd,r] of [[28,55,3,15,4,25],[29,40,4,25,8,30]])test('Archer area '+n,()=>{
 const {game,controller,hits,kit,m}=bow(),before=kit.mp;
 game.loadout.weapon=null;assert.equal(kit.cast(n),false);assert.equal(kit.mp,before);
 game.loadout.weapon={wtype:"활"};assert.ok(kit.cast(n));assert.equal(kit.mp,before-mp/2);
 assert.equal(kit.left(n),cd);assert.equal(kit.zones[0].r,r);
 assert.equal(m.speedMult,n===28?1.8:2);
 game.time+=3;kit.tick();assert.equal(m.speedMult,2);
 assert.deepEqual(hits.filter(h=>h.m===m).map(h=>h.d),Array(count).fill(d));
 assert.equal(kit.zones.length,0);
 game.stats.areaMult=4;assert.equal(kit.areaRadius(n),r*2);
});
test('Trap stops immediately on leaving, returns on reentry',()=>{
 const {kit,m,game,hits}=bow();kit.cast(28);m.x=110;game.time++;kit.tick();
 assert.equal(m.speedMult,2);assert.equal(hits.filter(h=>h.m===m).length,0);
 m.x=40;game.time++;kit.tick();assert.equal(m.speedMult,1.8);assert.equal(hits.filter(h=>h.m===m).length,1);
});
test('Ice and storm ground, basic attack and stronger shock',()=>{
 const {game,controller,kit,hits}=setup([4,6]),m=controller.target;m.speedMult=1;
 kit.cast(24);kit.cast(26);game.time+=2;kit.tick();
 assert.equal(m.speedMult,.9);const hit=()=>{game.damageEnemy(m,100,{});return hits.at(-1).d};
 assert.equal(hit(),105);kit.shocks.set(m,{value:.25,until:4});assert.equal(hit(),125);
 game.time+=1;m.x=99;kit.tick();assert.equal(hit(),100);assert.equal(m.speedMult,1);
 m.x=40;game.time++;kit.tick();assert.equal(hit(),105);game.time++;kit.tick();
 assert.equal(hit(),100);assert.equal(m.speedMult,1);assert.equal(kit.zones.length,0);
});
test('Blade, shield, ice, storm, trap and rain finite drawing commands',()=>{
 const {kit}=bow(),a={x:5,y:5},b={x:40,y:10};
 const ctx=new Proxy({},{get:()=> (...args)=>{for(const x of args)if(typeof x==='number')assert.ok(Number.isFinite(x));return {addColorStop(){}}}});
 for(const n of [24,26,28,29])kit.placeZone(n,b,100);
 for(let i=0;i<24;i++){
  const k=i/24;
  for(const n of [0,2])paintSkillEffect(ctx,{n,travel:n===2},{a,b,player:a,scale:28,phase:k});
  paintSkillStatus(ctx,11,a,28,k);
  paintSkillChannel(ctx,{center:a,radiusX:35,points:[a,b,{x:30,y:30}]},k);
  paintNoahStatuses(ctx,kit,m=>m,m=>m,28,1+k);
 }
});
test('All six jobs earn three SP from Job 1, independent of Base and reloads',()=>{
 for(const [j,job] of ['swordsman','archer','mage','thief','acolyte','fighter'].entries()){
  const ch={job,level:70,jobLevel:35};
  const old=allocate({},j,34,0,1);
  assert.equal(jobPoints(ch),105);
  assert.equal(jobPoints(JSON.parse(JSON.stringify(ch))),105);
  assert.deepEqual(ranksFor(old,j,105),ranksFor(old,j,34));
  ch.jobLevel=1;
  assert.equal(jobPoints(ch),3);
  let page={};
  for(let n=0;n<3;n++) page=allocate(page,j,3,0,1);
  assert.ok(page);
  assert.equal(allocate(page,j,3,1,1),null);
  assert.ok(allocate(page,j,3,0,-1));
  ch.standalonePromotion={baseJobLevel:35};
  assert.equal(jobPoints(ch),105);
  ch.jobLevel++;
  assert.equal(jobPoints(ch),108);
 }
 for(const jobLevel of [-1,0,1.5,NaN,Number.MAX_SAFE_INTEGER])assert.equal(jobPoints({jobLevel}),0);
});
