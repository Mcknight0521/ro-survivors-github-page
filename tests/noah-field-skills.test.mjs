import test from 'node:test';
import assert from 'node:assert/strict';
import {Meadow,nativeCatalog,normalizeSkills,startsFor} from '../ro-survivors-frontend-2026-12-02/noah-meadow-combat.js';
const jobs=['swordsman','archer','mage','thief','acolyte','taekwon'];
function host(id,saved){
 const catalog=nativeCatalog({id},{starts:[]},[],{});
 const config=normalizeSkills(null);
 const stats=()=>({maxHp:100,int:10,atk:22,matk:20,atkRanged:24,def:0,regen:0,speedMult:1,damageReduction:0,critChance:0,flee:0,castHaste:0,areaMult:1});
 const g={time:0,state:'playing',stats:stats(),hp:70,weapons:[],basicAttack:"basic",hitElem:new Map(),enemies:[{x:42,y:0,def:{radius:10},hp:500}],player:{x:0,y:0,attack(){g.attacks++},cast(){g.spells++}},attacks:0,spells:0,hiddenUntil:0,pickShieldUntil:0,walk:{lineClear:()=>true,resolve:(x,y,a,b)=>[a,b]},inView:()=>true,
 loadout:{weapon:id==="archer"?{itemId:1701,wtype:"활"}:null,noahMeadowCatalog:catalog,noahMeadowConfig:config,noahMeadowStarts:startsFor(config,catalog)},hits:[],damageEnemy(m,v,s){assert.ok(Number.isFinite(v)&&v>0);this.hits.push(s);m.hp-=v;if(m.hp<=0)m.dead=true},healPlayer(v){this.hp=Math.min(this.hp+v,this.stats.maxHp)},recomputeStats(){this.stats=stats()},hurtPlayer(v){this.hp-=c.kit.splitWardDamage(v)}};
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
 let a=host('priest');a.act(1);a.tick(1.2);assert(Math.abs(a.g.hp-(70+15*1.2*1.01))<1e-6);
 a=host('mage');a.act(3);const start=a.k.mp;a.g.hurtPlayer(10);assert.equal(a.g.hp,68);assert.equal(a.k.mp,start-8);
 a=host('archer');a.act(1);for(let i=0;i<5;i++)a.tick(2);assert.equal(a.g.hits.length,5);
 a.g.enemies[0].hp=1;a.act(0);assert.equal(a.g.enemies[0].dead,true);assert.equal(a.g.hits.length,6);
});

test("opt-in auto uses only current shortcuts and current page",()=>{
 const {g,c,k,tick}=host("swordsman");c.auto=true;tick(.1);
 assert.equal(g.hits.length,0);assert.equal(k.spin,false);
 const id=k.skills[0].id,p=c.config.pages[0];
 p.autoSkills=[id];p.bars=[{slots:[k.skills[1].id]}];tick(.1);assert.equal(g.hits.length,0);
 p.bars[0].slots.push(id);c.config=normalizeSkills(JSON.parse(JSON.stringify(c.config)));tick(.1);
 assert.deepEqual(g.hits.map(hit=>hit.src),[id]);c.config.active=1;assert.equal(c.enabled(id),false);
});
test("disabling automated spin stops further channel ticks",()=>{
 const {c,k,tick}=host("swordsman");c.auto=true;
 c.config.pages[0].autoSkills=[k.skills[1].id];tick(.1);assert.ok(k.spin);
 c.config.pages[0].autoSkills=[];tick(.1);assert.equal(k.spin,false);
});
test('independent cast visuals use target and fixed ground without changing timing',()=>{
 const {g,k,act,tick}=host('mage');act(2);act(0);
 assert.equal(k.casts.length,2);const [area,bolt]=k.casts;
 assert.equal(area.end-area.start,2/1.01);assert.equal(bolt.end-bolt.start,1/1.01);
 g.enemies[0].x=54;g.player.x=12;assert.equal(area.ground.x,42);assert.equal(bolt.target.x,54);
 tick(1.01);assert.equal(k.casts.length,1);tick(1);assert.equal(k.casts.length,0);
});
test("moving spell group, native bars and outside targets",()=>{
 const {g,c,k,act,tick}=host("mage");g.casts=[];g.addFx=()=>{};c.castBar=()=>({});
 act(2);act(0);assert.equal(g.casts.length,2);tick(.3);assert.ok(g.casts[0].progress>0);
 const first=g.enemies[0];first.x=180;
 for(const x of [162,240,45])g.enemies.push({...first,x});
 tick(.8);assert.equal(g.casts.length,1);tick(1);assert.equal(g.casts.length,0);
 assert.deepEqual(g.enemies.map(e=>e.hp<500),[true,true,true,false]);assert.equal(g.hits.length,4);
});
test("archer includes edge overlap, excludes rear and blocked, no single-target cap",()=>{
 const {g,act}=host("archer");for(const [x,y] of [[120,16],[100,65],[100,91],[-55,0],[66,0]])g.enemies.push({...g.enemies[0],x,y});
 g.walk.lineClear=(a,b,x)=>x!==66;act(2);
 assert.deepEqual(g.enemies.map(e=>e.hp<500),[true,true,true,false,false,false]);
});
test("spin render independent from attack timer",()=>{
 const {g,k,act,tick}=host("swordsman");act(1);tick(.1);tick(.7);assert.equal(g.hits.length,1);assert.equal(k.spin,true);tick(.31);assert.equal(g.hits.length,2);act(1);tick(1.1);assert.equal(g.hits.length,2)
});
import {runeStyle} from '../ro-survivors-frontend-2026-12-02/noah-meadow-combat.js';
test('rune uses element and recovery falls back to mint',()=>{
 assert.deepEqual(['fire','water','wind','holy','neutral'].map(e=>runeStyle(e,8).dye),['amber','frost','mint','sun','violet']);
 assert.equal(runeStyle('neutral',17).dye,'mint');
});
test('impact audio requires damage, grouped for area, visual sweeps silent',()=>{
 const {g,k,c,act,tick}=host('swordsman'),sounds=[];c.hitAudio=s=>sounds.push(s);
 g.enemies.push({...g.enemies[0]});act(1);tick(.1);tick(.2);assert.deepEqual(sounds,['hit_sword']);
 tick(1);assert.equal(sounds.length,2);
 g.damageEnemy=()=>{};tick(1);assert.equal(sounds.length,2);
});
test('archer fan visual is one volley and not five damage events per monster',()=>{
 const {g,k,c,act}=host('archer'),sounds=[];c.hitAudio=s=>sounds.push(s);
 g.enemies.push({...g.enemies[0]});act(2);assert.equal(g.hits.length,2);
 assert.equal(k.effects.filter(e=>e.fan).length,1);assert.deepEqual(sounds,['hit_arrow']);
});

