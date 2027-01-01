import test from 'node:test';
import assert from 'node:assert/strict';
import {kitFor,allocate,ranksFor,normalizeSkills,noahOnlyConfig,FieldKit,panelStats,description} from '../ro-survivors-frontend-2026-12-02/noah-meadow-combat.js';
const jobs=['swordsman','archer','mage'];
const caps=[[10,10,5,20,20],[20,10,15,10,10],[20,10,10,15,10]];
const stats=()=>({maxHp:1000,atk:100,atkRanged:100,regen:0,matk:100,def:100,flee:0,critChance:0,speedMult:1,int:0});
const slot=(j,i)=>i<4?i:4+kitFor({id:jobs[j]}).length;
function train(j,page,i,num){
 for(let k=0;k<num;k++){page=allocate(page,j,65,i,1);assert.ok(page)}
 return page;
}
function build(j,page){
 const job=jobs[j],config=normalizeSkills(),skills=kitFor({id:job});
 config.pages[0]=page;
 const saved=noahOnlyConfig(JSON.parse(JSON.stringify(config)),skills);
 const panel=panelStats(stats(),{job,jobLevel:35,noahMeadowSkills:saved});
 const mob={x:10,y:0,hp:10000,maxHp:10000,def:{radius:0}};
 const game={stats:stats(),time:1,state:'playing',player:{x:0,y:0,attack(){},cast(){}},hp:1000,
   loadout:{noahSP:105,weapon:{wtype:'활'}},weapons:[],walk:{lineClear:()=>true},inView:()=>true,
   hurtPlayer(d){this.hp-=d},damageEnemy(m,d){m.hp-=d},noahRandom:()=>.15};
 const c={queue:new Set(),game,config:saved,size:10,target:mob,candidates:()=>[mob]};
 return {game,panel,mob,kit:new FieldKit(c,skills)};
}
for(const [j,job] of jobs.entries()){
 for(const [i,cap] of caps[j].entries())test(job+' passive '+i+' full allocation, refund and persistence',()=>{
   const k=slot(j,i),page=train(j,{},k,cap);
   assert.equal(allocate(page,j,65,k,1),null);
   assert.equal(build(j,page).kit.ranks[k],cap);
   assert.equal(ranksFor(allocate(page,j,65,k,-1),j,65)[k],cap-1);
   assert.ok(description(j,k,cap).length);
 });
 test(job+' five passives spend 65 SP, panel matches combat',()=>{
   const page=caps[j].reduce((p,n,i)=>train(j,p,slot(j,i),n),{});
   assert.equal(allocate(page,j,65,4,1),null);
   const {game,panel,kit,mob}=build(j,page);
   for(const s of [panel,game.stats]){
    if(j===0)assert.deepEqual([s.maxHp,s.def,s.regen,s.atk,s.stunAvoid],[1208,210,10,140,.2]);
    if(j===1)assert.deepEqual([s.atkRanged,s.extraAccuracy,s.critChance,s.flee,s.speedMult],[140,.15,.05,.1,1]);
    if(j===2)assert.deepEqual([s.matk,s.noahCastReduction,s.noahElementChance],[140,.15,.1]);
   }
   if(j===0){
    assert.equal(game.hp,1208);game.hurtPlayer(100,mob,false,true);assert.equal(game.hp,1108);
    let applied=0;kit.tryStun(()=>applied++);game.noahRandom=()=>.2;kit.tryStun(()=>applied++);assert.equal(applied,1);
   }
   if(j===1){
    mob.def.evasion=.2;kit.hit(4,mob,60);assert.equal(mob.hp,9916);
    game.stats.accuracyReduction=.2;kit.hit(4,mob,60);assert.equal(mob.hp,9916);
   }
   if(j===2){
    assert.equal(kit.max,630);assert.ok(Math.abs(kit.mpPerSec-15.45)<1e-9);
    kit.rollIgnite(mob,8,100,1);assert.equal(kit.burns.size,1);
   }
 });
}
test('2.7.41 page removes only free passive ranks and retires old archer bonuses',()=>{
 const p={paidRanks:true,levels:{noah_rank_0:10,noah_rank_4:8,noah_rank_10:5,noah_rank_11:8}};
 const a=ranksFor(p,0,105);assert.equal(a[0],9);assert.equal(a[4],8);
 assert.deepEqual(ranksFor(p,1,105).slice(2,4),[0,0]);
 const saved=allocate(p,0,105,0,1);assert.equal(build(0,saved).kit.ranks[0],10);
});
test('Shield Bash requires a real shield, uses shield DEF once, checks fan and obstacles',()=>{
 const {game,kit,mob}=build(0,train(0,{},8,20));
 const before=kit.mp;
 assert.equal(kit.cast(30),false);assert.equal(kit.mp,before);assert.equal(kit.left(30),0);
 Object.assign(game.loadout,{shield:true,shieldDef:50});
 let at=(degrees,r=25)=>({...mob,x:r*Math.cos(degrees*Math.PI/180),y:r*Math.sin(degrees*Math.PI/180)});
 const a=at(72,24),b=at(-73),c=at(0,26),d=at(180),wall=at(0,17);
 kit.c.candidates=()=>[mob,a,a,b,c,d,wall];game.walk.lineClear=(x,y,t)=>t!==17;
 assert.equal(kit.cast(30),true);
 assert.equal(kit.mp,before-32.5);assert.equal(kit.left(30),2);
 assert.deepEqual([mob,a,b,c,d,wall].map(m=>10000-m.hp),[309.75,309.75,0,0,0,0]);
 game.stats.areaMult=4;assert.equal(kit.areaRadius(30),50);
});
for(const lv of [1,20])test('Calm '+lv+' heals five times across skipped frames',()=>{
 const {game,kit}=build(0,train(0,{},9,lv));const ticks=[];
 game.healPlayer=n=>ticks.push(n);const before=kit.mp;
 assert.ok(kit.cast(31));assert.equal(kit.left(31),20);assert.equal(before-kit.mp,lv===1?7.5:40);
 game.time=1.99;kit.tick();assert.equal(ticks.length,0);
 game.time=6;kit.tick();game.time=9;kit.tick();
 assert.deepEqual(ticks,Array(5).fill(lv===1?10:48));
});
for(const [i,cost] of [15,28,42,55,68].entries())test('Swift Step '+(i+1)+' uses flat speed and expires',()=>{
 const {game,kit}=build(1,train(1,{},10,i+1));game.classDef={speed:150};
 const before=kit.mp;game.loadout.weapon=null;assert.equal(kit.cast(32),false);
 game.loadout.weapon={wtype:'활'};assert.ok(kit.cast(32));
 assert.equal(before-kit.mp,cost/2);assert.equal(kit.left(32),30);
 kit.sync();assert.equal(game.stats.flee,.02*(i+1));
 assert.equal(game.stats.speedMult,1+4*(i+1)/150);
 game.time=21;kit.tick();assert.equal(game.stats.flee,0);assert.equal(game.stats.speedMult,1);
});
for(const [j,n,amt,cost,cd] of [[0,0,300,65,2],[0,1,165,23,0],[0,3,100,80,20],[1,4,310,65,2],[1,5,175,65,5],[1,6,252,80,3]]){
 test('Max rank active '+n+' damage/cost/cooldown',()=>{
 const {kit,game,mob}=build(j,train(j,{},4+n%4,19));
 const before=kit.mp;assert.ok(kit.cast(n));assert.equal(before-kit.mp,cost/2);assert.equal(kit.left(n),cd);
 if(n===1){game.time+=.1;kit.tick()}
 if(n===3){assert.equal(game.stats.def,100+amt);game.time+=5;kit.tick();assert.equal(game.stats.def,100)}
 else assert.ok(Math.abs(10000-mob.hp-amt)<1e-6);
 if(n===5)assert.ok(kit.dots.has(mob));
 });
}
test('Refresh keeps remaining Calm ticks and Swift duration without stacking',()=>{
 for(const [j,i,n] of [[0,9,31],[1,10,32]]){
 const page=train(j,{},i,1),a=build(j,page),b=build(j,page);let heals=0;
 a.game.healPlayer=()=>heals++;a.game.classDef={speed:100};
 assert.ok(a.kit.cast(n));a.game.time+=2.25;a.kit.tick();
 b.game.healPlayer=()=>heals++;b.game.classDef={speed:100};
 b.kit.restore(a.kit.save());b.kit.restore(a.kit.save());
 if(j===1)assert.equal(b.game.stats.flee,.02);
 b.game.time+=18;b.kit.tick();
 if(j===1)assert.equal(b.game.stats.flee,0);else assert.equal(heals,5);
 }
});
