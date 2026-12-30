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
 const g=__meadowQA.game(),c=g.noahMeadow,k=c.kit,p=g.player;
 window.sounds=[];const play=c.hitAudio;c.hitAudio=id=>{window.sounds.push(id);play(id)};
 const mobs=c.candidates().slice(0,4);window.fixture=mobs;
 mobs.forEach((m,i)=>{m.x=p.x+(i===3?-75:70);m.y=p.y+(i-1)*13;m.hp=m.maxHp=500});
 const chase=c.chaseTarget.bind(c);c.chaseTarget=m=>mobs.includes(m)?{x:m.x,y:m.y}:chase(m);
 c.select(mobs[1]);c.request(k.skills[2].id);
 if(k.j===2){mobs.slice(0,3).forEach(m=>m.x+=35);c.request(k.skills[0].id)}
 return [g.casts.length,k.j]
});
console.log("PASS NATIVE BARS",setup);assert.equal(setup[0],setup[1]===2?2:0);
await page.waitForTimeout(setup[1]===1?70:210);await shot(setup[1]===2?"doublecast":"archer");
await wait(()=>__meadowQA.game().noahMeadow.kit.casts.length===0);
const area=await page.evaluate(()=>window.fixture.map(e=>e.hp));console.log("PASS NATIVE AREA",area);assert.ok(area.slice(0,3).every(v=>v<500));assert.equal(area[3],500);
assert.equal(await page.evaluate(()=>__meadowQA.game().casts.length),0);
const sounds=await page.evaluate(()=>window.sounds);console.log("PASS NATIVE AUDIO",sounds);
assert.ok(sounds.includes(setup[1]===2?"ef_firehit":"hit_arrow"));
if(setup[1]===1){
 for(const i of [0,1,3]){
 await page.evaluate(i=>{const g=__meadowQA.game(),c=g.noahMeadow;c.select(window.fixture[1]);c.request(c.kit.skills[i].id)},i);
 await page.waitForTimeout(90);await shot("archer"+i);await page.waitForTimeout(560);
 }
}
assert.deepEqual(errors,[]);
}catch(e){console.log("FAIL",e.stack);console.log("STATE",await fieldState().catch(()=>null));console.log("BODY",await page.locator("body").innerText().then(s=>s.slice(0,1000)).catch(()=>null));await shot("failure").catch(()=>{});process.exitCode=1;}
finally{console.log("PAGEERRORS",errors);await browser.close();server.kill();}
