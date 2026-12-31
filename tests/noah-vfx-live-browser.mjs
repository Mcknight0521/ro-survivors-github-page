import {chromium} from "playwright";
import {spawn} from "node:child_process";
import {readFileSync,mkdirSync} from "node:fs";
import assert from "node:assert/strict";
const server=spawn("python3",["serve_local.py","--no-browser","--port","0"]);
server.stderr.resume();const url=await new Promise((resolve,reject)=>{let out="";server.stdout.on("data",ch=>{out+=ch;const m=out.match(/http:\/\/127\.0\.0\.1:\d+\//);if(m)resolve(m[0]);});server.once("exit",()=>reject(Error("server exited")));setTimeout(()=>reject(Error("server timeout")),15000).unref()});
const src=readFileSync("ro-survivors-frontend-2026-12-02/build/main-B5fPZH1M.js","utf8")+'\nwindow.__noahFxQA={game:()=>W,town:()=>ce};';
mkdirSync("qa-vfx-evidence",{recursive:true});
const browser=await chromium.launch({channel:"chrome",headless:true,args:["--no-sandbox","--enable-unsafe-swiftshader","--use-angle=swiftshader","--disable-dev-shm-usage"]});
const errors=[];
async function newPage(viewport={width:390,height:844}){
 const context=await browser.newContext({locale:"zh-TW",viewport,serviceWorkers:"block"}),page=await context.newPage();
 page.on("pageerror",e=>{errors.push(e.message);console.log("PAGEERROR",e.message)});
 await page.route("**/*",r=>r.request().url().startsWith(url)?r.continue():r.abort());
 await page.route("**/build/main-B5fPZH1M.js*",r=>r.fulfill({contentType:"text/javascript",body:src}));
 await page.route("**/standalone-town-config.json",r=>r.fulfill({json:{}}));await page.route("**/standalone-party-config.json",r=>r.fulfill({json:{enabled:false}}));
 return {page,context}
}
const take=async(p,name)=>p.screenshot({path:"qa-vfx-evidence/"+name+".png"});
async function actual(job,name){
 const {page:p,context}=await newPage();const wait=fn=>p.waitForFunction(fn,null,{timeout:40000}),click=q=>p.locator(q).click({timeout:20000});let assets=[];p.on("response",r=>{if(r.url().includes("spiral04-atlas.png"))assets.push(r.status())});
 const slot=p.locator("#slots .slot").filter({has:p.locator(".slot-name",{hasText:name})});
 await p.goto(url,{waitUntil:"domcontentloaded"});await wait(()=>window.__noahFxQA&&!document.querySelector("#sp-play").disabled);if(await p.locator("#sp-guest-tab").isVisible())await click("#sp-guest-tab");await click("#sp-play");await wait(()=>!document.querySelector("#charselect").classList.contains("hidden"));
 await click("#btn-create");await p.locator("#cc-jobs button").filter({hasText:job}).click();await p.locator("#cc-name").fill(name);await click("#cc-ok");await slot.waitFor();await slot.click();await wait(()=>__noahFxQA.town()?.map.name==="noah_harbor_v1"&&document.querySelector("#loading").classList.contains("hidden"));await click("#town-training");await wait(()=>__noahFxQA.game()?.noahMeadow?.kit&&__noahFxQA.game().state==="playing");
 const cast=name=>p.locator("#noah-meadow-combat .skill-slot").filter({hasText:name}).click();
 const pixelCount=()=>p.evaluate(()=>{const c=[...document.querySelectorAll("canvas")].find(c=>c.style.position==="fixed"&&c.style.zIndex==="4");const a=c.getContext("2d").getImageData(0,0,c.width,c.height).data;let count=0;for(let i=3;i<a.length;i+=4)if(a[i]>32)count++;return count});
 if(job==="劍士"){
  await cast("防禦姿態");await wait(()=>__noahFxQA.game().noahMeadow.kit.guard>__noahFxQA.game().time);await p.waitForTimeout(170);assert(await pixelCount()>25);await take(p,"actual-guard");
  await wait(()=>__noahFxQA.game().noahMeadow.kit.guard<=__noahFxQA.game().time);
  await p.evaluate(()=>{const k=__noahFxQA.game().noahMeadow.kit;k.mp=k.max});await cast("旋風斬");await wait(()=>__noahFxQA.game().noahMeadow.kit.spin);await p.waitForTimeout(120);assert(await pixelCount()>25);await take(p,"actual-new-spin");
  const pair=await p.evaluate(()=>{const k=__noahFxQA.game().noahMeadow.kit,s=()=>[k.mp,k.next,k.paid,k.spin,k.ready.size,k.g.player.x,k.g.player.y],before=s();[...document.querySelectorAll("#noah-meadow-combat button")].find(b=>b.textContent==="旋風斬：原創").click();return [before,s()]});assert.deepEqual(pair[0],pair[1]);await p.getByRole("button",{name:"旋風斬：官方",exact:true}).waitFor();await p.waitForTimeout(150);assert(await pixelCount()>25);assert(assets.some(x=>x===200||x===304));await take(p,"actual-official-spin");
  await cast("旋風斬");await wait(()=>!__noahFxQA.game().noahMeadow.kit.spin);console.log("PASS actual guard, new/official spin, unchanged switch snapshot, stop");
 }else{
  await cast("魔力衣");await wait(()=>__noahFxQA.game().noahMeadow.kit.ward>__noahFxQA.game().time);await p.waitForTimeout(160);assert(await pixelCount()>25);await take(p,"actual-ward");
  const reaction=await p.evaluate(()=>{const k=__noahFxQA.game().noahMeadow.kit;k.mp=Math.max(k.mp,10);const mp=k.mp,damage=k.splitWardDamage(10);return [damage,mp-k.mp,k.effects.some(e=>e.react&&e.n===11)]});
  assert.deepEqual(reaction,[2,8,true]);await p.waitForTimeout(150);await take(p,"actual-ward-reaction");console.log("PASS actual ward with real split, MP -8, HP damage 2, response event");
 }
 assert.equal(await p.locator("[data-flask]").count(),2);await context.close();
}
try{
 const {page:p,context}=await newPage({width:1180,height:1100});await p.goto(url+"noah-skill-vfx-preview.html");await p.waitForFunction(()=>document.querySelectorAll("canvas").length===24);
 await p.waitForTimeout(200);const samples=await p.evaluate(()=>Array.from(document.querySelectorAll("canvas"),c=>c.toDataURL()));await p.waitForTimeout(300);const changed=await p.evaluate(before=>Array.from(document.querySelectorAll("canvas"),(c,i)=>c.toDataURL()!==before[i]).filter(Boolean).length,samples);assert(changed>=20,"visible animated cards "+changed);
 await p.locator("#pause").click();await p.waitForTimeout(130);const frozen=await p.evaluate(()=>Array.from(document.querySelectorAll("canvas"),c=>c.toDataURL()));await p.waitForTimeout(130);assert.deepEqual(await p.evaluate(()=>Array.from(document.querySelectorAll("canvas"),c=>c.toDataURL())),frozen);await p.locator("#pause").click();
 await take(p,"all-24");await p.locator("#mult").selectOption("4");await p.setViewportSize({width:390,height:844});assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);await take(p,"mobile-preview");await context.close();
 console.log("PASS 24 skill animation preview; pause, 400% area, mobile layout");
 await actual("劍士","FXGuardQA");await actual("法師","FXWardQA");assert.deepEqual(errors,[]);
}finally{await browser.close();server.kill()}
