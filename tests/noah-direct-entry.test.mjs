import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const main=readFileSync(new URL("../ro-survivors-frontend-2026-12-02/build/main-B5fPZH1M.js",import.meta.url),"utf8");
const fn=main.slice(main.indexOf("function jA(a,options={})"),main.indexOf("const Nd="));
function fixture({route=true,blocked=false}={}){
 const calls=[],els=new Map(),listeners=new Map(),state={show:true,blocked,opening:false};
 const roster=[{id:"A",slot:0,name:"A",record:{}},{id:"B",slot:2,name:"B",record:{}}];
 const elem=()=>{const classes=new Set(),children=[];return {
   className:"",classList:{toggle:(k,v)=>v?classes.add(k):classes.delete(k),contains:k=>classes.has(k),add:k=>classes.add(k),remove:k=>classes.delete(k)},children,
   set innerHTML(v){children.length=0;},dataset:{},setAttribute(){},appendChild(x){children.push(x);},insertAdjacentHTML(){},
   querySelector(){return elem();},closest(){return null;},focus(){},get textContent(){return "";},set textContent(v){},
 };};
 const Ve=id=>{if(!els.has(id))els.set(id,elem());return els.get(id);};
 Ve("options").classList.add("hidden");Ve("npc-dialog").classList.add("hidden");
 const document={createElement:elem,getElementById:Ve,querySelector:()=>Ve("slots").children[0]};
 const window={addEventListener:(name,fn)=>listeners.set(name,fn),removeEventListener:(name)=>listeners.delete(name)};
 let pad;
 const globals={Ve,document,window,js:()=>roster,bg:4,tt:false,isStandaloneGame:()=>true,noah:{routeEnabled:()=>route},
   renderCharacterSlot:()=>{},Cn:()=>{},characterSpriteLook:()=>{},Qs:()=>{},re:{},Ta:()=>{},IE:()=>{},Ui:()=>{},E1:()=>{},Ju:x=>x.name,vg:()=>1,
   gt:()=>state.show=true,ve:()=>state.show=false,gi:()=>state.show,d:x=>x,ro:(_,f)=>pad=f,qe:()=>calls.push("rename"),Ct:()=>{},JI:()=>calls.push("move"),QI:()=>calls.push("sort"),
   performance:{now:()=>100},Gt:{menu(){}},playEntryMusic(){},ga:()=>calls.push("delete"),aG:()=>calls.push("create"),openStandalonePvpBuild:()=>calls.push("pvp"),setTimeout:()=>{},
 };
 const built=new Function("g","calls","state",`const {${Object.keys(globals).join(",")}}=g;let jm;
 const southGateOpening=state.opening,cloudPlayBlocked=state.blocked;`+fn+';jA(p=>calls.push(p.id),{town:true});');
 built(globals,calls,state);
 const slots=()=>Ve("slots").children;
 const click=(slot,trusted=true)=>slots()[slot].onclick({isTrusted:trusted});
 return {calls,els,slots,click,state,roster,listeners,gamepad:p=>pad(p)};
}
test("first paint, refresh, synthetic selection and focus do not enter",()=>{
 const f=fixture();assert.deepEqual(f.calls,[]);f.listeners.get("ro-lang")();f.listeners.get("ro-local-save-imported")();
 f.click(2,false);assert.deepEqual(f.calls,[]);assert.equal(f.els.get("btn-play").classList.contains("hidden"),true);
});
test("one real selection enters exact chosen ID once; stale handlers cannot reenter",()=>{
 const f=fixture(),old=f.slots()[2].onclick;f.click(2);old({isTrusted:true});assert.deepEqual(f.calls,["B"]);
});
test("management selection, sorting and completion do not enter; next explicit click does",()=>{
 const f=fixture();f.els.get("btn-manage-characters").onclick();f.click(2);f.els.get("btn-sort").onclick();
 f.els.get("btn-manage-characters").onclick();assert.deepEqual(f.calls,["sort"]);f.click(2);assert.deepEqual(f.calls,["sort","B"]);
});
test("stale roster slot and blocked cloud progress cannot enter wrong character",()=>{
 const f=fixture();f.roster[1].id="C";f.click(2);assert.deepEqual(f.calls,[]);
 f.click(2);assert.deepEqual(f.calls,["C"]);
 const b=fixture({blocked:true});b.click(2);assert.deepEqual(b.calls,[]);
});
test("only the actual focused slot keyboard activation enters; general Enter and repeat do not",()=>{
 const f=fixture(),h=f.listeners.get("keydown");
 const event={isTrusted:true,key:"Enter",preventDefault(){},stopPropagation(){}};
 h({...event,target:{closest:()=>null}});h({...event,repeat:true,target:{closest:()=>f.slots()[2]}});
 assert.deepEqual(f.calls,[]);h({...event,target:{closest:()=>f.slots()[2]}});assert.deepEqual(f.calls,["B"]);
});
test("gamepad navigation changes selection but A explicitly enters",()=>{
 const f=fixture(),slot=f.slots()[2];slot.closest=()=>slot;
 // No browser click or focus is used to confirm the default highlighted character.
 f.gamepad({kind:"A",focused:slot});assert.deepEqual(f.calls,["B"]);
});
test("reentrant town call checks lock before touching party resume",async()=>{
 const code=main.slice(main.indexOf("async function enterStandaloneSouthGate("),main.indexOf("const saved = st(characterId);",main.indexOf("async function enterStandaloneSouthGate(")));
 const calls=[];await new Function("calls",`const southGateOpening=true,noah={routeEnabled:()=>{calls.push("route");return true;}},isStandaloneGame=()=>true;
 let standalonePartyResume={client:{close:()=>calls.push("closed")}};
 `+code+'};return enterStandaloneSouthGate("A",()=>{});')(calls);assert.deepEqual(calls,[]);
});
