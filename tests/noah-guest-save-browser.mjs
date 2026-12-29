// Real mobile-emulated Chrome and IndexedDB; all data and request paths isolated.
// Test-only contention/abort injection never enters the shipped implementation.
import {chromium} from "playwright";
import {spawn} from "node:child_process";
import {readFileSync,mkdirSync} from "node:fs";
import assert from "node:assert/strict";
const main="ro-survivors-frontend-2026-12-02/build/main-B5fPZH1M.js";
const candidate=readFileSync(main,"utf8");
const baseline=process.env.NOAH_GUEST_BASE_FILE&&readFileSync(process.env.NOAH_GUEST_BASE_FILE,"utf8");
const server=spawn("python3",["serve_local.py","--no-browser","--port","0"]);
mkdirSync("qa-guest-save",{recursive:true});
let browser,url;
const opt={timeout:40000};
try{
  url=await new Promise((resolve,reject)=>{
    let data="";server.stdout.on("data",b=>{data+=b;const m=data.match(/http:\/\/127\.0\.0\.1:\d+\//);if(m)resolve(m[0]);});
    server.once("exit",()=>reject(Error("server ended")));setTimeout(()=>reject(Error("server timeout")),15000).unref();
  });
  browser=await chromium.launch({channel:"chrome",headless:true,args:["--enable-unsafe-swiftshader","--use-angle=swiftshader"]});
  async function setup(source,label){
    const context=await browser.newContext({locale:"zh-TW",hasTouch:true,isMobile:true,viewport:{width:900,height:700},deviceScaleFactor:1,serviceWorkers:"block"});
    await context.addInitScript(()=>{
      const txn=IDBDatabase.prototype.transaction,put=IDBObjectStore.prototype.put;
      window.__saveProbe={writes:0,fail:false,failures:0};
      IDBDatabase.prototype.transaction=function(names,mode,...rest){
        if(this.name==="ro-survivors.progress.v1"&&mode==="readwrite")window.__saveProbe.writes++;
        return txn.call(this,names,mode,...rest);
      };
      IDBObjectStore.prototype.put=function(value,key){
        if(window.__saveProbe.fail&&this.name==="progress"&&typeof key==="string"&&key.endsWith("ro-survivors.characters.v1")){
          window.__saveProbe.fail=false;window.__saveProbe.failures++;
          throw new DOMException("QA: one local write fails","QuotaExceededError");
        }
        return put.call(this,value,key);
      };
    });
    await context.route("**/*",r=>r.request().url().startsWith(url)?r.continue():r.abort());
    await context.route("**/build/main-B5fPZH1M.js",r=>r.fulfill({contentType:"text/javascript",body:source+'\nwindow.__guestSaveQA={raw:()=>Tn(),stash:()=>Pt()};'}));
    await context.route("**/standalone-town-config.json",r=>r.fulfill({json:{}}));
    await context.route("**/standalone-party-config.json",r=>r.fulfill({json:{enabled:false}}));
    await context.route("**/__guest_qa_lock",r=>r.fulfill({contentType:"text/html",body:"<!doctype html><title>Isolated QA lock</title>"}));
    const page=await context.newPage();
    page.on("pageerror",e=>console.log(label,"PAGEERROR",e.message));
    page.on("console",m=>{if(m.type()==="error"&&/Persist (local progress|guest creation)/.test(m.text()))console.log(label,"STORAGE",m.text())});
    const tap=sel=>page.locator(sel).tap(opt);
    const rosterVisible=()=>!document.querySelector("#charselect").classList.contains("hidden");
    async function enterRoster(){
      await page.waitForFunction(()=>window.__guestSaveQA&&!document.querySelector("#sp-play").disabled,null,opt);
      if(await page.locator("#sp-guest-tab").isVisible())await tap("#sp-guest-tab");
      await tap("#sp-play");await page.waitForFunction(rosterVisible,null,opt);
    }
    await page.goto(url,{waitUntil:"domcontentloaded"});await enterRoster();
    const snapshot=()=>page.evaluate(()=>({characters:window.__guestSaveQA.raw(),stash:window.__guestSaveQA.stash()}));
    // Reload as a microtask on the first visible completed roster. No arbitrary
    // save delay, no polling for the durable copy before the reload itself.
    async function armReload(name){
      await page.evaluate(name=>{
        sessionStorage.removeItem("noah-guest-qa-completion");
        const observer=new MutationObserver(()=>{
          const node=document.querySelector("#charselect");
          if(node.classList.contains("hidden")||![...node.querySelectorAll(".slot-name")].some(e=>e.textContent===name))return;
          observer.disconnect();
          sessionStorage.setItem("noah-guest-qa-completion",JSON.stringify({characters:window.__guestSaveQA.raw(),stash:window.__guestSaveQA.stash()}));
          location.reload();
        });
        observer.observe(document.querySelector("#charselect"),{attributes:true,childList:true,subtree:true,characterData:true});
      },name);
    }
    const navigated=()=>page.waitForEvent("framenavigated",{predicate:f=>f===page.mainFrame()&&f.url()===url,timeout:40000});
    async function verify(name,previous,expectedId){
      await enterRoster();
      const result=await snapshot(),shown=await page.evaluate(()=>JSON.parse(sessionStorage.getItem("noah-guest-qa-completion")));
      assert.ok(shown,"completion was observed before reload");
      const found=result.characters.filter(c=>c.name===name);
      assert.equal(found.length,1,name+" must exist exactly once");
      assert.equal(found[0].id,expectedId??shown.characters.find(c=>c.name===name)?.id);
      assert.deepEqual(result,shown,"entire displayed save must survive immediate reload");
      assert.equal(result.characters.length,previous.characters.length+1);
      for(const old of previous.characters)assert.deepEqual(result.characters.find(c=>c.id===old.id),old,"existing character changed");
      assert.equal(new Set(result.characters.map(c=>c.id)).size,result.characters.length);
      assert.equal(new Set(result.characters.map(c=>c.slot)).size,result.characters.length);
      for(const item of previous.stash.inventory)assert.deepEqual(result.stash.inventory.find(x=>x.uid===item.uid),item,"existing item changed");
      assert.equal(new Set(result.stash.inventory.map(x=>x.uid)).size,result.stash.inventory.length);
      assert.ok(found[0].starterGiven&&Object.values(found[0].equipped).every(uid=>!uid||result.stash.inventory.some(x=>x.uid===uid)));
      console.log("IMMEDIATE_RELOAD_PASS",name,found[0].id,"characters",result.characters.length,"items",result.stash.inventory.length);
      return result;
    }
    async function openCreate(name){
      if((await snapshot()).characters.length)await page.locator("#slots .slot.empty").first().tap(opt);
      await tap("#btn-create");await page.locator("#cc-name").fill(name);
    }
    // Separate same-origin page holds a real overlapping IDB write transaction.
    // Game-page navigation cannot release it.
    async function holdLock(){
      const lock=await context.newPage();await lock.goto(url+"__guest_qa_lock");
      await lock.evaluate(()=>new Promise((resolve,reject)=>{
        const request=indexedDB.open("ro-survivors.progress.v1",1);
        request.onerror=()=>reject(request.error);
        request.onsuccess=()=>{
          const db=request.result,tx=db.transaction("progress","readwrite");
          window.__qaLock={release:false,finished:false};
          tx.oncomplete=()=>{window.__qaLock.finished=true;db.close()};
          tx.onabort=()=>reject(tx.error);
          const store=tx.objectStore("progress");
          function next(){const r=store.get("");r.onsuccess=()=>{resolve();if(!window.__qaLock.release)next()};}
          next();
        };
      }));
      return async()=>{await lock.evaluate(()=>{window.__qaLock.release=true});await lock.waitForFunction(()=>window.__qaLock.finished,null,opt);await lock.close()};
    }
    const disk=()=>page.evaluate(()=>new Promise((resolve,reject)=>{
      const req=indexedDB.open("ro-survivors.progress.v1",1);
      req.onerror=()=>reject(req.error);req.onsuccess=()=>{
        const db=req.result,tx=db.transaction("progress","readonly"),st=tx.objectStore("progress"),k=st.getAllKeys(),v=st.getAll();
        tx.oncomplete=()=>{db.close();resolve(Object.fromEntries(k.result.map((key,i)=>[key,v.result[i]])))};
        tx.onabort=()=>reject(tx.error);
      };
    }));
    return {context,page,snapshot,tap,openCreate,armReload,navigated,verify,holdLock,enterRoster,disk};
  }
  if(baseline){
    const f=await setup(baseline,"BASELINE");await f.openCreate("OldRaceQA");
    const release=await f.holdLock();await f.armReload("OldRaceQA");
    const nav=f.navigated();await f.tap("#cc-ok");await nav;
    console.log("BASELINE_PREMATURE_COMPLETION_CONFIRMED");
    await release();await f.enterRoster();
    const after=await f.snapshot(),found=after.characters.find(c=>c.name==="OldRaceQA");
    console.log("BASELINE_AFTER_IMMEDIATE_RELOAD",JSON.stringify({present:!!found,count:after.characters.length}));
    await f.context.close();
  }
  const f=await setup(candidate,"CANDIDATE"),p=f.page;
  let before=await f.snapshot();
  await f.openCreate("LockQA");const release=await f.holdLock();
  await f.armReload("LockQA");let nav=f.navigated();
  const initialWrites=await p.evaluate(()=>window.__saveProbe.writes);
  await f.tap("#cc-ok");
  await p.waitForFunction(n=>window.__saveProbe.writes>n,initialWrites,opt);
  const state=await p.evaluate(()=>({creator:!document.querySelector("#charcreate").classList.contains("hidden"),roster:!document.querySelector("#charselect").classList.contains("hidden"),ok:document.querySelector("#cc-ok").disabled,raw:window.__guestSaveQA.raw()}));
  assert.ok(state.creator&&!state.roster&&state.ok,"must not announce completion while real transaction blocked");
  const lockedId=state.raw.find(c=>c.name==="LockQA")?.id;assert.ok(lockedId);
  await p.screenshot({path:"qa-guest-save/01-waiting-for-transaction.png"});
  console.log("LOCK_GATE_PASS",lockedId);
  await release();await nav;before=await f.verify("LockQA",before,lockedId);
  for(const name of ["NormalQA","Normal2QA"]){
    await f.openCreate(name);await f.armReload(name);nav=f.navigated();await f.tap("#cc-ok");await nav;
    before=await f.verify(name,before);
  }
  await f.openCreate("RetryQA");const oldDisk=await f.disk();await f.armReload("RetryQA");
  await p.evaluate(()=>{window.__saveProbe.fail=true});
  await f.tap("#cc-ok");
  await p.waitForFunction(()=>window.__saveProbe.failures===1&&document.querySelector("#cc-error").textContent.includes("尚未儲存成功")&&!document.querySelector("#cc-ok").disabled,null,opt);
  const failed=await p.evaluate(()=>({raw:window.__guestSaveQA.raw(),roster:!document.querySelector("#charselect").classList.contains("hidden"),cancel:document.querySelector("#cc-cancel").disabled}));
  assert.ok(!failed.roster&&failed.cancel);
  const retryId=failed.raw.find(c=>c.name==="RetryQA")?.id;assert.ok(retryId);
  await p.keyboard.press("Escape");assert.equal(await p.locator("#charcreate").isVisible(),true);
  await p.screenshot({path:"qa-guest-save/02-recoverable-write-failure.png"});
  assert.deepEqual(await f.disk(),oldDisk,"failed transaction must not modify durable save");
  console.log("FAILED_WRITE_ROLLBACK_PASS",retryId);
  nav=f.navigated();await f.tap("#cc-ok");await nav;before=await f.verify("RetryQA",before,retryId);
  await p.screenshot({path:"qa-guest-save/03-roster-after-immediate-reloads.png"});
  console.log("PASS guest save completion, immediate reload x4, existing roster and items, abort and same-ID retry");
  await f.context.close();
}finally{await browser?.close();server.kill()}
