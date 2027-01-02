import {replenishTown,progressLine} from "../ro-survivors-frontend-2026-12-02/noah-meadow-combat.js";
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
const src=readFileSync(new URL('../ro-survivors-frontend-2026-12-02/build/main-B5fPZH1M.js',import.meta.url),'utf8');
test('Town recovery cancels deferred write, refills both flasks, HP and MP without touching XP',()=>{
 const hero={noahFlasks:{hp:0,mp:6},exp:999,jobExp:13};
 let queued=true;
 const k={max:105,mp:12,g:{player:{dead:false},hp:1,stats:{maxHp:456}},cancelFlaskWrite(){queued=false}};
 replenishTown(hero,k);assert.equal(queued,false);assert.deepEqual(hero.noahFlasks,{hp:30,mp:30});
 assert.equal(k.g.hp,456);assert.equal(k.mp,105);assert.equal(hero.exp,999);assert.equal(hero.jobExp,13);
 k.flasks.hp=0;assert.equal(hero.noahFlasks.hp,30);
 k.g.player.dead=true;k.g.hp=0;replenishTown(hero,k);assert.equal(k.g.hp,0);
 assert.ok(src.includes('if(W.noahMeadow)meadow.replenishTown(Ht,W.noahMeadow.kit);'));
 assert.ok(src.includes('kit.loadFlasks(a.noahFlasks)'));
});
test('Progress bars show both levels, XP counts, cap and percentages in the two render paths',()=>{
 const begin=src.indexOf('function noahExperience('),end=src.indexOf('function noahTownStatus(',begin);
 const render=Function('document','meadow','Zr','kh','Wi','vg','xh','return '+src.slice(begin,end))({getElementById:()=>true},{progressLine},()=>200,100,()=>50,h=>h.jobLevel,()=>500);
 const hero={level:10,exp:5,jobLevel:35,jobExp:250,jobMax:50,jobExpNeeded:()=>500};
 for(const live of [true,false]){
  const html=render(hero,live);
  assert.match(html,/Base 10/);assert.match(html,/5 \/ 200/);assert.match(html,/Job 35/);assert.match(html,/250 \/ 500/);
  assert.match(html,/--nx:50.000%/);assert.equal(render({...hero,level:100,jobLevel:50},live).match(/MAX/g).length,2);
 }
});
