// Noah development route V0.1 — original map geometry and routing only.
// Uses the host application's existing character/combat/persistence systems.
export const ROUTE_VERSION = "noah-route-v0.1";
export const FIELD_MAP = "noah_meadow_v1";
export const STAGE = "prontera"; // existing first-field combat data, not the map.
export const TOWN_MAP = "noah_harbor_v1";
// All standard standalone entry points use the harbor. ?noah=0 restores the legacy plaza.
export const routeEnabled = (search=location.search) => new URLSearchParams(search).get("noah") !== "0";
export function townConfig(config) {
  const room = config.room + "-noah-route-v1";
  if (!/^[a-z0-9-]{1,80}$/.test(room)) throw Error("Invalid Noah town room");
  return {...config, room};
}
export function partyLoader(host=location.hostname) {
  // On the hosted game the native loader resolves the existing relative config.
  if (host === "mcknight0521.github.io") return undefined;
  return () => previewPartyConfig(host);
}
export function labelEntrances(root,enabled=routeEnabled()) {
  for (const id of ["sp-town","btn-town","lobby-town"]) {
    const button = root.getElementById(id);
    if (button) button.textContent = enabled ? "諾亞｜進入晨港城" : "南門組隊聊天";
  }
}
const scenes = {
  town: { name:TOWN_MAP, width:120, height:60, gate:[174,94], arrival:[174,88], facing:[0,-1] },
  field: { name:FIELD_MAP, width:80, height:80, gate:[80,25], arrival:[80,31], facing:[0,1] }
};
export const exits = Object.freeze({
  town: Object.freeze({destination:"field", ...scenes.town}),
  field: Object.freeze({destination:"town", ...scenes.field})
});
const center = (a, size) => ({x:(a[0]+.5)*size,y:(a[1]+.5)*size});
export const entry = (scene,size) => ({...center(exits[scene].arrival,size), facingX:exits[scene].facing[0],facingY:exits[scene].facing[1]});
const within = (x,y,gate) => Math.abs(x-gate[0])<=1 && Math.abs(y-gate[1])<=1;
const block = (scene,x,y,extended) => {
  // Independent original rectilinear town plan. The south avenue and meadow
  // return corridor are protected. Dimensions are map geometry, not game stats.
  if(scene==="town") {
    if(x<132||x>232||y<20||y>112)return true;
    return ((x>=142&&x<=154)||(x>=196&&x<=210))&&((y>=31&&y<=40)||(y>=68&&y<=80));
  }
  if(extended&&x>=158){
    if(x<162)return y<76||y>84;
    if(x<234)return y<36||y>=124||
      (x>=180&&x<192&&y>=48&&y<72)||(x>=206&&x<220&&y>=86&&y<108);
    if(x<242)return y<56||y>64;
    return x>=306||y<22||y>=96||
      ((x>=254&&x<264)||(x>=284&&x<294))&&((y>=32&&y<50)||(y>=68&&y<84));
  }
  return x<2||y<2||x>=158||y>=158||
    ((x>=38&&x<=49)||(x>=105&&x<=118))&&((y>=48&&y<=59)||(y>=96&&y<=108));
};
export function geometry(scene,extended=false) {
  if(!Object.hasOwn(exits,scene))throw Error("Unknown Noah scene");
  extended=extended&&scene==="field";
  const {height,gate}=exits[scene],width=extended?154:exits[scene].width, w=width*2,h=height*2;
  const mask=new Uint8Array(w*h);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++)mask[y*w+x]=block(scene,x,y,extended)?0:1;
  const type=(x,y)=>{
    const gx=x*2,gy=y*2;
    if(within(gx,gy,gate)||within(gx+1,gy+1,gate))return 3;
    if(scene==="town"&&Math.abs(gx-174)<=6)return 1;
    if(scene==="town"&&gy>=49&&gy<=61&&gx>=136&&gx<=226)return 1;
    if(extended&&gx>=78){
      if(!mask[gy*w+gx])return 2;
      if(gx>=242)return Math.abs(gy-60)<=2&&gx<=278?7:6;
      if((Math.abs(gy-80)<=2&&gx<=202)||(Math.abs(gx-202)<=2&&gy>=58&&gy<=82)||(Math.abs(gy-60)<=2&&gx>=202))return 1;
      if(gx>=162)return 4;
    }
    if(scene==="field"&&Math.abs(gx-80)<=3)return 1;
    if(!mask[gy*w+gx])return 2;
    return 0;
  };
  const tiles=new Uint8Array(width*height);
  for(let y=0;y<height;y++)for(let x=0;x<width;x++)tiles[y*width+x]=type(x,y);
  return {width,height,walk:{w,h,mask},tiles};
}
export function validLanding(scene,walk,size) {
  const p=entry(scene,size), x=Math.floor(p.x/size),y=Math.floor(p.y/size);
  return x>=0&&y>=0&&x<walk.w&&y<walk.h&&walk.mask[y*walk.w+x]===1;
}
// Trigger on entry rather than elapsed time. A failed transition only rearms
// after the actor leaves the gate. No frame-loop retries or return bounce.
export function gateLatch(scene,size) {
  let armed=false,busy=false;
  return {
    poll(player,eligible=true) {
      if(!player||!Number.isFinite(player.x)||!Number.isFinite(player.y))return false;
      const inside=within(Math.floor(player.x/size),Math.floor(player.y/size),exits[scene].gate);
      if(!inside){if(!busy)armed=true;return false;}
      if(!armed||busy||!(typeof eligible==="function"?eligible():eligible))return false;
      armed=false;busy=true;return true;
    },
    release(){busy=false;}
  };
}
export function placeActor(actor,scene,walk,size) {
  if(!validLanding(scene,walk,size))throw Error("Blocked Noah arrival");
  Object.assign(actor.player,entry(scene,size));
  actor.keys?.clear();actor.movePath=null;
}
function canvas(width,height) {
  const c=document.createElement("canvas");c.width=width;c.height=height;return c;
}
function texture(c){return {source:{resource:c}};}
export const wildNames=[null,FIELD_MAP,"noah_deep_v1","noah_cave_v1"];
export function makeMap(scene,extended=false,zone=0) {
  const spec=exits[scene],{width,height,walk,tiles}=geometry(scene,extended);
  if(zone){
    const min=[0,0,158,236][zone],max=[0,158,236,308][zone];
    for(let i=0;i<walk.mask.length;i++)if(i%walk.w<min||i%walk.w>=max)walk.mask[i]=0;
    for(let i=0;i<tiles.length;i++){
      const x=i%width*2,y=Math.floor(i/width)*2;
      if(x<min||x>=max){tiles[i]=2;continue}
      if((zone===1&&x===156&&y===80)||(zone===2&&(x===160&&y===80||x===234&&y===60))||(zone===3&&x===238&&y===60))tiles[i]=3;
    }
  }
  const atlas=canvas(extended?256:128,32),ctx=atlas.getContext("2d");
  const colors=scene==="town"?["#729076","#c5ac85","#52605d","#ecbd53"]:["#739655","#bb9e6b","#557541","#ecbd53"];
  if(extended)colors.push("#426c54","#5a6147","#685344","#b18254");
  for(let i=0;i<colors.length;i++){
    ctx.fillStyle=colors[i];ctx.fillRect(i*32,0,32,32);
    for(let j=0;j<25;j++){ctx.fillStyle=j%2?"#ffffff13":"#182b251b";ctx.fillRect(i*32+(j*13)%28,(j*7)%28,4,3);}
    if(i===1){ctx.strokeStyle="#715c4350";ctx.strokeRect(i*32+1,1,30,30);}
    if(i===3){ctx.fillStyle="#f8e5a2";ctx.fillRect(i*32+4,4,24,24);ctx.fillStyle="#586d50";ctx.fillRect(i*32+9,9,14,14);}
  }
  const light=canvas(2,2),lc=light.getContext("2d");lc.fillStyle="black";lc.fillRect(0,0,2,2);
  const shade=canvas(2,2),sc=shade.getContext("2d");sc.fillStyle="white";sc.fillRect(0,0,2,2);
  const cells=new Float32Array(width*height*8),heights=new Float32Array(width*height*4);
  const walls=[];
  const mini=canvas(width*2,height*2),mc=mini.getContext("2d");
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const i=y*width+x,k=tiles[i], u=(k*32+1)/atlas.width,v=(k*32+31)/atlas.width;
    cells.set([u,1/32,v,1/32,u,31/32,v,31/32],i*8);
    mc.fillStyle=colors[k];mc.fillRect(x*2,y*2,2,2);
    // Raise only fully collision-blocked structures, with walls and roof.
    const a=y*2*walk.w+x*2;
    if(k!==2||x<2||y<2||x>=width-2||y>=height-2||walk.mask[a]||walk.mask[a+1]||walk.mask[a+walk.w]||walk.mask[a+walk.w+1])continue;
    const raised=(extended&&x>=79&&(walk.mask[a-2]||walk.mask[a+2]||walk.mask[a-2*walk.w]||walk.mask[a+2*walk.w]))||(scene==="town"&&x>=71&&x<=105&&y>=15&&y<=41)||(scene==="field"&&x>=19&&x<=59&&y>=24&&y<=54);
    if(!raised)continue;
    heights.fill(-14,i*4,i*4+4);
    const wall=(ax,ay,bx,by)=>walls.push(ax,ay,0,bx,by,0,ax,ay,-14,bx,by,-14,u,1/32,v,1/32,u,31/32,v,31/32);
    wall(x,y,x+1,y);wall(x+1,y,x+1,y+1);wall(x+1,y+1,x,y+1);wall(x,y+1,x,y);
  }
  return {name:zone?wildNames[zone]:spec.name,width,height,zoom:10,cells,heights,walls:new Float32Array(walls),walk,
    atlas:texture(atlas),shadow:texture(shade),light:texture(light),warps:[],fires:[],effects:[],lights:[],
    minimap:mini.toDataURL(),start:spec.arrival,center:[0,0]};
}
export function showRouteHint(root,scene){
  const el=document.createElement("div");
  el.style.cssText="position:fixed;left:50%;bottom:18%;width:max-content;max-width:80vw;text-align:center;transform:translateX(-50%);padding:8px 13px;background:#172c27ed;color:#ffedba;border:1px solid #dbb968;border-radius:5px;z-index:10;pointer-events:none;font:14px sans-serif";
  el.classList.add("noah-route-hint");
  el.textContent=scene==="town"?"晨港城　沿大道向南走，穿過金色城門前往翠野":"翠野　沿小徑向北走，穿過金色城門回城";
  root.append(el);
  return {track(){el.classList.add("noah-tracking")},message(text){el.textContent=text;},destroy(){el.remove();}};
}
// Local development uses its own service. Other preview hosts stay disconnected.
export function previewPartyConfig(host=location.hostname) {
  return {enabled:host==="127.0.0.1"||host==="localhost",serverUrl:"http://127.0.0.1:8798/"};
}
