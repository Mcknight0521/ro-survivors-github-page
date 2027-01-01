import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as p from '../ro-survivors-frontend-2026-12-02/noah-progress.js';
const src=readFileSync(new URL('../ro-survivors-frontend-2026-12-02/build/main-B5fPZH1M.js',import.meta.url),'utf8');
const section=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)));
const character=()=>({id:"local",job:"mage",level:1,jobLevel:1,exp:0,jobExp:0,noahCurve:1});
function harness(hero=character()){
 return Function("progress39","Ht",`
 const kh=99,Wi=()=>50,Js=false,cloudPlayBlocked=false,meadow={jobPoints:c=>c.jobLevel-1},Zr=progress39.baseNext,xh=progress39.jobNext;
 let disk=[structuredClone(Ht)],writes=0;
 const Lw=()=>structuredClone(disk),xa=x=>x,Cw="heroes",jw=(_,list)=>{writes++;disk=list;return true},checkpointImportantRun=()=>{},H={play(){}};
 ${section("function Qu(a,e,t,s,n)","function Rw(a,e)")}
 const W={charExp:new Iw(Ht),player:{},loadout:{},recomputeStats(){},angelWings(){}};
 return {W,hero:Ht,kill:m=>kill39(W,m),stored:()=>disk[0],writes:()=>writes,restore:s=>restoreProgress39(W,s),
 settle:e=>{const a=Ht,t={},isStandaloneGame=()=>true,YI=()=>{};${section('const paid=e.progressReceipt','const selling=e.loot')}return a}}
 `)(p,hero);
}
const poring=()=>({def:{id:"poring",level:1,exp:1}});
test('permanent thresholds, SP, writes batched, no payout twice',async()=>{
 const h=harness();
 for(let i=0;i<10;i++)h.kill(poring());
 assert.deepEqual([h.hero.level,h.hero.jobLevel,h.W.loadout.noahSP],[1,2,1]);
 h.kill(poring());h.kill(poring());
 assert.equal(h.hero.level,2);
 await Promise.resolve();
 assert.equal(h.writes(),1);
 const receipt=p.snapshot(h.W.charExp);
 const restored=harness(h.stored());restored.restore({charExp:receipt,level:88});
 const e={progressReceipt:receipt,baseExp:180,jobExp:120};
 restored.settle(e);restored.settle(e);
 assert.deepEqual(p.progress(restored.hero),p.progress(h.hero));
 assert.equal(restored.hero.jobExp,20);
});
test('old session restores only outstanding permanent EXP once',async()=>{
 const old={savedAt:123,charExp:{level:66,base:30,job:20}};
 const h=harness();h.restore(old);await Promise.resolve();
 const r=harness(h.stored());r.restore(old);
 assert.deepEqual([r.hero.level,r.hero.exp,r.hero.jobExp],[1,30,20]);
});
test('individual caps, overflow and independent monster rank',()=>{
 const c={...character(),level:98,jobLevel:50};
 p.award(c,{base:1e9,job:45},99,50);
 assert.deepEqual([c.level,c.jobLevel,c.exp,c.jobExp],[99,50,0,0]);
 for(const [boss,k] of [['mvp',40],['mini',12],[null,3]]){
 const m=poring();m.elite=true;m.def.boss=boss;
 assert.deepEqual(p.reward(m,{mobLevels:{poring:2}}),{base:22*k,job:14*k});
 }
});
test('no practice, dead, PvP, dummy, zero reward or invented monster level',()=>{
 const h=harness();
 for(const key of ['pvp','guildWar','isSkillTest','endless']){h.W[key]=true;h.kill(poring());h.W[key]=false}
 for(const m of [{def:{}},{def:{level:1,exp:0}},{...poring(),trap:true},{...poring(),dummy:true}])h.kill(m);
 h.W.player.dead=true;h.kill(poring());assert.equal(h.hero.exp,0);
});
test('legacy experience migration preserves each fraction once',()=>{
 const c={...character(),noahCurve:undefined,exp:50,jobExp:25};
 for(let i=0;i<2;i++)p.migrate(c,()=>100,()=>100,99,50);
 assert.deepEqual([c.exp,c.jobExp],[90,25]);
});
test('server-confirmed penalty thresholds and duplicate protection',()=>{
 for(const [level,pct] of [[29,0],[30,3],[49,3],[50,5],[69,5],[70,10],[99,0]]){
 const c={...character(),level,exp:p.baseNext(level)-1,jobExp:20};
 const e={confirmed:true,sequence:1,characterId:c.id,mode:'field'};
 for(const skip of [{highDifficulty:true},{confirmed:false},{pvp:true},{collection:true},{mode:'unknown'}])assert.equal(p.confirmedLoss(c,{...e,...skip},99),0);
 assert.equal(p.confirmedLoss(c,e,99),Math.round(p.baseNext(level)*pct/100));
 assert.equal(p.confirmedLoss(c,e,99),0);assert.equal(c.jobExp,20);
 c.exp=1;p.confirmedLoss(c,{...e,sequence:2},99);assert.ok(c.exp>=0);assert.equal(c.level,level);
 }
});
test('no local growth or host level overwrite in shared game',()=>{
 assert.doesNotMatch(src,/this\.level\+\+|this\.level\+=|this\.level=e\.level|this\.pendingLevelUps\+\+|lg\*r,t.maxHp|wk-hit-runlv/);
 assert.equal(src.split('kill39(this,e)').length,3);
});
