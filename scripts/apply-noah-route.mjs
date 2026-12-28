import {readFileSync,writeFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {resolve} from "node:path";
const root=resolve(process.argv[2]??".");
const prefix="ro-survivors-frontend-2026-12-02/";
const baseMain="9e849cc942fdb770907515194b9dd7a33dcc458e";
const baseTown="8721220e06d88678a318c6b7c0ec408f4f78e250";
const blob=s=>createHash("sha1").update("blob "+Buffer.byteLength(s)+"\0").update(s).digest("hex");
const patch=(s,a,b)=>{if(s.split(a).length!==2)throw Error("Missing or ambiguous patch anchor: "+a.slice(0,110));return s.replace(a,b);};
function editMain(s){
  s=patch(s,'import { MAYA_WORLD_LOOT }','import * as noah from "../noah-route.js";\nimport { MAYA_WORLD_LOOT }');
  s=patch(s,'let southGateOpening = false;',`let noahSoloStarting = false;
async function startNoahSolo(characterId,onBack){
  if(noahSoloStarting||southGateSoloLaunching||W||standalonePartyLaunch)return;
  const current=st(characterId),saved=Ah(characterId);
  if(!current)return;
  if(saved&&saved.noahRouteVersion!==noah.ROUTE_VERSION){
    qe("諾亞測試路線","仍有舊版未結算遠征；請先以原有入口繼續或結算，不會覆寫。",[{label:"確定",primary:true}]);return;
  }
  noahSoloStarting=true;southGateSoloLaunching=true;
  try{
    Ws();await Zi(current,saved??undefined,saved?.difficulty??Nr(),noah.STAGE);
    if(!W||Ht?.id!==characterId||!W.noahRoute)throw Error("Noah field failed");
    W.southGateReturn=()=>enterStandaloneSouthGate(characterId,onBack,{noahArrival:true});
  }catch(error){cl();await enterStandaloneSouthGate(characterId,onBack,{noahArrival:true});
    qe("諾亞測試路線","無法載入野外，已返回主城。",[{label:"確定",primary:true}]);console.error(error);
  }finally{noahSoloStarting=false;southGateSoloLaunching=false;}
}
function installNoahReturn(game){
  const latch=noah.gateLatch("field",ta);
  const hint=noah.showRouteHint(document.body,"field");
  const tick=game.tick.bind(game);
  game.tick=(...args)=>{
    const result=tick(...args);
    if(W===game&&latch.poll(game.player,game.state==="playing"&&!game.player.dead&&!Js&&!game.world3d.loading)){
      queueMicrotask(()=>{
        if(W!==game||Js||game.player.dead||game.state!=="playing"){latch.release();return;}
        game.noahGateReturn=true;
        // Existing retreat settlement uses real collected loot and EXP. Never
        // call the reward writer independently or manufacture a victory.
        Pc(false,true);
      });
    }
    return result;
  };
  game.cleanup.push(()=>hint.destroy());
}
let southGateOpening = false;`);
  s=patch(s,'re.loadMap("prt_fild08"), Ta(Cn(character)', 'noah.routeEnabled() ? Promise.resolve(noah.makeMap("town")) : re.loadMap("prt_fild08"), Ta(Cn(character)');
  s=patch(s,'const spawn = townArrivalPoint(area);','const spawn = noah.routeEnabled()&&options.noahArrival ? noah.entry("town",ta) : townArrivalPoint(area);');
  s=patch(s,'lobby.player.y = spawn.y;','lobby.player.y = spawn.y;\n    if(noah.routeEnabled()&&options.noahArrival)noah.placeActor(lobby,"town",area,ta);');
  s=patch(s,'party: {\n        profile:', 'party: {\n        configLoader: noah.routeEnabled()?()=>noah.previewPartyConfig():undefined,\n        profile:');
  s=patch(s,'onExit: leave,\n      quick:', 'onExit: leave,\n      noahRoute: noah.routeEnabled() ? {onSolo:()=>startNoahSolo(characterId,onBack)} : null,\n      quick:');
  s=patch(s,'mountTownExtensions("prt_fild08");','mountTownExtensions(noah.routeEnabled()?noah.TOWN_MAP:"prt_fild08");');
  s=patch(s,'const character = st(characterId);\n  if (!character || character.dev || characterId === "dev") return "請使用一般角色加入隊伍。";','const character = st(characterId);\n  if(noah.routeEnabled()&&(mode!=="coop"||trip?.stage!==noah.STAGE))return "諾亞測試版目前只開放首張私人野外。";\n  if (!character || character.dev || characterId === "dev") return "請使用一般角色加入隊伍。";');
  s=patch(s,'const launch = {client, room, build, characterId, resuming,','const launch = {client, room, build, characterId, resuming, noahRoute:noah.routeEnabled()&&room.mode==="coop"&&room.trip.stage===noah.STAGE,');
  s=patch(s,'onReturn:()=>fromPlaza?os(characterId):enterStandaloneSouthGate(characterId,onBack)}','onReturn:()=>fromPlaza?os(characterId):enterStandaloneSouthGate(characterId,onBack,{noahArrival:noah.routeEnabled()&&room.mode==="coop"&&room.trip.stage===noah.STAGE})}');
  s=patch(s,'const stageScript = solo ? extensions.soloStage(s, m) : m;',`const nativeStageScript = solo ? extensions.soloStage(s, m) : m;
  const noahField=standalone&&s===noah.STAGE&&!!(noahSoloStarting||localParty?.noahRoute||e?.noahRouteVersion===noah.ROUTE_VERSION);
  const stageScript=noahField?{...nativeStageScript,map:noah.FIELD_MAP,start:noah.exits.field.arrival}:nativeStageScript;`);
  s=patch(s,'re.loadMap(m.map),\n        requireSheets', 'noahField ? Promise.resolve(re.maps.set(noah.FIELD_MAP,noah.makeMap("field"))) : re.loadMap(m.map),\n        requireSheets');
  s=patch(s,'W.standaloneParty=localParty,W.localStageLoot=', 'W.standaloneParty=localParty,W.noahRoute=noahField,W.localStageLoot=');
  s=patch(s,'return{v:1,savedAt:Date.now(),stage:this.stageId,','return{v:1,savedAt:Date.now(),stage:this.stageId,...this.noahRoute?{noahRouteVersion:noah.ROUTE_VERSION}:{},');
  s=patch(s,'if (standalone && localParty?.room.mode !== "pvp" && !i && !a.dev && a.id !== "dev") rememberExpeditionStage(a, s);','if(noahField&&W){if(!e)noah.placeActor(W,"field",W.map.walk,ta);installNoahReturn(W);}\n  if (standalone && localParty?.room.mode !== "pvp" && !i && !a.dev && a.id !== "dev") rememberExpeditionStage(a, s);');
  s=patch(s,'h(),worldBossResultScreen(r,a),','h(),r.noahGateReturn&&(Te("go-title").textContent="安全返回｜本次戰利品結算",Te("btn-restart").textContent="返回晨港城",notifyCloudCheckpoint()),worldBossResultScreen(r,a),');
  return s;
}
function editTown(s){
  s=patch(s,'import {DUEL_UI_ENABLED}', 'import * as noah from "./noah-route.js";\nimport {DUEL_UI_ENABLED}');
  s=patch(s,'quick = null, inspect = null })','quick = null, inspect = null, noahRoute = null })');
  s=patch(s,'const ui = createUI(lobby, area, onExit,','const ui = createUI(lobby, area, onExit,');
  s=patch(s,'  rooms = createTownRooms({lobby,root:ui.root,identity:whisperIdentity,name,',`  const routeLatch=noahRoute?noah.gateLatch("town",area.cellSize):null;
  const routeHint=noahRoute?noah.showRouteHint(document.body,"town"):null;
  let routeReady=false;
  if(noahRoute){
    ui.root.querySelector(".town-heading .ro-title").textContent="晨港城｜諾亞開發版";
    ui.root.querySelector(".town-place-body strong").textContent="共享主城 · 南門接續翠野";
    const image=ui.root.querySelector(".town-minimap-image img");image.src=lobby.map.minimap;image.alt="晨港城原創測試地形";
  }
  rooms = createTownRooms({lobby,root:ui.root,identity:whisperIdentity,name,`);
  s=patch(s,'const config = await (configLoader ?', 'let config = await (configLoader ?');
  s=patch(s,'const next = await createTownNetwork({ config,','if(noahRoute)config={...config,room:config.room+"-noah-route-v1"};\n      const next = await createTownNetwork({ config,');
  s=patch(s,'lobby.render = () => { render(); if (!disposed) {ui.frame();rooms.frame();} };',`lobby.render = () => {
    render();if(disposed)return;ui.frame();rooms.frame();
    if(!routeLatch||!routeReady||!routeLatch.poll(lobby.player,!document.querySelector(".overlay:not(.hidden)")))return;
    const room=partyUI?.room;
    if(!room){queueMicrotask(()=>{if(!disposed){void Promise.resolve(noahRoute.onSolo()).finally(()=>routeLatch.release());}});return;}
    if(room.mode!=="coop"||room.trip.stage!==noah.STAGE||room.phase!=="lobby"||room.leader!==partyUI.me||
      !room.members.every(member=>member.online&&member.ready)){
      routeHint.message("組隊出城：使用普通首張野外、全員準備，由隊長走入門區。");
      routeLatch.release();return;
    }
    if(!partyUI.start()){routeHint.message("隊伍尚未能出發，離開門區後再試。");routeLatch.release();}
  };`);
  s=patch(s,'disposed = true; bootGeneration++;','disposed = true; bootGeneration++; routeHint?.destroy();');
  s=patch(s,'  await partyReady;','  await partyReady; routeReady=true;');
  return s;
}
const files=[[prefix+"build/main-B5fPZH1M.js",baseMain,editMain],[prefix+"standalone-town.js",baseTown,editTown]];
const updated=files.map(([path,sha,edit])=>{
  const full=resolve(root,path),old=readFileSync(full,"utf8");
  if(blob(old)!==sha)throw Error("Baseline mismatch; refusing to modify "+path+" ("+blob(old)+")");
  return {full,path,content:edit(old)};
});
for(const {full,path,content} of updated){writeFileSync(full,content);console.log(path+" "+blob(content));}
