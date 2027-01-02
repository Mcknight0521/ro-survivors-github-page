import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {timedScript,costAt,kitFor} from "../ro-survivors-frontend-2026-12-02/noah-meadow-combat.js";
const src=readFileSync(new URL("../ro-survivors-frontend-2026-12-02/build/main-B5fPZH1M.js",import.meta.url),"utf8");
const slice=(a,b)=>{const i=src.indexOf(a),j=src.indexOf(b,i);assert.ok(i>=0&&j>i);return src.slice(i,j)};
for(const [job,costs] of Object.entries({
 swordsman:[15,3,15,15,15,15],archer:[15,15,20,15,15,25,15],
 mage:[20,15,32,10,32,25,32,20],thief:[18,20,13,19],acolyte:[12,18,36,20],fighter:[14,9,18,18]
}))test(job+' exact fractional MP',()=>{
 const list=kitFor({id:job});
 assert.deepEqual(list.map(s=>costAt(s.n,1)),costs.map(c=>c/2));
});
const stage={bosses:[{t:0,id:"mini"},{t:90,id:"mvp"}],waves:[{pool:["mob"]}],runLength:120,throne:true};
const win=Function('return '+slice('this.closeAt<0&&!this.rareWait','&&(this.closeAt=this.lootUntil'));
const due=Function(slice('const t=this.story||this.glastStory||this.script.noahMode',',s=t&&Xe')+';return t');
test('Training ignores all boss slots and uses the timer once, without changing native stage or legacy saves',()=>{
 let g={script:timedScript(stage,'train'),time:100,timeUp:120,closeAt:-1,enemies:[],nextBoss:0};
 for(const slot of [0,1]){g.nextBoss=slot;assert.equal(due.call(g),undefined)}
 assert.equal(g.script.waves,stage.waves);assert.equal(win.call(g),false);
 g.time=120;assert.equal(win.call(g),true);g.closeAt=125;assert.equal(win.call(g),false);
 assert.equal(stage.throne,true);assert.equal(timedScript(stage,undefined),stage);
 assert.ok(src.includes('noahMode:this.script.noahMode'));
 assert.ok(src.includes('e?e.noahMode:requestedMode'));
});
test('Secondary boss creation is blocked only during training',()=>{
 const f=Function('stageEnemyDefinition','e',slice('const i=stageEnemyDefinition(this.script,e);','if(i.sprout')+'return i');
 const g={script:timedScript(stage,'train')};
 for(const boss of ['mini','mvp'])assert.equal(f.call(g,()=>({boss}),'x'),null);
 assert.deepEqual(f.call(g,()=>({elite:true}),'x'),{elite:true});
});
test('No training split for story, festivals, arena or world boss',()=>{
 const f=Function('pt','ANT_NEST_STAGE',slice('function noahTimedStage','function noahLimits')+'return noahTimedStage')({normal:stage,story:{...stage,story:true},season:{...stage,season:true},arena:{...stage,arena:true},ant:stage},'ant');
 assert.ok(f('normal'));for(const id of ['story','season','arena','ant','endless'])assert.equal(f(id),false);
});
test('Base floor, Job accelerated decay and rounding match the character accumulator',()=>{
 const Iw=Function('const w=(o,k,v)=>o[k]=v,jobRankOffset=n=>50*(n-1),awakenRank$=n=>n,awakened$=()=>false,tR=.1,jobHalving=.5,NL=1.275,eb=(a,b)=>a<=b?1:Math.max(.01,.5**(a-b)),Qu=(l,e,v)=>[l,e+v],Zr=()=>1e9,kh=100;return '+slice('class Iw{','// Past the stage job cap'))();
 for(const [level,jobLevel,base,jobFactor] of [[8,11,100,1],[9,12,50,.5],[14,13,1.5625,.25],[15,35,1,2**-24],[40,35,1,2**-24]]){
   const acc=new Iw({level,jobLevel,exp:0},{jobCap:12,jobExp:.25});
   acc.kill(8,100);assert.equal(acc.base,base);assert.equal(acc.job,base*1.275*.25*jobFactor);
   if(jobLevel===35)assert.equal(Math.round(acc.job),0);
 }
});
test('Dungeon path retains native boss checks and cannot win with a living boss',()=>{
 const g={script:timedScript(stage,'boss'),nextBoss:0,time:120,timeUp:120,closeAt:-1,enemies:[],bosses:[]};
 assert.equal(due.call(g).id,'mini');assert.equal(win.call(g),false);
 g.nextBoss=2;g.enemies=[{def:{boss:'mvp'}}];assert.equal(win.call(g),false);
 g.enemies[0].dead=true;assert.equal(win.call(g),true);
});
test('Production spawner separates simultaneous and paired bosses, retries spawn failure and never runs regular waves',()=>{
 const defs={one:{boss:'mini'},two:{boss:'mini'},last:{boss:'mvp'}};
 const spawn=Function('Xe','d','H','tb','return ({'+slice('spawn(e){var c,u;','const n=this.script.waves.find')+'throw Error("ran waves")}}).spawn')(defs,x=>x,{music(){}},180);
 const raw={...stage,throne:false,bosses:['one','two','last'].map(id=>({id,t:180,paired:true}))};
 const g={script:timedScript(raw,'boss'),time:0,hostLag:0,nextBoss:0,bosses:[],enemies:[],closeAt:-1,events:{onBosses(){},onAnnounce(){}},clearMobs(){},spawnEnemy(){return null}};
 spawn.call(g,1);assert.equal(g.nextBoss,0);
 g.spawnEnemy=id=>({id,def:defs[id]});
 for(const [i,id] of ['one','two','last'].entries()){
   spawn.call(g,1);spawn.call(g,1);assert.equal(g.nextBoss,i+1);assert.equal(g.bosses.length,1);assert.equal(g.bosses[0].id,id);
   g.enemies=g.bosses;assert.equal(win.call(g),false);g.bosses.pop();
 }
 assert.equal(win.call(g),true);assert.equal(g.mvpUntil,180);assert.ok(raw.bosses.every(b=>b.t===180&&b.paired));
});
test('Resuming timed training does not repeat the post-win collection window',()=>{
 const restore=Function('return '+slice('function restoreStageVictory(game,snapshot)','// Easy mode monsters'))();
 const g={script:timedScript(stage,'train'),time:122,timeUp:120,nextBoss:0,bosses:[]};
 restore(g,{closeAt:125,bosses:[]});assert.equal(g.closeAt,125);assert.equal(g.lootUntil,125);
});
import * as meadow from "../ro-survivors-frontend-2026-12-02/noah-meadow-combat.js";
const tracker=Function('meadow','const w=(o,k,v)=>o[k]=v,jobRankOffset=n=>50*(n-1),awakenRank$=n=>n,awakened$=()=>false,tR=.1,jobHalving=.5,NL=1.275,eb=()=>{throw Error()},Zr=()=>100,xh=()=>100,kh=100;'+slice('function Qu(a,e,t,s,n)','// Past the stage job cap')+';return Iw')(meadow);
test('Training independently caps excess, no decay, both tracks x1.5',()=>{
 const acc=new tracker({level:14,jobLevel:16,exp:90,jobExp:10},{jobCap:12});
 acc.training={base:15,job:17};acc.kill(1,20);
 assert.deepEqual([acc.level,acc.exp,acc.base,acc.job],[15,0,10,38.25]);
 acc.kill(1,9999);acc.kill(1,9999);
 assert.deepEqual([acc.base,acc.job,acc.jobLevel,acc.jobExp],[10,90,17,0]);
 const early=new tracker({level:8,jobLevel:35,exp:0,jobExp:5},{jobCap:12});early.training=acc.training;
 early.kill(1,20);assert.deepEqual([early.base,early.job,early.jobExp],[30,0,5]);
});
test('Stage card and launch only require minimum recommended Base, ignoring gear and previous clear',()=>{
 const hero={level:8,jobLevel:35,exp:0},buttons=[],node=()=>({style:{},children:[],append(x){this.children.push(x)}});
 const menu=Function('pt','We','ANT_NEST_STAGE','stageEnemyDefinition','Iw','stageJobRank','Th','document','qe','noahExperience','st','ve','southGateSoloStart','K1',slice('function noahTimedStage','function openSouthGateExpedition(')+'return noahTrainingMenu');
 let start;
 const open=menu({map:{...stage,jobCap:20}},[{id:'map',levels:'9–12'}],'ant',()=>({level:12,exp:3}),tracker,()=>1,x=>x,{createElement:node,getElementById:()=>({append:b=>buttons.push(b)})},()=>{},()=>'',()=>hero,()=>{},()=>({}),(h,id,f)=>start=[id,f.training]);
 open(hero,1,null,()=>false);assert.equal(buttons[0].disabled,true);
 buttons[0].onclick();assert.equal(start,undefined);
 hero.level=9;open(hero,1,null,()=>false);assert.equal(buttons[1].disabled,false);
 assert.match(buttons[1].children.map(x=>x.textContent).join(' '),/Base ≥ 19 .*Job ≥ 25/);
 buttons[1].onclick();assert.deepEqual(start,['map',true]);
});
