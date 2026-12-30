import {chromium} from "playwright";
import {spawn} from "node:child_process";
import {readFileSync,mkdirSync} from "node:fs";
import assert from "node:assert/strict";
const path="ro-survivors-frontend-2026-12-02/build/main-B5fPZH1M.js";
const server=spawn("python3",["serve_local.py","--no-browser","--port","0"]);
server.stderr.resume();const url=await new Promise((resolve,reject)=>{let output="";server.stdout.on("data",chunk=>{output+=chunk;const m=output.match(/http:\/\/127\.0\.0\.1:\d+\//);if(m)resolve(m[0]);});server.once("exit",()=>reject(Error("server exited")));setTimeout(()=>reject(Error("server timeout")),15000).unref();});
// Response-only probe; no simulated damage, loot, eligibility or save writes.
const source=readFileSync(path,"utf8")+'\nwindow.__meadowQA={noahEffective,noahFactor,legacy:()=>{jw(xa(Cw),Tn().map(c=>({...c,noahSix:false})));jw(xa(Ir),{...Pt(),kafra:888,noahSix:false});return progressSaved()},town:()=>ce,game:()=>W,cell:ta,roster:()=>js().map(c=>({id:c.id,name:c.name,job:c.job,record:c.record,config:c.noahMeadowSkills,level:c.level,jobLevel:c.jobLevel})),model:()=>noahSkillModel(pc??Ht?.id),stash:()=>Pt(),saved:(id)=>Ah(id??Ht?.id??pc),char:()=>pc??Ht?.id,stage:pt,defs:Xe,savedDurable:()=>progressSaved(),armNativeDrop(){const g=W,orig=g.dropEnemyGear;const ctrl=g.noahMeadow,collect=ctrl.collectMaterials.bind(ctrl);ctrl.collectMaterials=()=>{collect(()=>0);ctrl.collectMaterials=collect};g.dropEnemyGear=function(enemy,minimum,multiplier,rolls){if(enemy.def.id==="poring"){const row=qi.poring[0],chance=ry(row.id,row.rate,false)*multiplier*2;let seed=1,draw=1;for(;seed<=200000;seed++){sw(seed);draw=ge();if(draw<chance)break;}if(seed>200000)throw Error("No legal test seed");sw(seed);console.log("SEEDED_NATIVE_DROP",JSON.stringify({seed,draw,chance,item:row.id}));g.dropEnemyGear=orig;}return orig.call(this,enemy,minimum,multiplier,rolls);};}};';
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
await titleToRoster();await create("OldQA",/法師/);
assert.ok(await page.evaluate(()=>__meadowQA.legacy()));
let resets=0;page.on("dialog",async d=>{console.log("RESET",d.message());resets++;await d.accept()});
await titleToRoster();assert.equal(resets,1);assert.equal((await roster()).length,0);assert.equal(await page.evaluate(()=>__meadowQA.stash().kafra),0);
await create("NewQA",/格鬥家/);assert.equal((await roster())[0].job,"taekwon");
await titleToRoster();assert.equal(resets,1);assert.equal((await roster())[0].name,"NewQA");
await page.locator("#slots .slot.empty").first().click();await create("SwordQA",/劍士/);
await slot("SwordQA").click();await wait(atTown);await click("#town-character");await click('#charpanel [data-tab="stats"]');
const read=()=>page.evaluate(()=>({row:document.querySelector("#cp-prim").innerText.slice(0,110),desc:document.querySelector("#cp-prim .prim-row").title,hp:document.querySelector("#cp-derived").innerText.slice(0,155),body:document.querySelector("#cp-tab-stats").innerText.slice(-340)}));
console.log("READ1",JSON.stringify(await read()));await click('#cp-prim [data-s="str"][data-d="1"]');console.log("READ2",JSON.stringify(await read()));await click('#cp-back');
 await page.evaluate(()=>{const {town,cell}=__meadowQA;town().moveTo(174.5*cell,94.5*cell)});
 await wait(()=>__meadowQA.game()?.map.name==="noah_meadow_v1"&&__meadowQA.game().state==="playing"&&!!__meadowQA.game().noahMeadow?.slots[0]?.enemy);
const check=await page.evaluate(()=>{
 const {noahFactor:f,noahEffective:e,game}=__meadowQA,g=game(),k=g.noahMeadow.kit;
 k.cast(1);
 return [Math.round(e(200)*100),Math.round(10000*f({def:2000},{physicalPen:2},"physical")),Math.round(10000*f({elementResist:1},{elementPen:.9},"fire")),g.stats.ext.noahVIT,k.spin,g.stats.maxHp]
});console.log("FORMULAS",check);assert.deepEqual(check.slice(0,3),[16931,24000,11500]);assert.ok(check[3]>0&&check[4]&&check[5]>0);
await shot("spin1");await page.waitForTimeout(310);await shot("spin2");assert.ok(await page.evaluate(()=>__meadowQA.game().noahMeadow.kit.spin));assert.deepEqual(errors,[]);console.log("PASS NATIVE six");
}finally{await browser.close();server.kill()}
