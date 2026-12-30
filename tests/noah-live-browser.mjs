import {chromium} from "playwright";
import {spawn} from "node:child_process";
import {readFileSync,mkdirSync} from "node:fs";
import assert from "node:assert/strict";
const path="ro-survivors-frontend-2026-12-02/build/main-B5fPZH1M.js";
const server=spawn("python3",["serve_local.py","--no-browser","--port","0"]);
server.stderr.resume();const url=await new Promise((resolve,reject)=>{let output="";server.stdout.on("data",chunk=>{output+=chunk;const m=output.match(/http:\/\/127\.0\.0\.1:\d+\//);if(m)resolve(m[0]);});server.once("exit",()=>reject(Error("server exited")));setTimeout(()=>reject(Error("server timeout")),15000).unref();});
// Response-only probe; no simulated damage, loot, eligibility or save writes.
const source=readFileSync(path,"utf8")+'\nwindow.__meadowQA={town:()=>ce,game:()=>W,cell:ta,roster:()=>js().map(c=>({id:c.id,name:c.name,job:c.job,record:c.record,config:c.noahMeadowSkills,level:c.level,jobLevel:c.jobLevel})),model:()=>noahSkillModel(pc??Ht?.id),stash:()=>Pt(),saved:(id)=>Ah(id??Ht?.id??pc),char:()=>pc??Ht?.id,stage:pt,defs:Xe,savedDurable:()=>progressSaved(),armNativeDrop(){const g=W,orig=g.dropEnemyGear;const ctrl=g.noahMeadow,collect=ctrl.collectMaterials.bind(ctrl);ctrl.collectMaterials=()=>{collect(()=>0);ctrl.collectMaterials=collect};g.dropEnemyGear=function(enemy,minimum,multiplier,rolls){if(enemy.def.id==="poring"){const row=qi.poring[0],chance=ry(row.id,row.rate,false)*multiplier*2;let seed=1,draw=1;for(;seed<=200000;seed++){sw(seed);draw=ge();if(draw<chance)break;}if(seed>200000)throw Error("No legal test seed");sw(seed);console.log("SEEDED_NATIVE_DROP",JSON.stringify({seed,draw,chance,item:row.id}));g.dropEnemyGear=orig;}return orig.call(this,enemy,minimum,multiplier,rolls);};}};';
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
 await titleToRoster();await create("NinjaQA",/Mage|Mago|魔法師|法師/);await page.locator("#slots .slot.empty").first().click();await create("SwordQA",/Swordsman|劍士|Espadach/);
 console.log("ROSTER",await roster());await slot("NinjaQA").click();await wait(atTown);await shot("01-mage-town");
 await click("#town-character");
 await click("#charpanel .noah-switch");
 const town=page.locator("#noah-meadow-town-skills");
 console.log("SKILLBOOK",(await town.innerText()).slice(0,490));
 await wait(()=>[...document.querySelectorAll("#noah-meadow-town-skills img")].filter(i=>i.naturalWidth>0).length===8);
 assert.ok(await town.getByRole("button",{name:"火矢升級"}).isDisabled());
 await shot("skillbook");await click('#charpanel [data-tab="inv"]');
 assert.ok(await town.isHidden());await click("#charpanel .noah-switch");await click("#cp-back");
 await wait(()=>document.querySelector('#charpanel').classList.contains('hidden'));
 await page.evaluate(()=>{const {town,cell}=__meadowQA;town().moveTo(174.5*cell,94.5*cell)});
 await wait(()=>__meadowQA.game()?.map.name==="noah_meadow_v1"&&__meadowQA.game().state==="playing"&&!!__meadowQA.game().noahMeadow?.slots[0]?.enemy);
 console.log("FIELD",JSON.stringify(await fieldState()));await shot("04-meadow-entry");

 await page.setViewportSize({width:390,height:844});
const setup=await page.evaluate(()=>{
 const g=__meadowQA.game(),c=g.noahMeadow,k=c.kit,p=g.player,u=c.size;
 const [a,b]=c.candidates();window.fixture=[a,b];window.origin={x:p.x,y:p.y};
 c.chaseTarget=m=>({x:m.x,y:m.y});
 let dir=[[1,0],[-1,0],[0,1],[0,-1]].find(([x,y])=>g.walk.lineClear(p.x,p.y,p.x+7*u*x,p.y+7*u*y))||[1,0];
 window.place=(m,r)=>{m.x=p.x+r*u*dir[0];m.y=p.y+r*u*dir[1];m.hp=m.maxHp=500};
 place(a,7);place(b,-2);c.select(a);c.request(g.basicAttack);
 return [g.basicAttack,c.basicRange(),u,dir,g.walk.lineClear(p.x,p.y,a.x,a.y),g.inView(a.x,a.y)];
});
console.log("PASS NATIVE SETUP",setup);assert.equal(setup[1],6*setup[2]);
await page.waitForTimeout(1800);
const far=await page.evaluate(()=>window.fixture.map(m=>m.hp));console.log("PASS NATIVE FAR",far);assert.deepEqual(far,[500,500]);
await page.evaluate(()=>place(fixture[0],5));
await page.waitForTimeout(2200);
const near=await page.evaluate(()=>fixture.map(m=>m.hp));console.log("PASS NATIVE NEAR",near);assert.ok(near[0]<500);assert.equal(near[1],500);
await page.evaluate(()=>{const c=__meadowQA.game().noahMeadow;c.stop();place(fixture[0],7);c.select(fixture[0]);c.auto=true});
await page.waitForTimeout(2800);
const moved=await page.evaluate(()=>{const g=__meadowQA.game(),c=g.noahMeadow;return [Math.hypot(g.player.x-fixture[0].x,g.player.y-fixture[0].y)/c.size,fixture[0].hp]});console.log("PASS NATIVE AUTO",moved);assert.ok(moved[0]<=6&&moved[0]>4&&moved[1]<500);
assert.deepEqual(errors,[]);
}catch(e){console.log("FAIL",e.stack);console.log("STATE",await fieldState().catch(()=>null));console.log("BODY",await page.locator("body").innerText().then(s=>s.slice(0,1000)).catch(()=>null));await shot("failure").catch(()=>{});process.exitCode=1;}
finally{console.log("PAGEERRORS",errors);await browser.close();server.kill();}
