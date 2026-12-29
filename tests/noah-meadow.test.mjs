import test from "node:test";
import assert from "node:assert/strict";
import {geometry} from "../ro-survivors-frontend-2026-12-02/noah-route.js";
import {Meadow,HOMES,MONSTER,normalizeSkills,nativeCatalog,startsFor,bindSkill,legalBinding,createBar,setBar,positionBar,actualLevel} from "../ro-survivors-frontend-2026-12-02/noah-meadow-combat.js";
const defs=Object.fromEntries(Array.from({length:9},(_,i)=>["s"+i,{name:"Skill "+i,create:()=>{},maxLevel:10}]));
defs.s8.needsShield=true;
const ids=Array.from({length:9},(_,i)=>({id:"s"+i}));
const catalog=nativeCatalog({id:"mage",start:"s0"},{starts:[],shield:false},ids,defs,ids.map(s=>s.id));
test("map resident homes are unique and walkable; original monster id",()=>{
 const {walk}=geometry("field");assert.equal(MONSTER,"poring");
 assert.equal(new Set(HOMES.map(String)).size,HOMES.length);
 for(const [x,y] of HOMES)assert.equal(walk.mask[y*walk.w+x],1);
});
test("both free pages independent, no six-skill ceiling, unknown skill and conflict rejected",()=>{
 let c=normalizeSkills(null),p=c.pages[0];
 assert.equal(c.pages.length,2);assert.notEqual(p,c.pages[1]);
 for(let i=0;i<8;i++)p=bindSkill(p,"Digit"+(i+1),"s"+i,catalog);
 assert.equal(Object.keys(p.bindings).length,8);
 assert.equal(legalBinding(p,"Digit7",catalog),"s6");
 assert.equal(bindSkill(p,"Digit7","s0",catalog),null);
 assert.equal(bindSkill(p,"KeyW","s0",catalog),null);
 assert.equal(bindSkill(p,"Digit9","not_learned",catalog),null);
 p=bindSkill(p,"Digit9","s8",catalog);
 assert.equal(legalBinding(p,"Digit9",catalog),null);
 c.pages[0]=p;assert.deepEqual(c.pages[1].bindings,{});
 assert.equal(startsFor(c,catalog).length,8);
 assert.equal(startsFor(c,catalog,[{skill:"s0",level:3}])[0].level,3);
 assert.equal(actualLevel(p,catalog[0]),1);
 assert.equal(actualLevel({...p,levels:{s0:3}},catalog[0]),3);
 assert.equal(actualLevel({...p,levels:{s0:100}},catalog[0]),1);
 assert.deepEqual(normalizeSkills(JSON.parse(JSON.stringify(c))),c);
});
test("each bar has six slots, independent geometry/rotation, hidden doesn't revoke key, viewport reclamp",()=>{
 let p=normalizeSkills(null).pages[0];p=bindSkill(p,"Digit7","s6",catalog);
 p=createBar(createBar(p));const b0=p.bars[0],b1=p.bars[1];
 p=setBar(p,b0.id,{x:1,y:1,vertical:true,hidden:true,slots:["s6"]});
 assert.equal(p.bars[0].slots.length,6);assert.deepEqual(p.bars[1],b1);
 assert.equal(legalBinding(p,"Digit7",catalog),"s6");
 const el={style:{},offsetWidth:100,offsetHeight:200};positionBar(el,p.bars[0],300,300);
 assert.equal(el.style.left,"200px");assert.equal(el.style.top,"100px");
 positionBar(el,p.bars[0],80,100);assert.equal(el.style.left,"0px");assert.equal(el.style.top,"0px");
});
const game=()=>({player:{x:0,y:0},enemies:[],loadout:{noahMeadowStarts:ids.slice(0,8).map(x=>({skill:x.id,level:1})),noahMeadowConfig:normalizeSkills(null)},basicAttack:"basic",slots:ids.map(x=>x.id),mobHp:2,walk:{lineClear:()=>true},weapons:[],inView:()=>true,moveTo(x,y){this.movePath=[{x,y}]},spawnEnemy(id,mult,elite,home){assert.equal(id,MONSTER);assert.equal(mult,2);assert.equal(elite,false);const e={def:{id},...home,hp:30,maxHp:30};this.enemies.push(e);return e;}});
test("map native population, dead slots not rerolled, partial HP restored, aggro/leash",()=>{
 const g=game(),c=new Meadow(g,32);c.populate();assert.equal(g.enemies.length,HOMES.length);
 const e=g.enemies[0],home={x:e.x,y:e.y};assert.equal(c.chaseTarget(e),c.slots[0].home);
 Object.assign(g.player,{x:e.x+50,y:e.y});assert.equal(c.chaseTarget(e),g.player);
 Object.assign(g.player,{x:e.x+900,y:e.y});assert.equal(c.chaseTarget(e),c.slots[0].home);
 e.dead=true;g.enemies[1].hp=13;const saved={meadowSlots:c.snapshot()};const resumed=game(),d=new Meadow(resumed,32,saved);d.populate();
 assert.equal(resumed.enemies.length,HOMES.length-1);assert.equal(d.slots[0].done,true);assert.equal(d.slots[1].enemy.hp,13);
});
test("manual request and auto use same legal IDs, target ordering, stopping clears movement",()=>{
 const g=game(),c=new Meadow(g,32);c.populate();const [a,b]=g.enemies;c.select(b);
 assert.deepEqual(c.aim([a,b],1),[b]);assert.deepEqual(c.aim([a],1),[]);
 assert.equal(c.allow({id:"s6"}),false);c.request("s6");assert.equal(c.allow({id:"s6"}),true);assert.equal(c.allow({id:"s6"}),false);
 c.request("unlearned");assert.ok(!c.queue.has("unlearned"));
 c.auto=true;assert.equal(c.allow({id:"s7"}),true);c.stop();assert.equal(c.auto,false);assert.equal(g.movePath,null);assert.equal(c.target,null);
});
test("mock host step: no unsolicited activation, legal seventh activation, independent cast and echo continue",()=>{
 const g=game(),c=new Meadow(g,32);c.populate();c.select(g.enemies[0]);
 const fake=id=>({id,timer:0,casting:null,casts:0,echo:null,update(dt,g){this.step(dt,g)},step(dt){if(this.casting){this.casting.left-=dt;if(this.casting.left<=0){this.casting=null;this.casts++;this.timer=1;}return;}this.casting={left:1};},fireEcho(){this.echo=null;this.echoes=(this.echoes??0)+1;}});
 const w=fake("s6"),v=fake("s7");g.weapons=[w,v];c.tickWeapon(w,.1);assert.equal(w.casting,null);c.request("s6");c.tickWeapon(w,.1);assert.ok(w.casting);
 c.request("s7");c.tickWeapon(v,.1);assert.ok(v.casting);c.stop();c.tickWeapon(w,1);c.tickWeapon(v,1);assert.equal(w.casts,1);assert.equal(v.casts,1);
 w.timer=0;w.echo={left:.1};c.tickWeapon(w,.2);assert.equal(w.echoes,1);assert.equal(w.casting,null);
});
