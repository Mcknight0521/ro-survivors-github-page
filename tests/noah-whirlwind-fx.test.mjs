import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {WhirlwindClock,officialLayers,paintOfficialWhirlwind,paintOriginalWhirlwind,SPIRAL_ATLAS} from '../ro-survivors-frontend-2026-12-02/noah-whirlwind-fx.js';
test('phase reads game time, pauses, follows attack interval, resets on new channel',()=>{
 const c=new WhirlwindClock();
 assert.equal(c.sample(10,10,1),0);
 assert.equal(c.sample(10.25,10,.5),.5);
 assert.equal(c.sample(10.25,10,.12),.5);
 assert.equal(c.sample(10.5,10,1),.75);
 assert.equal(c.sample(12,12,1),0);
 assert.equal(c.sample(12.5,12,1),.5);
});
test('all phases have at least one visible official frame, frames within atlas',()=>{
 for(let i=0;i<1000;i++){
   const l=officialLayers(i/1000);
   assert(l.some(x=>x.opacity>=.55));
   assert(l.every(x=>x.frame>=0&&x.frame<12&&x.opacity>=0&&x.opacity<=1));
 }
 const bytes=readFileSync(new URL(SPIRAL_ATLAS));
 assert.equal(bytes.readUInt32BE(16),800);assert.equal(bytes.readUInt32BE(20),600);
});
test('official missing texture falls back; both render paths preserve context state',()=>{
 const actions=[],ctx=new Proxy({},{get(t,k){return (...a)=>actions.push([k,...a])},set(t,k,v){actions.push([k,v]);return true}});
 assert.equal(paintOfficialWhirlwind(ctx,null,{x:50,y:80},40,.2),false);
 assert.equal(actions.length,0);
 assert.equal(paintOfficialWhirlwind(ctx,{width:800,height:600},{x:50,y:80},40,.2),true);
 assert.equal(actions.filter(a=>a[0]==='drawImage').length,2);
 assert.equal(actions[0][0],'save');assert.equal(actions.at(-1)[0],'restore');
 actions.length=0;
 paintOriginalWhirlwind(ctx,{x:50,y:80},40,.2);
 assert.equal(actions[0][0],'save');assert.equal(actions.at(-1)[0],'restore');
 assert(actions.filter(a=>a[0]==='fill').length>=10);
 assert(actions.every(a=>a.slice(1).every(v=>typeof v!=='number'||Number.isFinite(v))));
});
