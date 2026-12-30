import {chromium} from "playwright";
import {spawn} from "node:child_process";
import {readFileSync,mkdirSync} from "node:fs";
import assert from "node:assert/strict";
const path="ro-survivors-frontend-2026-12-02/build/main-B5fPZH1M.js";
const server=spawn("python3",["serve_local.py","--no-browser","--port","0"]);
server.stderr.resume();const url=await new Promise((resolve,reject)=>{let output="";server.stdout.on("data",chunk=>{output+=chunk;const m=output.match(/http:\/\/127\.0\.0\.1:\d+\//);if(m)resolve(m[0]);});server.once("exit",()=>reject(Error("server exited")));setTimeout(()=>reject(Error("server timeout")),15000).unref();});
// Response-only probe; no simulated damage, loot, eligibility or save writes.
const source=readFileSync(path,"utf8")+'\nwindow.__meadowQA={gear:()=>{const h=js()[0],s=K5(h),t=K5({...h,equipped:{...h.equipped,weapon:null}});const x=Object.values(Ae).find(v=>v.slot==="weapon"&&!v.starter&&v.wtype==="롯드"),w={...zo(h).find(x=>x.slot==="weapon").inst,itemId:x.id,tier:1,refine:3},u=K5({...h,inventory:h.inventory.map(v=>v.uid===w.uid?w:v)});return [s.weaponBase,s.atk-t.atk,s.matk-t.matk,u.weaponBase,u.atk-t.atk,u.matk-t.matk]},audit:()=>{const c=BI({...js()[0],talents:{old:1},noahMeadowTalents:{v:1},noahMeadowSkills:{v:2,pages:[{bindings:{KeyQ:"bash",KeyW:"noah_lv1_20"},autoSkills:["bash","noah_lv1_20"],levels:{bash:4,noah_rank_40:1}}]}});return [c.talents,c.noahMeadowTalents??null,c.noahMeadowSkills.pages[0].bindings,c.noahMeadowSkills.pages[0].autoSkills]},seed:()=>{const c=js()[0];c.noahMaterials={jellopy:38,wing:3,mucus:4,apple:1};io(c);return progressSaved()},noahEffective,noahFactor,legacy:()=>{jw(xa(Cw),Tn().map(c=>({...c,noahSix:false})));jw(xa(Ir),{...Pt(),kafra:888,noahSix:false});return progressSaved()},town:()=>ce,game:()=>W,cell:ta,roster:()=>js().map(c=>({id:c.id,name:c.name,job:c.job,record:c.record,config:c.noahMeadowSkills,level:c.level,jobLevel:c.jobLevel})),model:()=>noahSkillModel(pc??Ht?.id),stash:()=>Pt(),saved:(id)=>Ah(id??Ht?.id??pc),char:()=>pc??Ht?.id,stage:pt,defs:Xe,savedDurable:()=>progressSaved(),armNativeDrop(){const g=W,orig=g.dropEnemyGear;const ctrl=g.noahMeadow,collect=ctrl.collectMaterials.bind(ctrl);ctrl.collectMaterials=()=>{collect(()=>0);ctrl.collectMaterials=collect};g.dropEnemyGear=function(enemy,minimum,multiplier,rolls){if(enemy.def.id==="poring"){const row=qi.poring[0],chance=ry(row.id,row.rate,false)*multiplier*2;let seed=1,draw=1;for(;seed<=200000;seed++){sw(seed);draw=ge();if(draw<chance)break;}if(seed>200000)throw Error("No legal test seed");sw(seed);console.log("SEEDED_NATIVE_DROP",JSON.stringify({seed,draw,chance,item:row.id}));g.dropEnemyGear=orig;}return orig.call(this,enemy,minimum,multiplier,rolls);};}};';
mkdirSync("qa-meadow-evidence",{recursive:true});
const browser=await chromium.launch({channel:"chrome",headless:true,args:["--no-sandbox","--enable-unsafe-swiftshader","--use-angle=swiftshader","--disable-dev-shm-usage"]});
const context=await browser.newContext({hasTouch:true,isMobile:true,locale:"zh-TW",viewport:{width:390,height:844},serviceWorkers:"block"});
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
await titleToRoster();await create("WardQA",/法師/);await slot("WardQA").click();await wait(atTown);await page.setViewportSize({width:390,height:844});await click("#town-training");await wait(()=>__meadowQA.game()?.noahMeadow?.kit&&__meadowQA.game().state==="playing");

await wait(()=>__meadowQA.game().noahMeadow.candidates().length>0);
const cdp=await context.newCDPSession(page);
const touch=(type,...touchPoints)=>cdp.send("Input.dispatchTouchEvent",{type,touchPoints});
const status=()=>page.evaluate(()=>{const g=__meadowQA.game(),k=g.noahMeadow.kit;return [g.player.x,g.player.y,g.touchMove.x,g.touchMove.y,k.ward>g.time,k.casts.length,window.requests]});
const origin=await page.evaluate(()=>{const g=__meadowQA.game(),c=g.noahMeadow,request=c.request;window.requests=[];c.request=function(id){requests.push(id);return request.call(this,id)};for(const y of [490,420,350,280])for(const x of [64,90,122])if(document.elementFromPoint(x,y)?.tagName==="CANVAS")return {x,y,id:1}});
console.log('TRAIN start',origin,await status());assert.ok(origin);
const a={...origin,x:origin.x+55};
const tap=async name=>{const b=await page.locator('#noah-meadow-combat button').filter({hasText:name}).first().boundingBox();await touch('touchStart',a,{x:b.x+b.width/2,y:b.y+b.height/2,id:2});await touch('touchEnd',{id:2,x:b.x+b.width/2,y:b.y+b.height/2})};
await touch('touchStart',origin);await touch('touchMove',a);await page.waitForTimeout(120);
const before=await status();console.log('TRAIN joy',before);await tap('魔力衣');await page.waitForTimeout(180);const after=await status();console.log('TRAIN touch',after);
assert.ok(after[4]&&after[2]>0&&before[2]>0);assert.equal(after[6].length,1);assert.ok(Math.hypot(after[0]-before[0],after[1]-before[1])>1);
await page.evaluate(()=>{const g=__meadowQA.game(),c=g.noahMeadow,p=g.player,t=c.candidates()[0];t.x=p.x+45;t.y=p.y;c.select(t)});
await tap("落焰");await page.waitForTimeout(100);const fire=await status();console.log("TRAIN moving cast",JSON.stringify(fire));assert.ok(fire[5]===1&&fire[2]>0&&fire[6].length===2);
await touch('touchEnd');await page.keyboard.down("a");
await page.evaluate(()=>{const g=__meadowQA.game(),c=g.noahMeadow,p=g.player,t=c.candidates()[0];t.x=p.x+45;t.y=p.y;c.select(t)});
const start=await status();await page.keyboard.press("1");await page.waitForTimeout(200);const end=await status();console.log("TRAIN keyboard",JSON.stringify(end));assert.ok(end[5]===2&&Math.hypot(end[0]-start[0],end[1]-start[1])>1);await page.keyboard.up("a");await wait(()=>__meadowQA.game().noahMeadow.kit.casts.length===0);
await shot("touch");assert.deepEqual(errors,[]);console.log("PASS NATIVE");}catch(e){console.log("FAIL",e.message);throw e}finally{await browser.close();server.kill()}