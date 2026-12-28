import {test} from "node:test";
import assert from "node:assert/strict";
import {geometry,exits,entry,validLanding,gateLatch,placeActor,STAGE} from "../ro-survivors-frontend-2026-12-02/noah-route.js";
const size=32;
const point=(scene)=>({x:(exits[scene].gate[0]+.5)*size,y:(exits[scene].gate[1]+.5)*size});
function reachable(walk,start,goal){
 const index=p=>Math.floor(p.y/size)*walk.w+Math.floor(p.x/size);
 const q=[index(start)],seen=new Set(q);const target=index(goal);
 for(let i=0;i<q.length;i++){const p=q[i];if(p===target)return true;
   const x=p%walk.w,y=Math.floor(p/walk.w);
   for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
     const a=x+dx,b=y+dy,n=b*walk.w+a;
     if(a>=0&&b>=0&&a<walk.w&&b<walk.h&&walk.mask[n]&&!seen.has(n)){seen.add(n);q.push(n);}
   }
 }return false;
}
test("paired reciprocal gate destinations",()=>{assert.equal(exits[exits.town.destination].destination,"town");assert.equal(STAGE,"prontera");});
for(const scene of ["town","field"]){
 test(scene+" arrival + exit walkable, route connected",()=>{const {walk}=geometry(scene);assert.ok(validLanding(scene,walk,size));assert.ok(reachable(walk,entry(scene,size),point(scene)));assert.ok(reachable(walk,point(scene),entry(scene,size)));});
 test(scene+" no spawn bounce, blocked transition and retry",()=>{const latch=gateLatch(scene,size);assert.equal(latch.poll(point(scene)),false);assert.equal(latch.poll(entry(scene,size)),false);assert.equal(latch.poll(point(scene),false),false);assert.equal(latch.poll(point(scene)),true);assert.equal(latch.poll(point(scene)),false);latch.release();assert.equal(latch.poll(point(scene)),false);assert.equal(latch.poll(entry(scene,size)),false);assert.equal(latch.poll(point(scene)),true);});
 test(scene+" landing is oriented, cancels stale path",()=>{const {walk}=geometry(scene), actor={player:{},keys:new Set(["w"]),movePath:[1]};placeActor(actor,scene,walk,size);assert.deepEqual(actor.player,entry(scene,size));assert.equal(actor.keys.size,0);assert.equal(actor.movePath,null);});
 test(scene+" blocked landing fails rather than changing player",()=>{const {walk}=geometry(scene);walk.mask.fill(0);const actor={player:{x:1,y:2}};assert.throws(()=>placeActor(actor,scene,walk,size));assert.deepEqual(actor.player,{x:1,y:2});});
}
test("dedicated party service never defaults to production",async()=>{const {previewPartyConfig}=await import("../ro-survivors-frontend-2026-12-02/noah-route.js");assert.equal(previewPartyConfig("example.com").enabled,false);assert.deepEqual(previewPartyConfig("127.0.0.1"),{enabled:true,serverUrl:"http://127.0.0.1:8798/"});});
test("original map buffer shape and cell mask consistency",async()=>{const {makeMap}=await import("../ro-survivors-frontend-2026-12-02/noah-route.js");const old=globalThis.document;globalThis.document={createElement:()=>({getContext:()=>({fillRect(){},strokeRect(){}}),toDataURL:()=>"data:image/png;base64,TEST"})};try{for(const scene of ["town","field"]){const m=makeMap(scene);assert.equal(m.cells.length,m.width*m.height*8);assert.equal(m.heights.length,m.width*m.height*4);assert.equal(m.walk.mask.length,m.width*m.height*4);assert.equal(m.walls.length%20,0);assert.ok(m.cells.every(Number.isFinite));assert.ok(m.walls.every(Number.isFinite));assert.ok(m.atlas.source.resource);}}finally{globalThis.document=old;}});
