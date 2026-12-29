import {chromium} from "playwright";
import {spawn} from "node:child_process";
import {readFileSync,mkdirSync} from "node:fs";
import assert from "node:assert/strict";
const path="ro-survivors-frontend-2026-12-02/build/main-B5fPZH1M.js";
const server=spawn("python3",["serve_local.py","--no-browser","--port","0"]);
const url=await new Promise((resolve,reject)=>{let output="";server.stdout.on("data",chunk=>{output+=chunk;const m=output.match(/http:\/\/127\.0\.0\.1:\d+\//);if(m)resolve(m[0]);});server.once("exit",()=>reject(Error("server exited")));setTimeout(()=>reject(Error("server timeout")),15000).unref();});
// Response-only probe; no simulated damage, loot, eligibility or save writes.
const source=readFileSync(path,"utf8")+'\nwindow.__meadowQA={town:()=>ce,game:()=>W,cell:ta,roster:()=>js().map(c=>({id:c.id,name:c.name,job:c.job,record:c.record,config:c.noahMeadowSkills,level:c.level,jobLevel:c.jobLevel})),model:()=>noahSkillModel(pc??Ht?.id),stash:()=>Pt(),saved:(id)=>Ah(id??Ht?.id??pc),char:()=>pc??Ht?.id,stage:pt,defs:Xe,savedDurable:()=>progressSaved(),armNativeDrop(){const g=W,orig=g.dropEnemyGear;g.dropEnemyGear=function(enemy,minimum,multiplier,rolls){if(enemy.def.id==="poring"){const row=qi.poring[0],chance=ry(row.id,row.rate,false)*multiplier*2;let seed=1,draw=1;for(;seed<=200000;seed++){sw(seed);draw=ge();if(draw<chance)break;}if(seed>200000)throw Error("No legal test seed");sw(seed);console.log("SEEDED_NATIVE_DROP",JSON.stringify({seed,draw,chance,item:row.id}));g.dropEnemyGear=orig;}return orig.call(this,enemy,minimum,multiplier,rolls);};}};';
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
 await titleToRoster();await create("MageQA",/Mage|法師|Mago/);await page.locator("#slots .slot.empty").first().click();await create("SwordQA",/Swordsman|劍士|Espadach/);
 console.log("ROSTER",await roster());await slot("MageQA").click();await wait(atTown);await shot("01-mage-town");
 const before=await page.evaluate(()=>__meadowQA.model().catalog);console.log("CATALOG",before);
 await page.locator("#noah-meadow-town-skills").getByRole("button",{name:"技能",exact:true}).click();
 const skills=before.filter(s=>s.usable&&s.rank===1);assert.ok(skills.length>=7,"native mage has seven active skills");for(let i=0;i<7;i++){const row=page.locator("#noah-meadow-town-skills div").filter({has:page.getByRole("button",{name:"綁定",exact:true})}).filter({hasText:skills[i].name+" LV1"}).last();await row.getByRole("button",{name:"綁定",exact:true}).click();await page.keyboard.press(String(i+1));await page.waitForFunction(({code,id})=>{const m=__meadowQA.model();return m.config.pages[m.config.active].bindings[code]===id&&!document.querySelector("#noah-meadow-town-skills div[inert]");},{code:"Digit"+(i+1),id:skills[i].id});}
 console.log("CONFIG",await page.evaluate(()=>__meadowQA.model().config));await shot("02-mage-bind");
 for(let i=1;i<=2;i++){await page.locator("#noah-meadow-town-skills").getByRole("button",{name:"新增 6 格快捷欄"}).click();await page.waitForFunction(n=>document.querySelectorAll("#noah-meadow-town-skills select").length===n*6&&!document.querySelector("#noah-meadow-town-skills div[inert]"),i);}
 const selects=page.locator("#noah-meadow-town-skills select");assert.equal(await selects.count(),12);
 await selects.nth(0).selectOption(skills[0].id);await page.waitForFunction(id=>__meadowQA.model().config.pages[0].bars[0].slots[0]===id&&!document.querySelector("#noah-meadow-town-skills div[inert]"),skills[0].id);await selects.nth(6).selectOption(skills[6].id);await page.waitForFunction(id=>__meadowQA.model().config.pages[0].bars[1].slots[0]===id&&!document.querySelector("#noah-meadow-town-skills div[inert]"),skills[6].id);await shot("03-two-bars-config");
 await page.locator("#noah-meadow-town-skills").getByRole("button",{name:"配置",exact:true}).click();
 await page.locator("#noah-meadow-town-skills").getByRole("button",{name:"配置 2",exact:true}).click();
 await wait(()=>__meadowQA.model().config.active===1&&!document.querySelector("#noah-meadow-town-skills div[inert]"));assert.deepEqual((await page.evaluate(()=>__meadowQA.model().config)).pages[1].bindings,{});
 await page.locator("#noah-meadow-town-skills").getByRole("button",{name:"配置 1",exact:true}).click();
 await wait(()=>__meadowQA.model().config.active===0&&!document.querySelector("#noah-meadow-town-skills div[inert]"));assert.equal((await page.evaluate(()=>__meadowQA.model().config)).pages[0].bindings.Digit7,skills[6].id);
 await page.locator("#noah-meadow-town-skills").getByRole("button",{name:"天賦 2",exact:true}).click();
 await wait(()=>__meadowQA.model().talents.active===1&&!document.querySelector("#noah-meadow-town-skills div[inert]"));
 await page.locator("#noah-meadow-town-skills").getByRole("button",{name:"天賦 1",exact:true}).click();await wait(()=>__meadowQA.model().talents.active===0&&!document.querySelector("#noah-meadow-town-skills div[inert]"));
 await page.locator("#noah-meadow-town-skills").getByRole("button",{name:"收合"}).click();
 assert.equal(await page.evaluate(()=>__meadowQA.savedDurable()),true);
 await page.evaluate(()=>{const {town,cell}=__meadowQA;town().moveTo(174.5*cell,94.5*cell)});
 await wait(()=>__meadowQA.game()?.map.name==="noah_meadow_v1"&&__meadowQA.game().state==="playing"&&!!__meadowQA.game().noahMeadow?.slots[0]?.enemy);
 console.log("FIELD",JSON.stringify(await fieldState()));await shot("04-meadow-entry");
 const verifyLayout=async()=>{const boxes=await page.evaluate(()=>["#noah-meadow-combat","#noah-meadow-bar0","#noah-meadow-bar1"].map(q=>{const r=document.querySelector(q).getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height};}));const overlap=(a,b)=>a.x<b.x+b.width&&a.x+a.width>b.x&&a.y<b.y+b.height&&a.y+a.height>b.y;for(let i=0;i<boxes.length;i++)for(let j=i+1;j<boxes.length;j++)assert.ok(!overlap(boxes[i],boxes[j]),"initial HUD rectangles do not overlap: "+JSON.stringify(boxes));return boxes;};
 console.log("INITIAL_BARS_DESKTOP",await verifyLayout());
 await page.setViewportSize({width:390,height:740});await page.waitForTimeout(350);console.log("INITIAL_BARS_NARROW",await verifyLayout());await shot("04b-narrow-bars");await page.setViewportSize({width:1280,height:800});await page.waitForTimeout(350);
 await page.waitForTimeout(1500);let st=await fieldState();assert.equal(st.kills,0);assert.equal(st.skills.reduce((n,w)=>n+w.casts,0),0);assert.equal(st.wave,0);
 const control=page.locator("#noah-meadow-combat");const bar=page.locator("#noah-meadow-bar1");await bar.getByRole("button",{name:"直向"}).click();await bar.getByRole("button",{name:"橫向"}).waitFor();const handle=bar.getByRole("button",{name:"↕ 拖曳"});const b=await handle.boundingBox();await page.mouse.move(b.x+b.width/2,b.y+b.height/2);await page.mouse.down();await page.mouse.move(b.x+b.width/2+170,b.y+b.height/2-160,{steps:10});await page.mouse.up();await wait(()=>!document.querySelector("#noah-meadow-bar1")?.parentElement.inert);await shot("05-drag-vertical");
 assert.equal((await fieldState()).skills.reduce((n,w)=>n+w.casts,0),0);
 await page.setViewportSize({width:900,height:700});await page.waitForTimeout(300);const rb=await bar.boundingBox();assert.ok(rb.x>=0&&rb.y>=0&&rb.x+rb.width<=900&&rb.y+rb.height<=700);await page.setViewportSize({width:1280,height:800});await page.waitForTimeout(300);
 await bar.getByRole("button",{name:"隱藏"}).click();await bar.waitFor({state:"detached"});assert.equal(await bar.count(),0);
 // The previous unseeded run killed all 16 without any gear. Choose a legal
 // native PRNG seed for one roll so this path is reproducible, without adjusting
 // the table, multiplier, cap, damage, drop creation, pickup or settlement.
 await page.evaluate(()=>__meadowQA.armNativeDrop());
 // Walk toward the first actual map-native monster, then select by Tab.
 await page.evaluate(()=>{const g=__meadowQA.game(),e=g.noahMeadow.slots[0].enemy;g.moveTo(e.x,e.y-100);});
 await page.waitForTimeout(1400);await page.keyboard.press("Tab");await page.keyboard.press("7");
 await page.waitForFunction(id=>__meadowQA.game().weapons.find(w=>w.id===id)?.casts>0,skills[6].id,{timeout:12000});
 console.log("SEVENTH_CAST",skills[6].id,JSON.stringify(await fieldState()));await shot("06-hidden-seventh");
 await page.keyboard.press("Space");await page.waitForFunction(()=>__meadowQA.game().weapons.find(w=>w.id===__meadowQA.game().basicAttack)?.casts>0,null,{timeout:15000});
 await page.keyboard.press("x");await control.getByRole("button",{name:"手動｜開始自動"}).click();await wait(()=>__meadowQA.game().kills>0);console.log("KILL",JSON.stringify(await fieldState()));await shot("07-real-kill");
 await control.getByRole("button",{name:"自動｜切回手動"}).click();assert.equal((await fieldState()).mode,false);
 console.log("PASS initial real-browser combat and hidden 7th");await shot("08-manual");
 // Move to actual dropped loot. All killing and pickup resolution stays in game.
 const initialStash=await page.evaluate(()=>__meadowQA.stash().inventory.map(i=>i.uid));
 for(let i=0;i<32;i++){
   const state=await fieldState();if(state.loot.some(x=>!x.autoSold))break;
   if(state.state==="reveal"){await page.waitForTimeout(900);continue;}
   if(state.state!=="playing")throw Error("Unexpected state "+state.state);
   const pickup=state.pickups.find(p=>p.kind==="loot"||p.kind==="card"||p.kind==="egg");
   if(pickup){await page.evaluate(p=>__meadowQA.game().moveTo(p.x,p.y),pickup);await page.waitForTimeout(1000);continue;}
   const target=state.enemies.sort((a,b)=>Math.hypot(a.x-state.player[0],a.y-state.player[1])-Math.hypot(b.x-state.player[0],b.y-state.player[1]))[0];
   if(!target)break;
   await page.evaluate(p=>__meadowQA.game().moveTo(p.x,p.y),target);
   await page.waitForTimeout(1000);
   if(!(await fieldState()).mode)await control.getByRole("button",{name:"手動｜開始自動"}).click();
   await page.waitForTimeout(1800);
   if((await fieldState()).mode)await control.getByRole("button",{name:"自動｜切回手動"}).click();
 }
 const earned=await fieldState();console.log("NATIVE_LOOT",JSON.stringify(earned));assert.ok(earned.loot.some(x=>!x.autoSold),"must collect actual gear with native drop roll");
 await wait(()=>__meadowQA.game().state==="playing");await page.keyboard.press("x");
 const mageId=(await roster()).find(c=>c.name==="MageQA").id;
 // Check the actual native checkpoint after collection, before any settlement.
 await wait(()=>{const g=__meadowQA.game(),s=__meadowQA.saved();return s?.kills===g.kills&&s.runLoot.length===g.runLoot.length&&s.runLoot.length>0;});
 assert.equal(await page.evaluate(()=>__meadowQA.savedDurable()),true);
 const activeSave=await page.evaluate(id=>__meadowQA.saved(id),mageId);
 assert.ok(activeSave.meadowSlots.some(s=>s.done));
 await titleToRoster();const diskSave=await page.evaluate(id=>__meadowQA.saved(id),mageId);
 const rewardState=s=>({kills:s.kills,loot:s.runLoot,base:s.charExp.base,job:s.charExp.job,done:s.meadowSlots.filter(x=>x.done).map(x=>x.i)});
 assert.deepEqual(rewardState(diskSave),rewardState(activeSave));
 await slot("MageQA").click();await wait(atTown);
 await page.evaluate(()=>{const {town,cell}=__meadowQA;town().moveTo(174.5*cell,94.5*cell)});
 await wait(()=>__meadowQA.game()?.noahMeadow?.slots.some(s=>s.enemy)&&__meadowQA.game().state==="playing");
 const resumed=await page.evaluate(()=>{const g=__meadowQA.game();return {kills:g.kills,loot:g.runLoot,base:g.charExp.base,job:g.charExp.job,done:g.noahMeadow.snapshot().filter(s=>s.done).map(s=>s.i)};});
 assert.deepEqual(resumed,rewardState(activeSave));console.log("RESUME_NO_REROLL",resumed);await shot("08b-resumed-no-reroll");
 await page.evaluate(()=>{const {game,cell}=__meadowQA;game().moveTo(80.5*cell,25.5*cell)});
 await wait(()=>document.querySelector("#btn-restart")?.textContent==="返回晨港城"&&document.querySelector("#btn-restart").getClientRects().length);
 const inventory=await page.evaluate(()=>__meadowQA.stash().inventory);const newItems=inventory.filter(x=>!initialStash.includes(x.uid));
 assert.equal(newItems.length,activeSave.runLoot.filter(x=>!x.autoSold).length,"exactly one UID for each earned gear");assert.ok(newItems.some(x=>earned.loot.some(l=>l.id===x.itemId)),"native settlement must add collected gear to inventory");await shot("09-settlement");
 await click("#btn-restart");await wait(atTown);await shot("10-return");
 const saved=await page.evaluate(()=>__meadowQA.model().config);
 assert.equal(saved.pages[0].bindings.Digit7,skills[6].id);assert.equal(saved.pages[0].bars[1].hidden,true);assert.equal(saved.pages[0].bars[1].vertical,true);
 await click("#town-exit");await wait(atRoster);assert.equal(await page.evaluate(()=>__meadowQA.savedDurable()),true);const beforeReload=await roster();
 await titleToRoster();assert.deepEqual(await roster(),beforeReload);
 assert.deepEqual(await page.evaluate(()=>__meadowQA.stash().inventory),inventory);
 assert.equal(await page.evaluate(id=>__meadowQA.saved(id),mageId),null,"settled run deleted");
 // A second visit starts fresh; returning without kills cannot settle old gear again.
 await slot("MageQA").click();await wait(atTown);await page.evaluate(()=>{const {town,cell}=__meadowQA;town().moveTo(174.5*cell,94.5*cell)});
 await wait(()=>__meadowQA.game()?.noahMeadow?.slots[0]?.enemy&&__meadowQA.game().state==="playing");
 const fresh=await fieldState();assert.equal(fresh.kills,0);assert.equal(fresh.base,0);assert.equal(fresh.job,0);assert.equal(fresh.loot.length,0);assert.equal(fresh.enemies.length,16);
 await page.evaluate(()=>{const {game,cell}=__meadowQA;game().moveTo(80.5*cell,25.5*cell)});
 await wait(()=>document.querySelector("#btn-restart")?.textContent==="返回晨港城"&&document.querySelector("#btn-restart").getClientRects().length);
 assert.deepEqual(await page.evaluate(()=>__meadowQA.stash().inventory),inventory);await click("#btn-restart");await wait(atTown);
 assert.equal(await page.evaluate(id=>__meadowQA.saved(id),mageId),null);console.log("SECOND_EMPTY_TRIP_NO_DUPLICATE",newItems.map(x=>({uid:x.uid,itemId:x.itemId})));
 await click("#town-exit");await wait(atRoster);
 await slot("SwordQA").click();await wait(atTown);assert.equal(Object.keys((await page.evaluate(()=>__meadowQA.model().config)).pages[0].bindings).length,0);
 const sword=await page.evaluate(()=>__meadowQA.model().catalog);console.log("SWORD_CATALOG",sword);
 const swordSkill=sword.find(x=>x.usable&&x.id==="bash");assert.ok(swordSkill);
 await page.locator("#noah-meadow-town-skills").getByRole("button",{name:"技能",exact:true}).click();
 const swordRow=page.locator("#noah-meadow-town-skills div").filter({has:page.getByRole("button",{name:"綁定",exact:true})}).filter({hasText:swordSkill.name+" LV1"}).last();
 await swordRow.getByRole("button",{name:"綁定",exact:true}).click();await page.keyboard.press("1");await page.waitForFunction(id=>__meadowQA.model().config.pages[0].bindings.Digit1===id&&!document.querySelector("#noah-meadow-town-skills div[inert]"),swordSkill.id);
 await page.locator("#noah-meadow-town-skills").getByRole("button",{name:"收合"}).click();
 await page.evaluate(()=>{const {town,cell}=__meadowQA;town().moveTo(174.5*cell,94.5*cell)});
 await wait(()=>__meadowQA.game()?.noahMeadow?.slots[0]?.enemy&&__meadowQA.game().state==="playing");
 await page.evaluate(()=>{const g=__meadowQA.game(),e=g.noahMeadow.slots[0].enemy;g.moveTo(e.x,e.y-25);});
 await page.waitForTimeout(1800);await page.keyboard.press("Tab");await page.keyboard.press("1");
 await wait(()=>__meadowQA.game().weapons.find(w=>w.id==="bash")?.casts>0);await shot("11-sword-bash");
 console.log("PASS mage+swordsman native casts, actual loot, inventory settlement, reload, character isolation");
}catch(e){console.log("FAIL",e.stack);console.log("STATE",await fieldState().catch(()=>null));console.log("BODY",await page.locator("body").innerText().then(s=>s.slice(0,1000)).catch(()=>null));await shot("failure").catch(()=>{});process.exitCode=1;}
finally{console.log("PAGEERRORS",errors);await browser.close();server.kill();}