test('ward conserves damage, runs out and expires',()=>{
 const {g,k,act}=host('mage');assert.equal(k.splitWardDamage(10),10);
 act(3);assert.equal(k.mp,k.max-24);k.mp=3;
 g.hurtPlayer(10);assert.equal(g.hp,63);assert.equal(k.mp,0);
 g.hurtPlayer(5);assert.equal(g.hp,58);k.mp=100;
 assert.equal(k.splitWardDamage(100),20);assert.equal(k.mp,20);
 g.time=k.ward;assert.equal(k.splitWardDamage(10),10);assert.equal(k.mp,20);
});
for(const [i,job] of jobs.entries())test('panel attack '+job,()=>{
 const {g,k}=host(job);g.weapons.push({id:'basic',hitDamage:()=>9999});
 Object.assign(g.stats,{atk:40,atkRanged:60,matk:80});
 const expected=[40,60,80,40,80,40][i];
 assert.equal(k.panelAttack(),expected);
 for(let n=i*4;n<i*4+4;n++)assert.equal(k.strikePower(n),expected);
});
for(const weapon of [null,{wtype:"검"},{wtype:"총"},{itemId:1701}])test("archer requires equipped bow "+JSON.stringify(weapon),()=>{
 const {g,c,k,act,tick}=host("archer");g.loadout.weapon=weapon;
 const mp=k.mp,p=c.config.pages[0];p.autoSkills=k.skills.map(s=>s.id);p.bars=[{slots:p.autoSkills.slice()}];
 for(let i=0;i<4;i++){assert.equal(act(i),false);assert.equal(k.left(4+i),0)}
 assert.equal(k.message,"請先裝備弓");c.auto=true;tick(.1);
 assert.equal(g.hits.length,0);assert.equal(k.mp,mp);assert.equal(g.attacks,0);
 g.loadout.weapon={itemId:1701,wtype:"활"};tick(.1);assert.ok(g.hits.length>0);assert.ok(k.mp<mp);
});

test("one red one blue, independent kill charge",()=>{
 const {g,k}=host("mage");k.mp=0;
 assert.equal(k.drink("hp"),true);assert.equal(g.hp,100);assert.equal(k.drink("hp"),false);
 assert.equal(k.drink("mp"),true);assert.equal(k.mp,k.max*.3);
 assert.deepEqual(k.flasks,{hp:20,mp:20});k.drink("mp");k.drink("mp");assert.equal(k.drink("mp"),false);
 const m={def:{}};k.chargeKill(m);k.chargeKill(m);k.chargeKill({elite:true,def:{}});k.chargeKill({trap:true});assert.deepEqual(k.flasks,{hp:24,mp:4});
 k.chargeKill({def:{boss:true}});assert.deepEqual(k.flasks,{hp:30,mp:14});
 const next=host("mage").k;next.loadFlasks(k.flasks);assert.deepEqual(next.flasks,k.flasks)
});
test("manual never dodges; auto avoids overlap and walls",()=>{
 const {c,g,tick}=host("mage");const moves=[];g.moveTo=(x,y)=>{moves.push([x,y]);g.movePath=[{x,y}]};
 g.walk.lineClear=(a,b,x,y)=>y>0;
 c.trackWarning((x,y)=>Math.hypot(x,y)<40,()=>true);c.trackWarning((x,y)=>x>0,()=>true);tick(.1);assert.equal(moves.length,0);
 c.auto=true;tick(.1);assert.ok(moves[0][0]<=0&&moves[0][1]>0&&Math.hypot(...moves[0])>40);
 g.noahManual=true;tick(.1);assert.equal(c.auto,false);
});