// Actual Chrome/WebGL test, isolated disposable guest saves. The probe is
// injected only by Playwright; no test state or network override ships in app.
import {chromium} from "playwright";
import {spawn} from "node:child_process";
import {readFileSync,mkdirSync} from "node:fs";
import assert from "node:assert/strict";
const path="ro-survivors-frontend-2026-12-02/build/main-B5fPZH1M.js";
const original=readFileSync(path,"utf8");
assert.equal(original.split("southGateOpening = true;").length,2);
const source=original.replace("southGateOpening = true;","southGateOpening = true; window.__routeQA.attempts++;")
 .replace('const pet = Zn(character);\n    const [source, parts', 'if(window.__routeQA.failNext){window.__routeQA.failNext=false;throw Error("QA simulated map load failure");}\n    const pet = Zn(character);\n    const [source, parts')
 +'\nwindow.__routeQA={town:()=>ce,game:()=>W,cell:ta,character:()=>pc,roster:()=>js().map(c=>({id:c.id,slot:c.slot,name:c.name,level:c.level,job:c.job,record:c.record,equipped:c.equipped,inventory:c.inventory,cards:c.cards})),attempts:0,failNext:false};';
mkdirSync("qa-screenshots",{recursive:true});
const server=spawn("python3",["serve_local.py","--no-browser","--port","0"]);
let browser,page,context,url;
try {
 url=await new Promise((resolve,reject)=>{
   let data="";server.stdout.on("data",b=>{data+=b;const m=data.match(/http:\/\/127\.0\.0\.1:\d+\//);if(m)resolve(m[0]);});
   server.once("exit",()=>reject(Error("server ended")));setTimeout(()=>reject(Error("server timeout")),15000).unref();
 });
 browser=await chromium.launch({channel:"chrome",headless:true,args:["--enable-unsafe-swiftshader","--use-angle=swiftshader"]});
 const makePage=async opts=>{
   context=await browser.newContext({locale:"zh-TW",viewport:{width:1280,height:800},serviceWorkers:"block",...opts});
   page=await context.newPage();
   page.on("pageerror",err=>console.log("PAGE_ERROR",err.message.slice(0,250)));
   page.on("console",m=>{if(m.type()==="error"&&!m.text().includes("Failed to load resource"))console.log("ERROR",m.text().slice(0,350));});
   await page.route("**/*",r=>r.request().url().startsWith(url)?r.continue():r.abort());
   await page.route("**/build/main-B5fPZH1M.js",r=>r.fulfill({contentType:"text/javascript",body:source}));
   await page.route("**/standalone-town-config.json",r=>r.fulfill({json:{}}));
   await page.route("**/standalone-party-config.json",r=>r.fulfill({json:{enabled:false}}));
 };
 const click=async id=>page.locator(id).click({timeout:20000});
 const wait=async fn=>page.waitForFunction(fn,null,{timeout:40000});
 const screenshot=async name=>page.screenshot({path:`qa-screenshots/${name}.png`});
 const state=async()=>page.evaluate(()=>{const {town,game,cell,attempts,character}=window.__routeQA||{},v=town?.()||game?.();return {map:v?.map?.name,x:v?.player.x/cell,y:v?.player.y/cell,id:character?.(),attempts,state:v?.state,hud:document.querySelector(".town-heading .ro-title")?.textContent,overlays:[...document.querySelectorAll(".overlay:not(.hidden)")].map(e=>e.id)}});
 const roster=()=>page.evaluate(()=>window.__routeQA.roster());
 const atTown=()=>window.__routeQA.town()?.map.name==="noah_harbor_v1"&&document.querySelector("#loading").classList.contains("hidden")&&document.querySelector(".town-heading .ro-title")?.textContent.includes("晨港城");
 const atRoster=()=>!document.querySelector("#charselect").classList.contains("hidden");
 const slot=name=>page.locator("#slots .slot").filter({has:page.locator(".slot-name",{hasText:name})});
 const titleToRoster=async()=>{await page.goto(url,{waitUntil:"domcontentloaded"});await wait(()=>window.__routeQA&&!document.querySelector("#sp-play").disabled);if(await page.locator("#sp-guest-tab").isVisible())await click("#sp-guest-tab");await click("#sp-play");await wait(atRoster);};
 const create=async name=>{await click("#btn-create");await page.locator("#cc-name").fill(name);await click("#cc-ok");await wait(atRoster);await slot(name).waitFor();};
 await makePage({});
 await titleToRoster();
 await create("HarborQA");
 assert.equal((await state()).attempts,0,"creation should return to explicit selection");
 await page.locator("#slots .slot.empty").first().click();
 await create("SecondQA");
 const chars=await roster(),first=chars.find(c=>c.name==="HarborQA"),second=chars.find(c=>c.name==="SecondQA");
 assert.ok(first?.id&&second?.id&&first.id!==second.id);
 assert.equal((await state()).attempts,0);
 assert.equal(await page.locator("#btn-play").isVisible(),false);
 await slot("HarborQA").focus();await page.waitForTimeout(500);
 assert.equal((await state()).attempts,0,"focus is not selection");
 await click("#btn-manage-characters");
 await slot("SecondQA").click();
 assert.equal((await state()).attempts,0,"manage mode must not enter");
 await click("#btn-rename");
 await page.locator("#rename-input").waitFor();
 await page.locator("#npc-options button").first().click();
 await click("#btn-sort");
 assert.equal((await state()).attempts,0,"rename/cancel/sort should not enter");
 await click("#btn-manage-characters");
 await screenshot("01-roster");
 const pre=await roster();
 const box=await slot("SecondQA").boundingBox();
 await page.mouse.click(box.x+box.width/2,box.y+box.height/2,{clickCount:2,delay:50});
 await wait(atTown);
 const arrival=await state();
 assert.equal(arrival.id,second.id);assert.equal(arrival.attempts,1);assert.equal(arrival.map,"noah_harbor_v1");
 assert.deepEqual(await roster(),pre,"entering town must not modify character saves");
 console.log("DIRECT_DESKTOP",arrival);await screenshot("02-harbor");
 await page.keyboard.down("w");await page.waitForTimeout(700);await page.keyboard.up("w");
 const moved=await state();assert.ok(Math.hypot(moved.x-arrival.x,moved.y-arrival.y)>.1,"real input moves town player");
 console.log("REAL_KEYBOARD_MOVEMENT",moved);await screenshot("03-moved");
 await page.evaluate(()=>{const {town,cell}=window.__routeQA;town().moveTo(174.5*cell,94.5*cell);});
 await wait(()=>window.__routeQA.game()?.map.name==="noah_meadow_v1"&&window.__routeQA.game().state==="playing");
 console.log("FIELD",await state());await screenshot("04-field");
 await page.evaluate(()=>{const {game,cell}=window.__routeQA;game().moveTo(80.5*cell,25.5*cell);});
 await wait(()=>document.querySelector("#btn-restart")?.textContent==="返回晨港城"&&document.querySelector("#btn-restart").getClientRects().length);
 console.log("SETTLED",await state());await screenshot("05-settlement");
 await click("#btn-restart");await wait(atTown);
 const returned=await state();assert.equal(returned.id,second.id);console.log("RETURN",returned);await screenshot("06-return");
 await click("#town-exit");await wait(atRoster);
 const beforeReload=await roster();
 await titleToRoster();assert.equal((await state()).attempts,0,"reload must not select a character");
 assert.deepEqual(await roster(),beforeReload,"guest roster and character progress persisted");
 // Deliberately fail the real entry adapter once, then retry from the roster.
 await page.evaluate(()=>{window.__routeQA.failNext=true;});
 await slot("HarborQA").click();
 await wait(()=>!document.querySelector("#npc-dialog").classList.contains("hidden")&&!document.querySelector("#charselect").classList.contains("hidden"));
 assert.equal((await state()).attempts,1);
 assert.deepEqual(await roster(),beforeReload,"failure must not modify progress");
 await page.locator("#npc-options button").last().click();
 await slot("HarborQA").click();await wait(atTown);
 assert.equal((await state()).id,first.id);assert.equal((await state()).attempts,2);
 console.log("RELOAD_FAILURE_RETRY",await state());await screenshot("07-retry");
 await click("#town-exit");await wait(atRoster);
 await context.close();
 // New throwaway mobile guest. No cross-context export/import: the native
 // out-of-line IndexedDB store cannot be round-tripped by Playwright.
 await makePage({hasTouch:true,isMobile:true,viewport:{width:900,height:700},deviceScaleFactor:1});
 await titleToRoster();assert.equal((await state()).attempts,0);
 await page.locator("#btn-create").tap();
 await page.locator("#cc-name").fill("TouchQA");
 await page.locator("#cc-ok").tap();
 await wait(atRoster);await slot("TouchQA").waitFor();
 const touchChar=(await roster()).find(c=>c.name==="TouchQA");
 assert.ok(touchChar?.id);assert.equal((await state()).attempts,0);
 await titleToRoster();assert.equal((await state()).attempts,0);
 assert.equal((await roster()).find(c=>c.name==="TouchQA").id,touchChar.id);
 await slot("TouchQA").tap();await wait(atTown);
 assert.equal((await state()).id,touchChar.id);assert.equal((await state()).attempts,1);
 console.log("DIRECT_TOUCH",await state());await screenshot("08-touch");
 console.log("PASS direct entry, management safety, double click, actual movement, return, persistence, failure retry, touch");
} catch(e) {
 if(page){console.log("DIAG",await page.evaluate(()=>{const {town,game,cell,attempts,character}=window.__routeQA||{},v=town?.()||game?.();return {map:v?.map?.name,x:v?.player.x/cell,y:v?.player.y/cell,id:character?.(),attempts,state:v?.state,overlays:[...document.querySelectorAll(".overlay:not(.hidden)")].map(e=>e.id),visible:document.body.innerText.slice(0,450)}}).catch(()=>null));await page.screenshot({path:"qa-screenshots/failure.png"}).catch(()=>{});}
 throw e;
} finally {await browser?.close();server.kill();}
