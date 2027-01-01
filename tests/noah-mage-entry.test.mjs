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
test('Mage cannot gain run levels or queue picks from gems',()=>{
 const gain=Function('return ({'+section('gainExp(){}','openLevelUp(){')+'}).gainExp')();
 const g={noahMeadow:route('mage')[0],pendingLevelUps:0,level:35,exp:80};
 gain.call(g,999999);assert.deepEqual([g.level,g.exp,g.pendingLevelUps],[35,80,0]);
});
test('Story level keeps its reward callback and excludes old picks in all modes',()=>{
 const story=Function('ay','H','return ({'+section('storyLevels(e,t,s){','get banking(){')+'}).storyLevels')(()=>1,{play(){}});
 const levelsDone=Function('return ({'+section('levelsDone(){if(this.afterLevels','skillDeitySkills(){')+'}).levelsDone')();
 let ended=0,picks=0;
 const g={level:1,noahMeadow:true,pendingLevelUps:0,stats:{maxHp:100},player:{},recomputeStats(){},healPlayer(){},angelWings(){},deityLearned(){},levelsDone,rollChoices(){return []},events:{onLevelUp(){picks++},onRoulette(items,done){done()}}};
 story.call(g,1,[],()=>ended++);assert.equal(ended,1);assert.equal(picks,0);assert.equal(g.pendingLevelUps,0);
 g.noahMeadow=false;story.call(g,1,[],()=>ended++);assert.equal(ended,2);assert.equal(picks,0);assert.equal(g.level,1);
});
test('Field HUD reads character Base, follows kills, ignores gem XP and stale run fields',()=>{
 const view=Function('Zr','return new class {'+section('get level(){return this.charExp.level}','openLevelUp(){')+'}')(n=>n*100);
 view.charExp={level:32,exp:99};
 view.gainExp(1e8);
 assert.deepEqual([view.level,view.exp,view.expNext],[32,99,3200]);
 Object.assign(view.charExp,{level:33,exp:12});
 assert.deepEqual([view.level,view.exp,view.expNext],[33,12,3300]);
 for(const stale of ['this.level=e.level,this.exp=e.exp,this.expNext=e.expNext','this.pendingLevelUps=e.pendingLevelUps','t.damageMult*=1+lg*r','this.expNext=ay(this.level)','this.level=e,this.exp=t'])assert.ok(!src.includes(stale));
 assert.ok(src.includes('W.charExp=new Iw(a,'));
 assert.ok(src.includes('baseExp:W.charExp.base'));
});
