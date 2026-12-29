import test from 'node:test';
import assert from 'node:assert/strict';
import {Meadow,nativeCatalog,normalizeSkills,startsFor} from '../ro-survivors-frontend-2026-12-02/noah-meadow-combat.js';
const jobs=['swordsman','archer','mage','thief','acolyte','taekwon'];
function host(id,saved){
 const catalog=nativeCatalog({id},{starts:[]},[],{});
 const config=normalizeSkills(null);
 const stats=()=>({maxHp:100,atk:22,matk:20,atkRanged:24,def:0,regen:0,speedMult:1,damageReduction:0,critChance:0,flee:0,castHaste:0,areaMult:1});
 const g={time:0,state:'playing',stats:stats(),hp:70,weapons:[],basicAttack:"basic",hitElem:new Map(),enemies:[{x:42,y:0,def:{radius:10},hp:500}],player:{x:0,y:0,attack(){g.attacks++},cast(){g.spells++}},attacks:0,spells:0,hiddenUntil:0,pickShieldUntil:0,walk:{lineClear:()=>true,resolve:(x,y,a,b)=>[a,b]},inView:()=>true,
 loadout:{noahMeadowCatalog:catalog,noahMeadowConfig:config,noahMeadowStarts:startsFor(config,catalog)},hits:[],damageEnemy(m,v,s){assert.ok(Number.isFinite(v)&&v>0);this.hits.push(s);m.hp-=v;if(m.hp<=0)m.dead=true},healPlayer(v){this.hp=Math.min(this.hp+v,this.stats.maxHp)},recomputeStats(){this.stats=stats()},hurtPlayer(v){this.hp-=v}};
 const c=new Meadow(g,32,saved);c.restoreTimers(saved?.timers);c.select(g.enemies[0]);
 return {g,c,k:c.kit,act:i=>c.request(c.kit.skills[i].id),tick:dt=>{g.time+=dt;c.prepare()}};
}
for(const job of jobs)test('live field actions '+job,()=>{
 for(let i=0;i<4;i++){
  const {c,g,k,act,tick}=host(job);
  assert.equal(g.loadout.noahMeadowStarts.length,0);
  if(job==='swordsman'&&i===2)g.enemies[0].x=100;
  assert.equal(act(i),true);tick(2.1);
  assert.equal(g.attacks+g.spells>0,true);
  assert.ok(k.mp<k.max||job==='swordsman'&&i===1);
  assert.ok(g.hits.length>0||['防禦姿態','魔力衣','潛行','治療術','晨光','祝禱','疾拳'].includes(k.skills[i].name));
  const before=g.stats.maxHp;g.recomputeStats();assert.equal(g.stats.maxHp,before);
  c.request('noah_lv1_999');assert.equal(c.queue.size,0);
 }
});
test('ninja opener and multi-hit stay on the live target',()=>{
 const {g,k,act}=host('ninja');assert.equal(k.j,3);act(0);act(1);assert.equal(g.hiddenUntil,0);assert.ok(Math.abs(g.enemies[0].hp-456.8)<.01);act(2);assert.equal(g.hits.length,3);
 const f=host('monk');f.act(0);assert.equal(f.g.hits.length,3);
});
test('channel blocks new attacks until stopped and timers survive resume',()=>{
 const {g,c,k,act,tick}=host('swordsman');act(1);tick(.1);assert.equal(act(0),false);c.auto=true;assert.equal(c.allow({id:'basic'}),false);c.auto=false;act(1);act(0);assert.equal(g.stats.speedMult,1);
 const resume=host('swordsman',{timers:c.timers()});assert.equal(resume.k.mp,k.mp);assert.equal(resume.act(0),false);resume.tick(2.1);assert.equal(resume.act(0),true);
});
test('overlapping casts retain individual completion and ground point',()=>{
 const {g,k,act,tick}=host('mage');act(2);act(0);assert.equal(k.casts.length,2);tick(1);assert.equal(g.hits.length,1);g.enemies[0].x=400;tick(1);assert.equal(g.hits.length,1);assert.equal(k.casts.length,0);
});
test('heal, ward, dot and death use host methods',()=>{
 let a=host('priest');a.act(1);a.tick(1.2);assert(a.g.hp>70);
 a=host('mage');a.act(3);a.g.hurtPlayer(10);assert.equal(a.g.hp,70);
 a=host('archer');a.act(1);for(let i=0;i<5;i++)a.tick(2);assert.equal(a.g.hits.length,5);
 a.g.enemies[0].hp=1;a.act(0);assert.equal(a.g.enemies[0].dead,true);assert.equal(a.g.hits.length,6);
});
