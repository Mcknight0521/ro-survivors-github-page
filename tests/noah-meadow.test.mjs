import test from "node:test";
import assert from "node:assert/strict";
import {geometry} from "../ro-survivors-frontend-2026-12-02/noah-route.js";
import {Meadow,HOMES,MONSTER,normalizeSkills,nativeCatalog,startsFor,bindSkill,legalBinding,createBar,setBar,positionBar,actualLevel,initialBarPosition,layoutBars} from "../ro-survivors-frontend-2026-12-02/noah-meadow-combat.js";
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
 for(const key of ["KeyW","KeyA","KeyS","KeyD","KeyQ","KeyE"])assert.equal(bindSkill(p,key,"s0",catalog).bindings[key],"s0");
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
test("new bars avoid one another and combat controls without resizing; dragged bar preserved",()=>{
 const box=(w,h)=>({style:{},offsetWidth:w,offsetHeight:h});
 const rect=el=>({left:parseFloat(el.style.left),top:parseFloat(el.style.top),right:parseFloat(el.style.left)+el.offsetWidth,bottom:parseFloat(el.style.top)+el.offsetHeight});
 const overlaps=(a,b)=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;
 let page=createBar(createBar(normalizeSkills(null).pages[0]));
 for(const [width,height] of [[1280,800],[900,700],[390,700]]){
   const control={left:(width-320)/2,right:(width+320)/2,top:height-190,bottom:height-92};
   const a=box(330,96),b=box(330,96);
   layoutBars([{el:a,bar:page.bars[0]},{el:b,bar:page.bars[1]}],[control],width,height);
   assert.ok(!overlaps(rect(a),rect(b)));assert.ok(!overlaps(rect(a),control));assert.ok(!overlaps(rect(b),control));
   for(const r of [rect(a),rect(b)])assert.ok(r.left>=0&&r.top>=0&&r.right<=width&&r.bottom<=height);
 }
 page=setBar(page,page.bars[0].id,{x:.35,y:.2,autoPosition:false});
 const a=box(330,96),b=box(100,278),control={left:440,right:840,top:600,bottom:690};
 layoutBars([{el:a,bar:page.bars[0]},{el:b,bar:{...page.bars[1],vertical:true}}],[control],1280,800);
 assert.equal(parseFloat(a.style.left),.35*(1280-330));assert.equal(parseFloat(a.style.top),.2*(800-96));assert.ok(!overlaps(rect(a),rect(b)));
 assert.equal(normalizeSkills({v:2,pages:[page]}).pages[0].bars[0].autoPosition,false);
 assert.equal(initialBarPosition(50,50,330,96,[control]).x,0);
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
 c.auto=true;assert.equal(c.allow({id:"s7"}),false);
 const page=c.config.pages[0];page.autoSkills=["s7"];assert.equal(c.allow({id:"s7"}),false);
 page.bindings.Digit7="s7";assert.equal(c.allow({id:"s7"}),true);
 c.request("s6");assert.equal(c.allow({id:"s6"}),true);assert.equal(c.allow({id:"s6"}),false);
 assert.equal(c.allow({id:"basic"}),true);c.stop();assert.equal(c.auto,false);assert.equal(g.movePath,null);assert.equal(c.target,null);
});
test("mock host step: no unsolicited activation, legal seventh activation, independent cast and echo continue",()=>{
 const g=game(),c=new Meadow(g,32);c.populate();c.select(g.enemies[0]);
 const fake=id=>({id,timer:0,casting:null,casts:0,echo:null,update(dt,g){this.step(dt,g)},step(dt){if(this.casting){this.casting.left-=dt;if(this.casting.left<=0){this.casting=null;this.casts++;this.timer=1;}return;}this.casting={left:1};},fireEcho(){this.echo=null;this.echoes=(this.echoes??0)+1;}});
 const w=fake("s6"),v=fake("s7");g.weapons=[w,v];c.tickWeapon(w,.1);assert.equal(w.casting,null);c.request("s6");c.tickWeapon(w,.1);assert.ok(w.casting);
 c.request("s7");c.tickWeapon(v,.1);assert.ok(v.casting);c.stop();c.tickWeapon(w,1);c.tickWeapon(v,1);assert.equal(w.casts,1);assert.equal(v.casts,1);
 w.timer=0;w.echo={left:.1};c.tickWeapon(w,.2);assert.equal(w.echoes,1);assert.equal(w.casting,null);
});

for(const id of ["atk_bow","atk_gun","atk_rod","atk_shuriken","atk_instrument","atk_infused","atk_whip"])test("ranged lock, distance, obstacle, auto approach and shot life: "+id,()=>{
 const g=game();g.basicAttack=id;
 const c=new Meadow(g,32),target={x:193,y:0,hp:40},other={x:80,y:0,hp:40};
 const shots=[];g.addProjectile=s=>shots.push(s);g.enemies=[other,target];g.nearestEnemies=()=>[other,target,{x:250,y:0}];g.priorityEnemies=g.nearestEnemies;
 const w={id,timer:0,cfg:{range:600},update(dt,g){this.step(dt,g)},step(dt,g){this.fire(g)},fire(g){
   assert.deepEqual(g.nearestEnemies(3,600),[target,other]);
   g.addProjectile({x:0,y:-35,vx:500,vy:0,life:1.6,hitOpts:{volley:1}});
   g.addProjectile({x:0,y:-35,vx:500,vy:0,life:1.6,hitOpts:{}});
 }};
 g.weapons=[w];c.select(target);c.request(id);c.tickWeapon(w,.05);assert.equal(shots.length,0);
 c.auto=true;c.prepare();assert.ok(g.movePath);
 target.x=192;g.walk.lineClear=()=>false;c.tickWeapon(w,.05);assert.equal(shots.length,0);
 g.walk.lineClear=()=>true;c.prepare();assert.equal(g.movePath,null);c.tickWeapon(w,.05);assert.equal(shots.length,2);
 assert.equal(shots[0].life,197/500);assert.equal(shots[1].life,1.6);
 g.inView=()=>false;c.tickWeapon(w,.05);assert.equal(shots.length,2);
});
test("melee keeps native range and automatic chasing respects manual movement",()=>{
 const g=game(),c=new Meadow(g,32);g.basicAttack="atk_sword";g.weapons=[{id:g.basicAttack,reach:()=>68}];assert.equal(c.basicRange(),68);
 g.basicAttack="atk_bow";c.auto=true;c.target={x:150,y:0};const path=g.movePath=[{x:422,y:40}];c.prepare();assert.equal(g.movePath,path);
});
