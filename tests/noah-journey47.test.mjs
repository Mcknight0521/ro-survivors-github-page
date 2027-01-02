import test from 'node:test';
import assert from 'node:assert/strict';
import {wildMap,awardLine,pathFor,zoneOf,exitAt,transfer} from '../ro-survivors-frontend-2026-12-02/noah-journey.js';
import {wildNames,makeMap} from '../ro-survivors-frontend-2026-12-02/noah-route.js';
import {meadowSpecies,frontier,Meadow,progressLine} from '../ro-survivors-frontend-2026-12-02/noah-meadow-combat.js';
const pos=(x,y)=>({x:x+.5,y:y+.5});
test('wild map IDs, collision and resident slots are isolated',()=>{
 globalThis.document={createElement(){return {getContext:()=>({fillRect(){},strokeRect(){}}),toDataURL:()=>"mock"}}};
 try{
 const maps=[1,2,3].map(z=>makeMap("field",true,z));
 assert.equal(new Set(maps.map(m=>m.name)).size,3);
 for(const [i,map] of maps.entries()){
 const script={...wildMap(map.name,[80,31],meadowSpecies,frontier),zone:i+1};
 assert.equal(script.waves.length+script.bosses.length,0);assert.equal(script.runLength,Infinity);
 const c=new Meadow({script,loadout:{noahMeadowStarts:[]}},1);
 assert.equal(c.slots.length,[16,6,3][i]);
 for(const {home} of c.slots)for(const other of maps)assert.equal(other.walk.mask[Math.floor(home.y)*other.walk.w+Math.floor(home.x)],Number(map===other));
 }
 }finally{delete globalThis.document}
});
test('every gate lands outside its inverse trigger and retains the right snapshot',()=>{
 let s={zone:1,meadowSlots:[{i:0,hp:7}],noahHerb:true,charExp:{job:.31875},hp:61};
 for(const [x,y,z] of [[156,80,2],[234,60,3],[238,60,2],[160,80,1]]){
  s=transfer(s,exitAt(s.zone,pos(x,y),1),1);
  assert.equal(zoneOf(s,1),z);assert.equal(exitAt(z,s.player,1),undefined);
  assert.equal(s.charExp.job,.31875);assert.equal(s.hp,61);assert.ok(s.noahHerb);
 }
 assert.equal(s.meadowSlots[0].hp,7);
});
test('objective changes from cave to return route only on credit',()=>{
 const g={player:pos(260,60),noahQuest:17};
 assert.deepEqual(pathFor(g,1,false).at(-1),[278,60]);assert.deepEqual(pathFor(g,1,true).at(-1),[238,60]);
 g.player=pos(80,40);assert.deepEqual(pathFor(g,1,false).at(-1),[156,80]);assert.deepEqual(pathFor(g,1,true).at(-1),[80,25]);
});
test('popup shows independent zero, fractions and actual reason',()=>{
 assert.equal(awardLine(0,1),'Job +0　Base +1');assert.equal(awardLine(.31875,1),'Job +0.31875　Base +1');
 assert.match(awardLine(0,0,'等級差距過大'),/Job \+0　Base \+0 · 等級差距過大/);
 assert.match(progressLine('Job',1,.31875,10,50),/0.31875 \/ 10/);
});
