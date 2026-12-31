import {chromium} from "playwright";
import {spawn} from "node:child_process";
import {readFileSync,mkdirSync} from "node:fs";
import assert from "node:assert/strict";
const path="ro-survivors-frontend-2026-12-02/build/main-B5fPZH1M.js";
const server=spawn("python3",["serve_local.py","--no-browser","--port","0"]);
server.stderr.resume();const url=await new Promise((resolve,reject)=>{let output="";server.stdout.on("data",chunk=>{output+=chunk;const m=output.match(/http:\/\/127\.0\.0\.1:\d+\//);if(m)resolve(m[0]);});server.once("exit",()=>reject(Error("server exited")));setTimeout(()=>reject(Error("server timeout")),15000).unref();});
// Response-only probe; no simulated damage, loot, eligibility or save writes.
const source=readFileSync(path,"utf8")+'\nwindow.__meadowQA={options:()=>Df(),yaw:()=>ut.targetYaw,gear:()=>{const h=js()[0],s=K5(h),t=K5({...h,equipped:{...h.equipped,weapon:null}});const x=Object.values(Ae).find(v=>v.slot==="weapon"&&!v.starter&&v.wtype==="롯드"),w={...zo(h).find(x=>x.slot==="weapon").inst,itemId:x.id,tier:1,refine:3},u=K5({...h,inventory:h.inventory.map(v=>v.uid===w.uid?w:v)});return [s.weaponBase,s.atk-t.atk,s.matk-t.matk,u.weaponBase,u.atk-t.atk,u.matk-t.matk]},audit:()=>{const c=BI({...js()[0],talents:{old:1},noahMeadowTalents:{v:1},noahMeadowSkills:{v:2,pages:[{bindings:{KeyQ:"bash",KeyW:"noah_lv1_20"},autoSkills:["bash","noah_lv1_20"],levels:{bash:4,noah_rank_40:1}}]}});return [c.talents,c.noahMeadowTalents??null,c.noahMeadowSkills.pages[0].bindings,c.noahMeadowSkills.pages[0].autoSkills]},seed:()=>{const c=js()[0];c.noahMaterials={jellopy:38,wing:3,mucus:4,apple:1};io(c);return progressSaved()},noahEffective,noahFactor,legacy:()=>{jw(xa(Cw),Tn().map(c=>({...c,noahSix:false})));jw(xa(Ir),{...Pt(),kafra:888,noahSix:false});return progressSaved()},town:()=>ce,game:()=>W,cell:ta,roster:()=>js().map(c=>({id:c.id,name:c.name,job:c.job,record:c.record,config:c.noahMeadowSkills,level:c.level,jobLevel:c.jobLevel})),model:()=>noahSkillModel(pc??Ht?.id),stash:()=>Pt(),saved:(id)=>Ah(id??Ht?.id??pc),char:()=>pc??Ht?.id,stage:pt,defs:Xe,savedDurable:()=>progressSaved(),armNativeDrop(){const g=W,orig=g.dropEnemyGear;const ctrl=g.noahMeadow,collect=ctrl.collectMaterials.bind(ctrl);ctrl.collectMaterials=()=>{collect(()=>0);ctrl.collectMaterials=collect};g.dropEnemyGear=function(enemy,minimum,multiplier,rolls){if(enemy.def.id==="poring"){const row=qi.poring[0],chance=ry(row.id,row.rate,false)*multiplier*2;let seed=1,draw=1;for(;seed<=200000;seed++){sw(seed);draw=ge();if(draw<chance)break;}if(seed>200000)throw Error("No legal test seed");sw(seed);console.log("SEEDED_NATIVE_DROP",JSON.stringify({seed,draw,chance,item:row.id}));g.dropEnemyGear=orig;}return orig.call(this,enemy,minimum,multiplier,rolls);};}};';
mkdirSync("qa-meadow-evidence",{recursive:true});
const browser=await chromium.launch({channel:"chrome",headless:true,args:["--no-sandbox","--enable-unsafe-swiftshader","--use-angle=swiftshader","--disable-dev-shm-usage"]});
const context=await browser.newContext({locale:"zh-TW",viewport:{width:1280,height:800},serviceWorkers:"block"});
const page=await context.newPage();const errors=[],assets=[];page.on("response",r=>{if(r.url().includes("spiral04-atlas.png")){assets.push(r.status());console.log("ATLAS_HTTP",r.status(),r.url())}});page.on("requestfailed",r=>{if(r.url().includes("spiral04-atlas.png"))console.log("ATLAS_FAILED",r.failure())});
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
await titleToRoster();await create("WhirlwindQA",/劍士/);await slot("WhirlwindQA").click();await wait(atTown);await click("#town-training");await wait(()=>__meadowQA.game()?.noahMeadow?.kit&&__meadowQA.game().state==="playing");
await page.setViewportSize({width:390,height:844});
const switcher=page.getByRole("button",{name:"旋風斬：官方",exact:true});
await switcher.waitFor({timeout:20000});
// Resource timing buffer is bounded in the game. Use actual response status and visible decoded pixels instead.
await page.locator('#noah-meadow-combat .skill-slot').filter({hasText:'旋風斬'}).click();
await wait(()=>__meadowQA.game().noahMeadow.kit.spin);
function pixels(mode){const canvas=[...document.querySelectorAll("canvas")].find(c=>c.style.position==="fixed"&&c.style.zIndex==="4");if(!canvas)return false;const a=canvas.getContext("2d").getImageData(0,0,canvas.width,canvas.height).data;let n=0;for(let i=0;i<a.length;i+=4){let r=a[i],g=a[i+1],b=a[i+2];if(a[i+3]>110&&(mode==="official"?r>180&&g>45&&r>b+65:b>165&&g>140&&b>r+18))n++;}return n>15;}
await page.waitForFunction(pixels,"official",{timeout:10000}); assert(assets.some(x=>x===200||x===304),"official atlas must load"); await shot("whirlwind-official");
const beforeAfter=await page.evaluate(()=>{const k=__meadowQA.game().noahMeadow.kit;const snapshot=()=>[k.mp,k.next,k.paid,k.spin,k.ready.size,k.g.player.x,k.g.player.y];const before=snapshot();[...document.querySelectorAll("#noah-meadow-combat button")].find(b=>b.textContent==="旋風斬：官方").click();return [before,snapshot()]});
assert.deepEqual(beforeAfter[0],beforeAfter[1]);await page.getByRole("button",{name:"旋風斬：原創",exact:true}).waitFor();
await page.waitForFunction(pixels,"original",{timeout:10000});await shot("whirlwind-original");
await page.setViewportSize({width:1280,height:800});
await page.waitForFunction(()=>[...document.querySelectorAll("canvas")].some(c=>c.style.position==="fixed"&&c.style.zIndex==="4"&&c.width===1280));
const readArea=()=>page.evaluate(()=>{
 const g=__meadowQA.game(),k=g.noahMeadow.kit;
 const canvas=[...document.querySelectorAll("canvas")].find(c=>c.style.position==="fixed"&&c.style.zIndex==="4");
 const data=canvas.getContext("2d").getImageData(0,0,canvas.width,canvas.height).data;
 let left=canvas.width,right=-1;
 for(let i=0;i<data.length;i+=4){
   const r=data[i],gg=data[i+1],b=data[i+2],a=data[i+3];
   // Same cold blue as the projected ground outline; isolate its visible pixels.
   if(a>=60&&a<=140&&r>=140&&r<=185&&gg>=200&&b>=235){const x=(i/4)%canvas.width;left=Math.min(left,x);right=Math.max(right,x)}
 }
 return {radius:k.areaRadius(1),width:right-left+1,area:g.stats.areaMult};
});
await page.waitForTimeout(150);const base=await readArea();assert(base.width>15);
await page.evaluate(()=>{const g=__meadowQA.game();g.stats.areaMult=(g.stats.areaMult||1)*4});
await page.waitForTimeout(180);const large=await readArea();
assert(Math.abs(large.radius/base.radius-2)<1e-9);assert(large.width>base.width*1.6,JSON.stringify({base,large}));
await shot("whirlwind-area-expanded");
await page.evaluate(v=>{__meadowQA.game().stats.areaMult=v},base.area);
await page.setViewportSize({width:390,height:844});
console.log("PASS: live area multiplier changes radius and visible outline",JSON.stringify({base,large}));

await page.getByRole("button",{name:"旋風斬：原創",exact:true}).click();await page.waitForFunction(pixels,"official",{timeout:10000});
await page.locator('#noah-meadow-combat .skill-slot').filter({hasText:'旋風斬'}).click();
await wait(()=>!__meadowQA.game().noahMeadow.kit.spin);
assert.deepEqual(errors,[]);
console.log("PASS: both actual in-game effects render, atlas loaded, toggle leaves combat fields identical, stop channel works, mobile viewport 390x844.");
await page.goto(url+"noah-whirlwind-preview.html");await page.waitForFunction(()=>document.querySelector("#official")?.getContext("2d").getImageData(0,0,480,370).data.some(x=>x>200),null,{timeout:15000});
const canvas=()=>page.locator("#official").evaluate(c=>c.toDataURL());
let a=await canvas();await page.waitForTimeout(200);assert.notEqual(await canvas(),a);
await page.getByRole("button",{name:"暫停"}).click();await page.waitForTimeout(80);a=await canvas();await page.waitForTimeout(150);assert.equal(await canvas(),a);
await shot("whirlwind-comparison");assert.deepEqual(errors,[]);
console.log("PASS: comparison page animation and pause.");
}catch(e){console.log("FAIL",e.message);await shot("failed").catch(()=>{});throw e}finally{await browser.close();server.kill()}
