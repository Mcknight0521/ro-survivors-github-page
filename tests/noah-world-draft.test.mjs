import assert from 'node:assert/strict';
import {geometry,validLanding} from '../ro-survivors-frontend-2026-12-02/noah-route.js';
import {HOMES} from '../ro-survivors-frontend-2026-12-02/noah-meadow-combat.js';
import {quests,step,harborNPCs,meadowPlan,species} from '../ro-survivors-frontend-2026-12-02/noah-world-draft.js';
assert.equal(quests.length,35);
let state={character:'旅人',index:0,phase:'available'};
for(const [i,q] of quests.entries()){
  assert.equal(q.id,String(i+1).padStart(3,'0'));
  const a={id:q.id,character:state.character,kind:'accept',npc:q.giver};
  const d={...a,kind:'deliver',npc:q.recipient};
  assert.equal(step(state,d),null);
  assert.equal(step(state,{...a,character:'其他'}),null);
  state=step(state,a).state;
  assert.equal(step(state,d),null);
  state=step(state,{...a,kind:'objective',area:q.area}).state;
  assert.equal(step(state,{...d,npc:'錯誤'}),null);
  state=JSON.parse(JSON.stringify(step(state,d).state));
  assert.equal(step(state,d),null);
}
assert.equal(state.phase,'done');
for(const scene of ['town','field'])assert.ok(validLanding(scene,geometry(scene).walk,1));
function clear(scene,x,y){const {mask,w}=geometry(scene).walk;assert.equal(mask[y*w+x],1)}
for(const [,,x,y] of harborNPCs)clear('town',x,y);
for(const m of meadowPlan(HOMES)){
  for(let dx=-m.patrol;dx<=m.patrol;dx++)clear('field',m.x+dx,m.y);
  assert.ok(Math.hypot(m.x-80,m.y-31)>m.aggro+m.patrol);
}
for(let i=0;i<10;i+=2)assert.notEqual(species[i].baseXP,species[i+1].baseXP);
