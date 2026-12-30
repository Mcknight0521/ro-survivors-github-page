import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import * as noah from "../ro-survivors-frontend-2026-12-02/noah-route.js";
import {createTownArea} from "../ro-survivors-frontend-2026-12-02/standalone-town-protocol.js";
const source = path => readFileSync(new URL("../ro-survivors-frontend-2026-12-02/"+path,import.meta.url),"utf8");
const main = source("build/main-B5fPZH1M.js"),town = source("standalone-town.js");
const size=32;
const gate=scene=>{const [x,y]=noah.exits[scene].gate;return {x:(x+.5)*size,y:(y+.5)*size};};
test("plain URL exposes city in the existing title, roster and plaza",()=>{
 const html=source("index.html");
 const buttons={};
 for(const id of ["sp-town","btn-town","lobby-town"]){
   assert.ok(html.split('id="'+id+'"')[1].split("</button>")[0].includes("進入晨港城"));
   buttons[id]={};
 }
 const root={getElementById:id=>buttons[id]};
 for(const [query,active] of [["",true],["?lang=zh-TW",true],["?noah=0",false],["?noah=1",true]]){
    assert.equal(noah.routeEnabled(query),active);
    noah.labelEntrances(root,active);
    assert.ok(Object.values(buttons).every(b=>b.textContent.includes(active?"晨港城":"南門")));
 }
 assert.ok(main.includes("Gt.ready(() => startGuest(offline && noah.routeEnabled()))"));
 assert.ok(main.includes("Gt.menu(); startGuest(true)"));
 assert.ok(html.includes('href="./noah-route.js"'));
});
test("hosted page uses native party loader and distinct town scope",()=>{
 const old={room:"test",roomsUrl:"https://example.com"};
 const next=noah.townConfig(old);
 assert.equal(next.room,"test-noah-route-v1");assert.equal(old.room,"test");assert.equal(old.roomsUrl,next.roomsUrl);
 assert.throws(()=>noah.townConfig({room:"x".repeat(80)}));
 assert.equal(noah.partyLoader("mcknight0521.github.io"),undefined);
 assert.equal(noah.partyLoader("localhost")().enabled,true);
 assert.equal(noah.partyLoader("example.com")().enabled,false);
 assert.ok(town.indexOf("config=noah.townConfig(config)") < town.indexOf("rooms.connect(config)"));
});
test("native town collision permits walking all the way from spawn to the south gate",()=>{
 const a=createTownArea(noah.geometry("town").walk,size);
 assert.ok(a.lineClear(a.spawn,gate("town")));
 for(let y=a.spawn.y;y<=gate("town").y;y+=size)assert.ok(a.contains(a.spawn.x,y));
});
// Exercise actual client adapters with simulated UI/party and settlement calls.
const frame=town.slice(town.indexOf("  lobby.render = () =>"),town.indexOf("  // Reuse native avatar hit testing"));
function harness(partyUI){
 const calls=[],lobby={player:noah.entry("town",size)},state={blocked:false};
 const attach=new Function("noah","lobby","partyUI","state","calls",`
 const render=()=>{},ui={frame:render},rooms=ui,routeReady=true,disposed=false;
 const routeLatch=noah.gateLatch("town",32),routeHint={message:m=>calls.push("hint")};
 const interactionBlocked=()=>state.blocked,document={querySelector:()=>null},noahRoute={onSolo:()=>calls.push("solo")};
 `+frame);
 attach(noah,lobby,partyUI,state,calls);lobby.render();lobby.player=gate("town");
 return {lobby,state,calls};
}
test("blocking dialog delays entry, repeated render starts only one solo trip",async()=>{
 const {lobby,state,calls}=harness(null);state.blocked=true;lobby.render();await Promise.resolve();
 assert.deepEqual(calls,[]);state.blocked=false;lobby.render();lobby.render();await Promise.resolve();
 assert.deepEqual(calls,["solo"]);
});
test("party gate requires ready members and leader, never silently sends them solo",async()=>{
 const p={me:"A",room:{leader:"A",mode:"coop",trip:{stage:noah.STAGE},phase:"lobby",members:[{online:true,ready:true},{online:true,ready:false}]},start(){starts++;return true;}};
 let starts=0;
 const {lobby,calls}=harness(p);
 function reenter(){lobby.player=noah.entry("town",size);lobby.render();lobby.player=gate("town");lobby.render();lobby.render();}
 lobby.render();assert.equal(starts,0);p.room.members[1].ready=true;p.me="B";reenter();assert.equal(starts,0);
 p.me="A";reenter();assert.equal(starts,1);await Promise.resolve();assert.deepEqual(calls,["hint","hint"]);
});
test("native field return invokes retreat only once and removes its hint",async()=>{
 const code=main.slice(main.indexOf("function installNoahReturn"),main.indexOf("let southGateOpening = false;"));
 const game={tick(){},player:noah.entry("field",size),world3d:{loading:false},state:"playing",cleanup:[]};
 const calls=[];
 new Function("noah","W","ta","Pc","document", "const Js=false;"+code+";installNoahReturn(W)")(
 {...noah,showRouteHint:()=>({destroy:()=>calls.push("destroy")})},game,size,(...args)=>calls.push(args),{body:{}});
 game.tick();game.player=gate("field");game.player.dead=true;game.tick();await Promise.resolve();assert.deepEqual(calls,[]);
 game.player.dead=false;game.tick();game.tick();await Promise.resolve();assert.equal(game.noahGateReturn,true);
 game.cleanup.forEach(f=>f());assert.deepEqual(calls,[[false,true],"destroy"]);
});
test("old pending expedition is left intact by the native solo adapter",async()=>{
 const code=main.slice(main.indexOf("let noahSoloStarting"),main.indexOf("function installNoahReturn"));
 const messages=[];
 await new Function("noah","qe",`const W=null,standalonePartyLaunch=null,southGateSoloLaunching=false,st=()=>({id:"A"}),Ah=()=>({stage:"prontera"});
 `+code+';return startNoahSolo("A",()=>{});')(noah,title=>messages.push(title));
 assert.deepEqual(messages,["諾亞測試路線"]);
});

