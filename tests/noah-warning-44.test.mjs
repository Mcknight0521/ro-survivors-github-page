import {readFileSync} from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
const src=readFileSync(new URL('../ro-survivors-frontend-2026-12-02/build/main-B5fPZH1M.js',import.meta.url),'utf8');
const method=Function('be','return ({'+src.slice(src.indexOf('groundWarning(e,t,s,n,o,i){'),src.indexOf('openGate(){',src.indexOf('groundWarning(e,t,s,n,o,i){')))+'}).groundWarning')(class {});
function run(source,delay){
 const state={draw:0,ai:0,hit:0};
 method.call({zoneDecal(){state.draw++;return {dispose(){}}},noahMeadow:{trackWarning(){state.ai++}},addFx(f){state.tick=f.update}},10,20,40,delay,source,()=>state.hit++);
 return state;
}
for(const [id,time] of [['mandragora',1200],['hydra',1500],['flora',1200],['greatest_general',1200]])test(id+' keeps delay and cancels on death without decal or auto dodge',()=>{
 const source={def:{id,ranged:{}}},s=run(source,time/1000);
 assert.deepEqual([s.draw,s.ai],[0,0]);assert.equal(s.tick(time/2),false);assert.equal(s.hit,0);
 assert.equal(s.tick(time/2),true);assert.equal(s.hit,1);
 const d=run(source,time/1000);source.dead=true;assert.equal(d.tick(time),true);assert.equal(d.hit,0);
});
test('Elite, mini, MVP, tentacle and tower retain warning and dodge',()=>{
 for(const source of [{def:{ranged:{}},elite:true},{def:{ranged:{},boss:'mini'}},{def:{ranged:{},boss:'mvp'}},{def:{id:'kraken_leg',ranged:{}}},{dead:false}]){
 const s=run(source,1);assert.deepEqual([s.draw,s.ai],[1,1]);s.tick(1000);assert.equal(s.hit,1);
 }
});
