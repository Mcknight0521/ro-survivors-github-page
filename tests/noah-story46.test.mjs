import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {journal,talk,retreat,gather,mountStory,stations} from '../ro-survivors-frontend-2026-12-02/noah-prologue.js';
import {Meadow,meadowSpecies,HOMES} from '../ro-survivors-frontend-2026-12-02/noah-meadow-combat.js';
const host=readFileSync(new URL('../ro-survivors-frontend-2026-12-02/build/main-B5fPZH1M.js',import.meta.url),'utf8');
const field=()=>({noahRoute:true,state:'playing',player:{x:875,y:1125},noahGateReturn:true,killsBy:new Map([['poring',1],['lunatic',1]]),noahMeadow:{}});
test('four quests with serialized transitions, wrong NPC, stale click and later claims',()=>{
 let hero={id:'a',exp:20},other={id:'b'};
 for(let step=0;step<13;step++){
   const j=journal(hero);assert.equal(j.step,step);assert.equal(talk(hero,"路人",step),null);
   if(j.inField){
     const g=field();g.noahQuest=step;if(step===11)assert.ok(gather(g,10));
     assert.ok(retreat(hero,g,false,true));assert.ok(!retreat(hero,g,false,true));
   }else hero.noahPrologue=talk(hero,j.npc,step);
   hero=JSON.parse(JSON.stringify(hero));
   assert.equal(talk(hero,j.npc,step),null);
 }
 assert.deepEqual(journal(hero).pending,[1,2,3,4]);assert.equal(hero.exp,20);
 assert.equal(talk(hero,'米菈',12),null);assert.equal(journal(other).done,0);
 hero.noahPrologue.claimed=[1];assert.deepEqual(journal(hero).pending,[2,3,4]);
 assert.equal(journal({noahPrologue:{version:2,step:0}}),null);
});
test('death, quit outside gate, training, wrong area and incomplete kills cannot advance',()=>{
 const hero={noahPrologue:{version:1,step:8}};
 for(const patch of [{player:{dead:true}},{noahGateReturn:false},{noahTraining:true},{noahRoute:false},{killsBy:new Map([['poring',50]])}]){
  assert.equal(retreat(hero,{...field(),...patch},false,true),false);
 }
 assert.equal(retreat(hero,field(),true,false),false);
 const g=field();g.noahQuest=11;g.player.x=10;assert.equal(gather(g,10),false);
 g.player.x=875;assert.ok(gather(g,10));assert.equal(gather(g,10),false);
 hero.noahPrologue.step=11;g.player.dead=true;assert.equal(retreat(hero,g,false,true),false);
});
test('field spawns five native types, restores HP and respawns same species, legacy saves stay poring until respawn',()=>{
 const game={loadout:{noahMeadowStarts:[]},state:"playing",time:1,player:{},spawnEnemy(id,m,b,p){return {...p,def:{id},hp:30,maxHp:30}}};
 const c=new Meadow(game,10);c.populate();
 assert.deepEqual(c.slots.map(x=>x.enemy.def.id),meadowSpecies);assert.equal(new Set(meadowSpecies).size,5);assert.equal(HOMES.length,meadowSpecies.length);
 c.slots[1].enemy.hp=8;const snapshot=c.snapshot();
 const restored=new Meadow(game,10,{meadowSlots:snapshot});restored.populate();assert.equal(restored.slots[1].enemy.hp,8);
 const old=new Meadow(game,10,{meadowSlots:snapshot.map(({species,...x})=>x)});old.populate();
 assert.ok(old.slots.every(s=>s.enemy.def.id==='poring'));
 old.slots[1].enemy.dead=true;old.respawn();game.time=999;old.respawn();assert.equal(old.slots[1].enemy.def.id,'lunatic');
});
test('NPC auto approach, parallel requests and stale dialog are idempotent',async()=>{
 const hero={},lobby={npcs:[],center:{x:0,y:0},keys:new Set(),setNpcAlert(){},addNpc(id,s,n,a,x,y,d,onTalk){this.npcs.push({id,x,y,onTalk,label:{classList:{add(){}}}})},moveTo(x,y){this.npcs.find(n=>n.x===x&&n.y===y).onTalk()}};
 let opts,writes=0;
 const story=mountStory(lobby,10,()=>hero,async v=>{writes++;await Promise.resolve();hero.noahPrologue=v;return true},(n,t,o)=>opts=o,()=>true);
 assert.equal(lobby.npcs.length,stations.length);story.go();const click=opts[1].run;
 await Promise.all([click(),click()]);await click();assert.equal(writes,1);assert.equal(journal(hero).step,1);
});
test('native route return bypasses summary, keeps save barrier and other modes',()=>{
 const a=host.indexOf('if((r.noahGateReturn||r.noahRoute)'),b=host.indexOf('h(),worldBossResultScreen',a);
 assert.ok(a>0&&b>a&&host.includes('if(ok)finishReturn()'));
 const run=Function('r','a','e','n','safeReturn','notifyCloudCheckpoint',host.slice(a,b)+'return "summary"');
 let saved=0;const go=(r,n=null)=>run(r,false,true,n,()=>saved++,()=>{});
 go(field());go({...field(),noahGateReturn:false});assert.equal(saved,2);
 assert.equal(go({...field(),noahRoute:false,noahGateReturn:false}),'summary');assert.equal(go(field(),{}),'summary');
});
