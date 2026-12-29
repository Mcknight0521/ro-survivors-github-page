import test from 'node:test';
import assert from 'node:assert/strict';
import {Meadow,HOMES,RESPAWN_SECONDS,bagRows,normalizeSkills} from '../ro-survivors-frontend-2026-12-02/noah-meadow-combat.js';
function setup(snapshot){
 const g={time:0,state:"playing",player:{x:0,y:0},loadout:{noahMeadowStarts:[],noahMeadowConfig:normalizeSkills()},mobHp:2,runLoot:[],runCards:[],runEggs:[],runJewels:[],kills:0,enemies:[],spawnEnemy(id,h,elite,home){assert.equal(h,2);assert.equal(elite,false);const e={...home,hp:20,maxHp:20};this.enemies.push(e);return e}};
 const c=new Meadow(g,32,snapshot);c.populate();return {g,c};
}
test('death → independent countdown → full respawn without duplicate kills or loot',()=>{
 const {g,c}=setup();const [a,b]=c.slots;const old=a.enemy;a.enemy.dead=true;a.engaged=true;g.kills++;c.checkpoint();
 g.time=3;b.enemy.removed=true;c.checkpoint();assert.equal(c.snapshot()[0].remaining,7);
 g.time=RESPAWN_SECONDS;c.checkpoint();c.checkpoint();
 assert.notEqual(old,a.enemy);assert.equal(a.enemy.x,a.home.x);assert.equal(a.engaged,false);assert.equal(b.done,true);
 assert.equal(g.enemies.length,HOMES.length+1);assert.equal(g.kills,1);assert.equal(g.runLoot.length,0);
 g.time=13;c.checkpoint();assert.equal(g.enemies.length,HOMES.length+2);
 a.enemy.dead=true;c.checkpoint();g.time=23;c.checkpoint();assert.equal(g.enemies.length,HOMES.length+3)
});
test('resume pending timers, legacy done slots, pause and spawn retry',()=>{
 const {g,c}=setup({meadowSlots:[{i:0,done:true},{i:1,done:true,remaining:3},{i:2,hp:5}]});
 assert.equal(c.slots[2].enemy.hp,5);g.state='paused';g.time=3;c.checkpoint();assert(!c.slots[1].enemy);
 g.state='playing';const spawn=g.spawnEnemy;g.spawnEnemy=()=>null;c.checkpoint();g.spawnEnemy=spawn;g.time=4;c.checkpoint();assert(c.slots[1].enemy);
 assert.equal(c.snapshot()[0].remaining,6);g.time=10;c.checkpoint();assert.equal(c.slots[0].enemy.hp,20);
});
test('sorting is read-only, does not count slotted cards twice or mix account assets',()=>{
 const ch={inventory:[{uid:"a",itemId:"w",cards:["x",null]}],equipped:{hand:"a"},cards:{x:2},materials:{abc:3}};
 const before=JSON.stringify(ch),r=bagRows(ch);assert.equal(r.length,2);assert.equal(r[0].worn,true);assert.equal(r[1].count,2);assert.equal(JSON.stringify(ch),before);assert.deepEqual(bagRows({}),[])
});