test("standard Play, auto-account entry, direct town and fallback select the intended map",()=>{
 const fn=main.slice(main.indexOf("function jc(town="),main.indexOf("// Reuse the title track"));
 for (const [enabled,standalone,explicit,expectTown] of [[true,true,false,true],[true,true,true,true],[false,true,false,false],[false,true,true,true],[true,false,false,false]]) {
   const calls=[];
   new Function("noah","isStandaloneGame","calls","explicit",`
     const noahResetLegacy=()=>calls.push('reset'),Mg=()=>false,Gt={menu(){}},H={unlock(){}},E3=()=>{},window={setTimeout(){}},playEntryMusic=()=>{};
     const os=id=>calls.push(["plaza",id]),enterStandaloneSouthGate=id=>calls.push(["town",id]);
     const jA=(choose,options)=>{calls.push(options.town);choose({id:"guest"});};
     `+fn+";jc(explicit);")({routeEnabled:()=>enabled},()=>standalone,calls,explicit);
   assert.deepEqual(calls,[...(standalone?['reset']:[]),expectTown,[expectTown?"town":"plaza","guest"]]);
 }
 assert.match(source("cloud-save.js"),/function enterCharacters\(\)[\s\S]*?startFromAccount\(playButton\)/);
});
test("non-roster returns respect harbor, unavailable characters and reload guards",async()=>{
 const fn=main.slice(main.indexOf("async function os(a)"),main.indexOf('const t=document.querySelector("#loading .loading-text")',main.indexOf("async function os(a)")));
 for(const [enabled,valid,reload,expected] of [[true,true,false,"harbor"],[true,false,false,"roster"],[true,true,true,undefined],[false,true,false,"legacy"]]){
   const result=await new Function("noah","valid","reload",`
   const W=null,ce=null,Db=()=>false,st=()=>valid,jc=()=>"roster",PR=async()=>reload;
   const isStandaloneGame=()=>true,enterStandaloneSouthGate=()=>"harbor";
   `+fn+'return "legacy";} return os("case");')({routeEnabled:()=>enabled},valid,reload);
   assert.equal(result,expected);
 }
});
