import {chromium} from "playwright";
import {spawn} from "node:child_process";
import {readFileSync,mkdirSync} from "node:fs";
import assert from "node:assert/strict";
const path="ro-survivors-frontend-2026-12-02/build/main-B5fPZH1M.js";
const server=spawn("python3",["serve_local.py","--no-browser","--port","0"]);
server.stderr.resume();const url=await new Promise((resolve,reject)=>{let output="";server.stdout.on("data",chunk=>{output+=chunk;const m=output.match(/http:\/\/127\.0\.0\.1:\d+\//);if(m)resolve(m[0]);});server.once("exit",()=>reject(Error("server exited")));setTimeout(()=>reject(Error("server timeout")),15000).unref();});
// Response-only probe; no simulated damage, loot, eligibility or save writes.
const source=readFileSync(path,"utf8").replace("let i=o?1:this.damageMultiplier()", "window.observedBase=t;let i=o?1:this.damageMultiplier()")+'\nwindow.__meadowQA={audit:()=>{const c=BI({...js()[0],talents:{old:1},noahMeadowTalents:{v:1},noahMeadowSkills:{v:2,pages:[{bindings:{KeyQ:"bash",KeyW:"noah_lv1_20"},autoSkills:["bash","noah_lv1_20"],levels:{bash:4,noah_rank_40:1}}]}});return [c.talents,c.noahMeadowTalents??null,c.noahMeadowSkills.pages[0].bindings,c.noahMeadowSkills.pages[0].autoSkills]},seed:()=>{const c=js()[0];c.noahMaterials={jellopy:38,wing:3,mucus:4,apple:1};io(c);return progressSaved()},noahEffective,noahFactor,legacy:()=>{jw(xa(Cw),Tn().map(c=>({...c,noahSix:false})));jw(xa(Ir),{...Pt(),kafra:888,noahSix:false});return progressSaved()},town:()=>ce,game:()=>W,cell:ta,roster:()=>js().map(c=>({id:c.id,name:c.name,job:c.job,record:c.record,config:c.noahMeadowSkills,level:c.level,jobLevel:c.jobLevel})),model:()=>noahSkillModel(pc??Ht?.id),stash:()=>Pt(),saved:(id)=>Ah(id??Ht?.id??pc),char:()=>pc??Ht?.id,stage:pt,defs:Xe,savedDurable:()=>progressSaved(),armNativeDrop(){const g=W,orig=g.dropEnemyGear;const ctrl=g.noahMeadow,collect=ctrl.collectMaterials.bind(ctrl);ctrl.collectMaterials=()=>{collect(()=>0);ctrl.collectMaterials=collect};g.dropEnemyGear=function(enemy,minimum,multiplier,rolls){if(enemy.def.id==="poring"){const row=qi.poring[0],chance=ry(row.id,row.rate,false)*multiplier*2;let seed=1,draw=1;for(;seed<=200000;seed++){sw(seed);draw=ge();if(draw<chance)break;}if(seed>200000)throw Error("No legal test seed");sw(seed);console.log("SEEDED_NATIVE_DROP",JSON.stringify({seed,draw,chance,item:row.id}));g.dropEnemyGear=orig;}return orig.call(this,enemy,minimum,multiplier,rolls);};}};';
mkdirSync("qa-meadow-evidence",{recursive:true});
const browser=await chromium.launch({channel:"chrome",headless:true,args:["--no-sandbox","--enable-unsafe-swiftshader","--use-angle=swiftshader","--disable-dev-shm-usage"]});
const context=await browser.newContext({locale:"zh-TW",viewport:{width:1280,height:800},serviceWorkers:"block"});
const page=await context.newPage();const errors=[];
page.on("pageerror",e=>{errors.push(e.message);console.log("PAGEERROR",e.message.slice(0,300));});
page.on("console",m=>{if(m.text().startsWith("SEEDED_NATIVE_DROP"))console.log(m.text());if(m.type()==="error"&&!m.text().includes("Failed to load resource"))console.log("CONSOLE",m.text().slice(0,400));});
await page.route("**/*",r=>r.request().url().startsWith(url)?r.continue():r.abort());
await page.route("**/build/main-B5fPZH1M.js*",r=>r.fulfill({contentType:"text/javascript",body:source}));
await page.route("**/standalone-town-config.json",r=>r.fulfill({json:{}}));
await page.route("**/standalone-party-config.json",r=>r.fulfill({json:{enabled:false}}));
const wait=fn=>page.waitForFunction(fn,null,{timeout:40000});
const shot=name=>page.screenshot({path:"qa-meadow-evidence/"+name+".png"});
const click=q=>page.locator(q).click({timeout:20000});
const roster=()=>page.evaluate(()=>__meadowQA.roster());
const atTown=()=>__meadowQA.town()?.map.name==="noah_harbor_v1"&&document.querySelector("#loading").classList.contains("hidden");
const atRoster=()=>!document.querySelector("#charselect").classList.contains("hidden");
const slot=name=>page.locator("#slots .slot").filter({has:page.locator(".slot-name",{hasText:name})});
const titleToRoster=async()=>{await page.goto(url,{waitUntil:"domcontentloaded"});await wait(()=>window.__meadowQA&&!document.querySelector("#sp-play").disabled);if(await page.locator("#sp-guest-tab").isVisible())await click("#sp-guest-tab");await click("#sp-play");await wait(atRoster);};
const create=async(name,job)=>{await click("#btn-create");console.log("JOBS",await page.locator("#cc-jobs button").allTextContents());if(job)await page.locator("#cc-jobs button").filter({hasText:job}).click();await page.locator("#cc-name").fill(name);await click("#cc-ok");await wait(atRoster);await slot(name).waitFor();};
const fieldState=()=>page.evaluate(()=>{const g=__meadowQA.game();return g&&{state:g.state,player:[g.player.x,g.player.y],hp:g.hp,level:g.level,kills:g.kills,time:g.time,wave:g.waveTime,skills:g.weapons.map(w=>({id:w.id,lv:w.level,rank:w.rank,casts:w.casts,casting:!!w.casting})),enemies:g.enemies.filter(e=>!e.dead).map(e=>({id:e.def.id,hp:e.hp,max:e.maxHp,damage:e.damage,gem:e.gemMult,x:e.x,y:e.y})),loot:g.runLoot,cards:g.runCards,eggs:g.runEggs,base:g.charExp?.base,job:g.charExp?.job,pickups:g.pickups.filter(p=>!p.dead).map(p=>({kind:p.kind,x:p.x,y:p.y,ref:p.ref})),mode:g.noahMeadow?.auto};});
try{
await titleToRoster();await create("TrainQA",/劍士/);await slot("TrainQA").click();await wait(atTown);await page.setViewportSize({width:390,height:844});
await click("#town-training");await wait(()=>__meadowQA.game()?.noahMeadow?.kit&&__meadowQA.game().enemies.some(e=>!e.dead));
console.log("TRAIN fixture",await page.evaluate(()=>{
const g=__meadowQA.game(),c=g.noahMeadow,p=g.player,k=c.kit,t=c.candidates()[0];window.hits=[];window.foe=t;
const hit=g.damageEnemy;g.damageEnemy=function(m,v,s){const before=m.hp,r=hit.call(this,m,v,s);if(m===t&&m.hp<before)hits.push([s.src,window.observedBase,before-m.hp,g.time,k.mp]);return r};
window.setup=()=>{c.stop();const r=k.reach()+c.size*2;const dir=[[1,0],[-1,0],[0,1],[0,-1]].find(([a,b])=>g.walk.lineClear(p.x,p.y,p.x+r*a,p.y+r*b)&&g.inView(p.x+r*a,p.y+r*b));t.x=p.x+dir[0]*r;t.y=p.y+dir[1]*r;t.hp=t.maxHp=10000;c.select(t);return [r,k.reach(),g.basicAttack,g.stats.atk,g.weapons[0].hitDamage(g)]};return setup()
}));
const press=label=>page.locator('#noah-meadow-combat button').filter({hasText:label}).first().click({timeout:7000});
await press('重擊');await wait(()=>hits.some(h=>h[0]==='noah_lv1_0'));
await page.evaluate(()=>setup());await press('普攻');await wait(()=>hits.some(h=>h[0]===__meadowQA.game().basicAttack));
await press('旋風斬');await wait(()=>hits.filter(h=>h[0]==='noah_lv1_1').length>=2);
const data=await page.evaluate(()=>({hits,auto:__meadowQA.game().noahMeadow.auto,basic:__meadowQA.game().basicAttack}));console.log("TRAIN",JSON.stringify(data));assert.equal(data.auto,false);assert.equal(data.hits.find(h=>h[0]===data.basic)[1],await page.evaluate(()=>__meadowQA.game().stats.atk));const get=id=>data.hits.find(h=>h[0]===id)[1],base=get(data.basic);assert.ok(Math.abs(get("noah_lv1_0")/base-1.1)<1e-6);assert.ok(Math.abs(get("noah_lv1_1")/base-.7)<1e-6);
await shot("manual");assert.deepEqual(errors,[]);console.log("PASS NATIVE");
}catch(e){console.log("FAIL",e.message,await page.evaluate(()=>JSON.stringify([window.hits?.slice(0,4),window.__meadowQA?.game()?.noahMeadow?.kit?.message])));throw e}finally{await browser.close();server.kill()}