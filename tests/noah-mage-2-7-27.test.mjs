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
  const game={time:1,state:"playing",hp:100,stats:{maxHp:100,matk,castHaste:0,speedMult:1,damageReduction:0},weapons:[],hitElem:new Map(),
    player:{x:0,y:0,cast(){}},walk:{lineClear:(x,y,a)=>a!==30},inView:()=>true,
    loadout:{noahSP:indices.length},damageEnemy(m,d,info){hits.push({m,d,...info});m.hp-=d}};
  const controller={game,target:enemies[0],size:10,candidates:()=>[...enemies,enemies[1]],config:saved};
  return {game,hits,controller,kit:new FieldKit(controller,skills)};
}
test('First rank, old save and job separation',()=>{
 assert.deepEqual(skills.map(s=>s.n),[8,9,10,11,24,25,26,27]);
 assert.equal(jobPoints({job:"mage",jobLevel:1}),1);
 for(let i=0;i<12;i++){
  const page=allocate({},2,1,i,1);
  assert.equal(ranksFor(page,2,1)[i],1);
  assert.equal(allocate(page,2,1,(i+1)%12,1),null);
  assert.deepEqual(ranksFor(allocate(page,2,1,i,-1),2,1),Array(12).fill(0));
 }
 const old={levels:Object.fromEntries(Array.from({length:8},(_,i)=>['noah_rank_'+(16+i),i===5?3:1]))};
 assert.deepEqual(ranksFor(old,2,3),[0,0,0,0,0,2,0,0,0,0,0,0]);
 for(const j of [0,1,3,4,5]){
   assert.deepEqual(ranksFor({},j,0),Array(8).fill(1));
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
 assert.equal(kit.mp,mp-[20,12,32,24,32,20,32,20][i]);
 assert.equal(kit.cast(n),false);
 const saved=kit.save();
 const other=setup([i]).kit;other.restore(saved);
 assert.equal(other.left(n),kit.left(n));assert.equal(other.mp,kit.mp);
 game.time+=2.1;kit.tick();
 if(n===27){assert.equal(hits.length,0);assert.equal(game.player.x,20);return}
 if(n===11){assert.equal(hits.length,0);assert.equal(kit.splitWardDamage(10),2);return}
 const area=[10,24,26].includes(n);
 assert.equal(hits.length,area?2:1);
 for(const h of hits){
   assert.equal(h.noahElement,["fire","ice","fire",null,"ice","lightning","lightning"][i]);
   assert.equal(h.src,s.id);assert.equal(h.part,s.name);
   assert.equal(h.d,[150,75,160,0,160,150,160][i]);
 }
 if(area)assert.equal(skillAreaRadius(n,10,1,4),50);
});
test("Independent casts, resource and distance checks",()=>{
 const {kit,game,hits,controller}=setup([4,5,6],200);
 controller.target.x=150;assert.equal(kit.cast(24),false);
 controller.target.x=40;kit.mp=0;assert.equal(kit.cast(24),false);kit.mp=300;
 for(const n of [24,25,26])assert.ok(kit.cast(n));
 game.time+=1.1;kit.tick();assert.equal(hits.length,1);assert.equal(hits[0].d,300);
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
 game.time+=1.1;kit.tick();assert.equal(hits.length,1);
});
