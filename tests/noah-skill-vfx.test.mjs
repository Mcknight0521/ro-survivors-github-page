import test from "node:test";
import assert from "node:assert/strict";
import {SKILL_FX_NAMES,SKILL_FX_STYLES,paintSkillEffect,paintSkillStatus,paintSkillChannel,paintSkillCast} from "../ro-survivors-frontend-2026-12-02/noah-skill-vfx.js";
import {projectSkillArea} from "../ro-survivors-frontend-2026-12-02/noah-meadow-combat.js";
function trace(){
 let depth=0,calls=[];
 const ctx=new Proxy({},{
  get(t,k){if(k==="createRadialGradient"||k==="createLinearGradient")return(...args)=>{check(args);return{addColorStop(){}}};return (...args)=>{check(args);if(k==="save")depth++;if(k==="restore")depth--;assert.ok(depth>=0);calls.push([k,...args]);};},
  set(t,k,v){if(typeof v==="number")assert.ok(Number.isFinite(v));calls.push([k,v]);return true}
 });
 function check(args){for(const v of args)if(typeof v==="number")assert.ok(Number.isFinite(v))}
 return {ctx,calls,depth:()=>depth}
}
const p={x:100,y:80},b={x:170,y:80},project=v=>({x:v.x,y:80+(v.y-80)*.48});
const areas={1:2.3,6:6,10:2.5,15:2,16:1.5,22:2},statuses=[3,11,12,19,23];
function render(n,k,m=1){
 const {ctx,calls,depth}=trace(),shape=areas[n]?projectSkillArea(project,p,32*areas[n]*Math.sqrt(m),n===6?0:null):null;
 if(n===1)paintSkillChannel(ctx,shape,k*2,{interval:.6});
 else if(statuses.includes(n))paintSkillStatus(ctx,n,p,32,k*2,{pulse:.4});
 else paintSkillEffect(ctx,{n,r:n===6?0:areas[n]||([17,18].includes(n)?1:0),fan:n===6?1:0,start:0},{a:p,b,player:p,scale:32,phase:k,shape,fanEnds:n===6?[{x:150,y:65},{x:155,y:80},{x:150,y:95}]:[],pixel:(...args)=>calls.push(["pixel",...args])});
 assert.equal(depth(),0);return calls;
}
test("24 independent visual identifiers and different actual render command sequences",()=>{
 assert.equal(SKILL_FX_NAMES.length,24);assert.equal(new Set(SKILL_FX_STYLES).size,24);
 const all=SKILL_FX_NAMES.map((_,n)=>JSON.stringify(render(n,.22)));
 assert.equal(new Set(all).size,24);assert.ok(all.every(x=>x.length>300)); 
 for(let n=0;n<24;n++)assert.notEqual(JSON.stringify(render(n,.12)),JSON.stringify(render(n,.36)),SKILL_FX_NAMES[n]);
});
test("all area visuals use projected radius and valid transforms at small and large sizes",()=>{
 for(const n of [1,6,10,15,16,22])assert.notDeepEqual(render(n,.25,.25),render(n,.25,4));
});
test("guard, ward, stealth, blessing, and haste vary by state, no shared visual",()=>{
 const output=statuses.map(n=>JSON.stringify(render(n,.3)));
 assert.equal(new Set(output).size,statuses.length);
 for(const n of [3,11]){const a=trace(),b=trace();paintSkillStatus(a.ctx,n,p,32,1,{pulse:0});paintSkillStatus(b.ctx,n,p,32,1,{pulse:1});assert.notDeepEqual(a.calls,b.calls);assert.equal(b.depth(),0)}
});
test("travel, dot, reaction and casts are render-only, finite, balanced",()=>{
 for(const n of [2,7,21,5,3,11]){const z=trace(),e=Object.freeze({n,r:0,travel:[2,7,21].includes(n),dot:n===5,react:n===3||n===11,start:0}),opt=Object.freeze({a:p,b,player:p,scale:32,phase:.3});
 paintSkillEffect(z.ctx,e,opt);assert.ok(z.calls.length>6);assert.equal(z.depth(),0)}
 for(const n of [8,9,10,11,16,17,18,19]){const z=trace();paintSkillCast(z.ctx,n,p,32,.5,.3);assert.ok(z.calls.length>6);assert.equal(z.depth(),0)}
});
