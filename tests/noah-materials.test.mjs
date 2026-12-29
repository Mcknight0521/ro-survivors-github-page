import test from "node:test";
import assert from "node:assert/strict";
import {Meadow,bankMaterials} from "../ro-survivors-frontend-2026-12-02/noah-meadow-combat.js";
test("Poring independent drops, resume and one settlement",()=>{
 const g={time:1,loadout:{noahMeadowStarts:[]}},x=new Meadow(g,1);
 for(let i=0;i<10000;i++)x.collectMaterials(()=>i/10000);
 assert.deepEqual(Object.values(x.materials),[7000,500,400,150,20]);
 const y=new Meadow(g,1,{meadowMaterials:x.materials}),c={noahMaterials:{apple:2}};
 y.collectMaterials(()=>0);bankMaterials(c,y);bankMaterials(c,y);
 assert.deepEqual(Object.values(c.noahMaterials),[7001,501,401,153,21]);
 assert.equal(x.materials.apple,150);
});