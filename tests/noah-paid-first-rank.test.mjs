import assert from 'node:assert/strict';
import {jobPoints,allocate,ranksFor,normalizeSkills,FieldKit,kitFor,noahOnlyConfig} from '../ro-survivors-frontend-2026-12-02/noah-meadow-combat.js';
assert.equal(jobPoints({jobLevel:1}),1);
assert.equal(jobPoints({jobLevel:7}),7);
for(const [j,id] of ['swordsman','archer','mage','thief','acolyte','fighter'].entries()){
 const skills=kitFor({id});
 const cfg=normalizeSkills(),p=cfg.pages[0];
 assert.deepEqual(ranksFor(p,j,1),Array(8).fill(0));
 for(let i=0;i<8;i++){
   const next=allocate(p,j,1,i,1);
   cfg.pages[0]=next;
   const saved=noahOnlyConfig(JSON.parse(JSON.stringify(cfg)),skills);
   const r=ranksFor(saved.pages[0],j,1);
   assert.equal(r[i],1);
   assert.equal(r.reduce((a,b)=>a+b),1);
   assert.equal(allocate(next,j,1,(i+1)%8,1),null);
   assert.equal(ranksFor(allocate(next,j,1,i,-1),j,1)[i],0);
   assert.equal(ranksFor(saved.pages[1],j,1)[i],0);
 }
 const old={levels:Object.fromEntries(Array.from({length:8},(_,i)=>['noah_rank_'+(8*j+i),i===4?3:1]))};
 assert.deepEqual(ranksFor(old,j,3),[0,0,0,0,2,0,0,0]);
 const kit=Object.assign(Object.create(FieldKit.prototype),{g:{state:'playing',player:{},time:0},c:{},skills,ranks:Array(8).fill(0),notice(){}});
 for(const skill of skills)for(const auto of [true,false])assert.equal(kit.cast(skill.n,auto),false);
}
const ward=allocate({},2,2,7,1);
assert.equal(allocate(ward,2,2,7,1),null);
assert.ok(allocate(ward,2,2,4,1));
