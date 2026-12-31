import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as meadow from '../ro-survivors-frontend-2026-12-02/noah-meadow-combat.js';
const src=readFileSync(new URL('../ro-survivors-frontend-2026-12-02/build/main-B5fPZH1M.js',import.meta.url),'utf8');
function section(a,b){const i=src.indexOf(a),j=src.indexOf(b,i);assert.ok(i>=0&&j>i);return src.slice(i,j)}
const entry=Function('meadow','a','localParty','noahField','solo','s','n','i','c','standalone',
 'const FI=a=>a,noah={STAGE:"prontera"};'+section('const noahMeadowField=','const stageScript=')+'return [noahMeadowField,noahTraining,noahManual]');
const route=(id,party=null,field=false,solo=true,stage='prontera',n=false,i=false,c=false,standalone=true)=>entry(meadow,{id},party,field,solo,stage,n,i,c,standalone);
test('Battle entry reaches the mage kit for eight skills, preserves mode boundaries',()=>{
 for(const id of ['mage','wizard','swordsman','archer','thief','acolyte','fighter']){
  assert.deepEqual(route(id),[true,true,false]);
  assert.deepEqual(route(id,null,true),[true,false,false]);
  assert.deepEqual(route(id,null,false,false,'ant_hell'),[true,true,true]);
  assert.deepEqual(route(id,{room:{mode:'pvp'}}),[false,false,false]);
 }
 assert.equal(route('unknown')[0],false);
 const game={loadout:{noahMeadowCatalog:meadow.kitFor({id:'mage'}),noahSP:1},weapons:[],stats:{maxHp:100,matk:100},time:0,hp:100};
 const ctrl={game,config:meadow.normalizeSkills()};
 meadow.Meadow.prototype.restoreTimers.call(ctrl,[]);
 assert.equal(ctrl.kit.skills.length,8);
});
test('Lv2 cannot queue the original choices for mage PvE',()=>{
 const level=Function('checkpointImportantRun','H','return ({'+section('leveledUp(e){if(this.noah','openLevelUp(){')+'}).leveledUp')(()=>{},{play(){}});
 const g={noahMeadow:route('mage')[0],pendingLevelUps:1,stats:{maxHp:100,levelUpHeal:0},player:{},recomputeStats(){},healPlayer(){},angelWings(){},schedule(){assert.fail('queued old picks')}};
 level.call(g,1);assert.equal(g.pendingLevelUps,0);
});
test('Story level keeps its reward callback and excludes old picks only in Noah',()=>{
 const story=Function('ay','H','return ({'+section('storyLevels(e,t,s){','get banking(){')+'}).storyLevels')(()=>1,{play(){}});
 const levelsDone=Function('return ({'+section('levelsDone(){if(this.afterLevels','skillDeitySkills(){')+'}).levelsDone')();
 let ended=0,picks=0;
 const g={level:1,noahMeadow:true,pendingLevelUps:0,stats:{maxHp:100},player:{},recomputeStats(){},healPlayer(){},angelWings(){},deityLearned(){},levelsDone,rollChoices(){return []},events:{onLevelUp(){picks++},onRoulette(items,done){done()}}};
 story.call(g,1,[],()=>ended++);assert.equal(ended,1);assert.equal(picks,0);assert.equal(g.pendingLevelUps,0);
 g.noahMeadow=false;story.call(g,1,[]);assert.equal(picks,1);
});
