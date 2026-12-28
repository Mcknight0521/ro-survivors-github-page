import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const path="ro-survivors-frontend-2026-12-02/build/main-B5fPZH1M.js";
const src=readFileSync(path,"utf8");
const server=spawn("python3",["serve_local.py","--no-browser","--port","0"]);
let browser,page;
try {
 const url=await new Promise((resolve,reject)=>{
   let data="";server.stdout.on("data",b=>{data+=b;const m=data.match(/http:\/\/127\.0\.0\.1:\d+\//);if(m)resolve(m[0]);});
   server.once("exit",()=>reject(Error("server ended")));setTimeout(()=>reject(Error("server timeout")),15000).unref();
 });
 browser=await chromium.launch({channel:"chrome",headless:true,args:["--enable-unsafe-swiftshader","--use-angle=swiftshader"]});
 page=await browser.newPage({locale:"zh-TW",viewport:{width:1280,height:800},serviceWorkers:"block"});
 page.on("pageerror",err=>console.log("PAGE_ERROR",err.message.slice(0,200),err.stack?.slice(0,450)));
 page.on("console",m=>{if(m.type()==="error"&&!m.text().includes("Failed to load resource"))console.log("ERROR",m.text().slice(0,350));});
 // Restrict fixture to the checked-out game and a throwaway guest profile.
 await page.route("**/*",r=>r.request().url().startsWith(url)?r.continue():r.abort());
 await page.route("**/build/main-B5fPZH1M.js",r=>r.fulfill({contentType:"text/javascript",body:src+'\nwindow.__routeQA={town:()=>ce,game:()=>W,cell:ta};'}));
 await page.route("**/standalone-town-config.json",r=>r.fulfill({json:{}}));
 await page.route("**/standalone-party-config.json",r=>r.fulfill({json:{enabled:false}}));
 const click=async id=>page.locator(id).click({timeout:20000});
 const wait=async fn=>page.waitForFunction(fn,null,{timeout:40000});
 const state=async()=>page.evaluate(()=>{const {town,game,cell}=window.__routeQA||{},v=town?.()||game?.();return {name:v?.map?.name,x:v?.player.x/cell,y:v?.player.y/cell,state:v?.state,hud:document.querySelector(".town-heading .ro-title")?.textContent,overlays:[...document.querySelectorAll(".overlay:not(.hidden)")].map(e=>e.id),visible:document.body.innerText.slice(0,155)}});
 await page.goto(url,{waitUntil:"domcontentloaded"});
 await wait(()=>window.__routeQA&&!document.querySelector("#sp-play").disabled);
 if(await page.locator("#sp-guest-tab").isVisible())await click("#sp-guest-tab");
 await click("#sp-play");await click("#btn-create");await page.locator("#cc-name").fill("HarborQA");await click("#cc-ok");
 await wait(()=>!document.querySelector("#btn-play").disabled);
 console.log("PRIMARY",await page.locator("#btn-play").innerText());
 assert.match(await page.locator("#btn-play").innerText(),/晨港城/);
 await click("#btn-play");
 const atTown=()=>window.__routeQA.town()?.map.name==="noah_harbor_v1"&&document.querySelector("#loading").classList.contains("hidden")&&document.querySelector(".town-heading .ro-title")?.textContent.includes("晨港城");
 await wait(atTown);
 console.log("HARBOR",await state());
 assert.equal(await page.locator("#lobby-place").isVisible(),false);
 await page.evaluate(()=>{const {town,cell}=window.__routeQA;town().moveTo(174.5*cell,94.5*cell);});
 await wait(()=>window.__routeQA.game()?.map.name==="noah_meadow_v1"&&window.__routeQA.game().state==="playing");
 console.log("FIELD",await state());
 await page.evaluate(()=>{const {game,cell}=window.__routeQA;game().moveTo(80.5*cell,25.5*cell);});
 await wait(()=>document.querySelector("#btn-restart")?.textContent==="返回晨港城"&&document.querySelector("#btn-restart").getClientRects().length);
 console.log("SETTLED",await state());
 await click("#btn-restart");await wait(atTown);
 console.log("RETURN",await state());
 await click("#town-exit");await wait(()=>document.querySelector("#btn-play").getClientRects().length);
 console.log("EXIT PASS");
} catch(e) {
 if(page)console.log("DIAG",await page.evaluate(()=>{const {town,game,cell}=window.__routeQA||{},v=town?.()||game?.();return {map:v?.map?.name,x:v?.player.x/cell,y:v?.player.y/cell,state:v?.state,overlays:[...document.querySelectorAll(".overlay:not(.hidden)")].map(e=>e.id),visible:document.body.innerText.slice(0,375)}}).catch(()=>null));
 throw e;
} finally {await browser?.close();server.kill();}
