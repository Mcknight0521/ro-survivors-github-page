import test from 'node:test';
import assert from 'node:assert/strict';
import {createParticleFX,frameRect} from '../ro-survivors-frontend-2026-12-02/noah-particlefx.js';
const grid={cols:6,rows:12,src:"fixture.png"},image={naturalWidth:600,naturalHeight:960};
for(const [n,count,loop] of [[0,30,false],[1,24,true],[2,29,false],[11,72,true]])test("Sheet timing "+n,()=>{
  for(let i=0;i<count;i++)assert.deepEqual(frameRect(n,image,grid,i/30),{x:i%6*100,y:Math.floor(i/6)*80,w:100,h:80});
  assert.deepEqual(frameRect(n,image,grid,count/30),loop?frameRect(n,image,grid,0):null);
  assert.equal(frameRect(n,image,{cols:1,rows:1},0),null);
});
test("No missing requests, job isolation, delayed load and draw recovery",()=>{
 const files=[],make=()=>{const f={...image};files.push(f);return f};
 const empty=createParticleFX(0,{},make);assert.equal(files.length,0);assert.equal(empty.has(1),false);
 const fx=createParticleFX(0,{1:grid,11:grid},make);
 assert.equal(files.length,1);assert.equal(fx.has(1),false);files[0].onload();
 let depth=0,calls=0;
 const c={save(){depth++},restore(){depth--},translate(){},rotate(){},drawImage(){calls++}};
 assert.ok(fx.draw(c,1,.8,{x:5,y:8},32));assert.equal(calls,1);
 c.drawImage=()=>{throw Error()};assert.equal(fx.draw(c,1,.1,{x:0,y:0},32),false);
 assert.equal(depth,0);assert.equal(fx.has(1),false);
});
test('Uploaded sheets reach actual playback; empty whirlwind cell skipped',()=>{
 for(const [job,n,w,h,count] of [[0,0,1536,740,30],[0,1,1535,735,24],[2,11,1530,1360,72]]){
   const images=[],fx=createParticleFX(job,undefined,()=>{const img={};images.push(img);return img});
   const img=images.find(x=>x.src.includes(['sword-clash','whirlwind','hex-shield'][n===11?2:n]));
   Object.assign(img,{naturalWidth:w,naturalHeight:h});img.onload();
   const cells=new Set(),ctx={save(){},restore(){},translate(){},rotate(){},drawImage(_,x,y,a,b){
     assert.ok(x+a<=w&&y+b<=h);cells.add(x+','+y);
   }};
   for(let i=0;i<count;i++)assert.ok(fx.draw(ctx,n,i/30,{x:60,y:60},100));
   assert.equal(fx.draw(ctx,n,count/30,{x:60,y:60},100),n!==0);
   assert.equal(cells.size,count);
 }
});
test('Dash PNG follows projected travel, 29 frames and no empty tail',()=>{
 const images=[],fx=createParticleFX(0,undefined,()=>{const img={};images.push(img);return img});
 const img=images.find(x=>x.src.endsWith('/dash-strike-sheet.png'));
 Object.assign(img,{naturalWidth:2100,naturalHeight:860});img.onload();
 const cells=[],angles=[],ctx={save(){},restore(){},translate(){},rotate(a){angles.push(a)},drawImage(_,x,y,w,h){if(cells.at(-1)?.[0]!==x||cells.at(-1)?.[1]!==y)cells.push([x,y,w,h])}};
 for(let i=0;i<29;i++)assert.ok(fx.draw(ctx,2,i/30,{x:20,y:10},90,Math.PI/2));
 assert.equal(fx.duration({n:2,travel:true}),29/30);
 assert.equal(fx.draw(ctx,2,29/30,{x:20,y:10},90),false);
 assert.equal(new Set(cells.map(String)).size,29);
 assert.deepEqual(cells.at(-1),[1400,688,350,172]);assert.ok(angles.every(a=>a===Math.PI/2));
});
import {bodyPose} from '../ro-survivors-frontend-2026-12-02/noah-particlefx.js';
test('Waist tracking and full visible shield rim at different zooms',()=>{
 const layer=(height,y)=>({visible:true,height,y,anchor:{y:1}});
 const sprites=new Map([['body',54,0],['head',28,-52],['hg0',16,-74],['weapon',190,-20]].map(([k,h,y])=>[k,layer(h,y)]));
 for(const zoom of [.4,1,2.3]){
   const p={x:50,y:360,sprite:{sprites}},project=(v,h)=>({x:v.x,y:v.y-h*zoom});
   const pose=bodyPose(p,project);
   assert.equal(pose.center.y,360-45*zoom);
   assert.ok(Math.abs(360-pose.waist.y-90*.43*zoom)<1e-6);
   const rim=pose.diameter*.71/2;
   assert.ok(pose.center.y+rim>360&&pose.center.y-rim<360-90*zoom);
   p.x=150;assert.equal(bodyPose(p,project).waist.x,150);
 }
 assert.equal(bodyPose({},(_,h)=>({x:0,y:-h})).height,88);
});
import {paintCharge} from '../ro-survivors-frontend-2026-12-02/noah-particlefx.js';
test('Charge leaves an immediate trail and places the atlas slash at the endpoint',()=>{
 for(const [x,y] of [[0,12],[-100,0],[75,-75]]){
  let strokes=0,depth=0;
  const ctx={save(){depth++},restore(){depth--},translate(){},rotate(){},beginPath(){},moveTo(){},lineTo(){},stroke(){strokes++}};
  const fx={draw(c,n,t,p,w,a){
    assert.equal(n,2);assert.ok(w>=94);
    if(t>=13/30){
      assert.ok(Math.abs(p.x+.12*w*1.12*Math.cos(a)-x)<1e-5);
      assert.ok(Math.abs(p.y+.12*w*1.12*Math.sin(a)-y)<1e-5);
    }
    return true;
  }};
  for(let i=0;i<29;i++)assert.ok(paintCharge(ctx,fx,{x:0,y:0},{x,y},20,i/30));
  assert.equal(strokes,39);assert.equal(depth,0);
 }
});
import {paintSkillStatus} from '../ro-survivors-frontend-2026-12-02/noah-skill-vfx.js';
test('Guard keeps four floating shields while moving and reacting',()=>{
 let depth=0,points=[];
 const ctx={save(){depth++},restore(){depth--},createLinearGradient(x,y){points.push([x,y]);return {addColorStop(){}}},beginPath(){},moveTo(){},lineTo(){},closePath(){},fill(){},stroke(){}};
 for(let i=0;i<150;i++){
  points=[];
  paintSkillStatus(ctx,3,{x:100+i,y:100},50,i/30,{pulse:i%2});
  assert.equal(points.length,4);assert.equal(depth,0);
  assert.ok(points.every(([x,y])=>Math.abs(x-100-i)<80&&Math.abs(y-100)<42));
 }
});
