// Decisions only. All waypoints are checked against the current map.
export const qualityNames=["普通","優良","稀有","史詩","傳說","遺物"];
export function qualities(values){
 return Array.isArray(values)?[...new Set(values.filter(q=>Number.isInteger(q)&&q>=0&&q<qualityNames.length))]:[];
}
export function wants(drop,selected){
 if(!selected?.length||drop.kind==="card"||drop.kind==="drop"&&drop.value===1)return true;
 if(drop.kind!=="loot"&&drop.kind!=="drop")return true;
 const q=drop.quality;
 return !Number.isInteger(q)||q<0||q>=qualityNames.length||selected.includes(q);
}
const dist=(a,b)=>Math.hypot(b.x-a.x,b.y-a.y);
function segment(c,a,b,mobs){
 const g=c.game,u=c.size,B=g.bounds;
 if(!Number.isFinite(b.x+b.y)||B&&(b.x<B.x0||b.y<B.y0||b.x>B.x1||b.y>B.y1))return false;
 if(g.walk&&!g.walk.lineClear(a.x,a.y,b.x,b.y))return false;
 const dx=b.x-a.x,dy=b.y-a.y,dd=dx*dx+dy*dy;
 if(c.warnings.size){
  const count=Math.max(1,Math.ceil(Math.sqrt(dd)/Math.max(1,u/4)));
  for(let j=1;j<=count;j++)for(const w of c.warnings)
   if(w.inside(a.x+dx*j/count,a.y+dy*j/count))return false;
 }
 for(const m of mobs){
  const r=(m.def?.radius||0)+.35*u;
  const t=Math.max(0,Math.min(1,((m.x-a.x)*dx+(m.y-a.y)*dy)/(dd||1)));
  if(Math.hypot(a.x+t*dx-m.x,a.y+t*dy-m.y)<Math.min(dist(a,m),r)-.01)return false;
 }
 return true;
}
export function safeRoute(c,path,mobs=[]){
 let a=c.game.player;
 if(!path?.length)return false;
 for(const b of path){if(!segment(c,a,b,mobs))return false;a=b}
 return true;
}
// Bounded search permits a sideways first step when straight retreats all fail.
export function cornerRoute(c,mobs,blocked){
 const g=c.game,p=g.player,u=c.size,step=Math.max(8,u*.75);
 const queue=[{x:p.x,y:p.y,i:0,j:0,path:[]}],seen=new Set([0]);
 const gap=q=>{let d=Infinity;for(const m of mobs)d=Math.min(d,dist(q,m)-(m.def.radius||0));return d};
 let best=null,score=gap(p)+u*.05;
 for(let k=0;k<queue.length&&k<64;k++){
  const a=queue[k];if(a.path.length>=6)continue;
  for(const [di,dj] of [[1,0],[0,1],[-1,0],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]]){
   const i=a.i+di,j=a.j+dj,key=i*32+j;
   if(seen.has(key))continue;
   const b={x:p.x+step*i,y:p.y+step*j};
   if(!k&&blocked&&(b.x-p.x)*blocked.x+(b.y-p.y)*blocked.y>.8*dist(p,b))continue;
   if(!segment(c,a,b,mobs))continue;
   seen.add(key);
   const path=a.path.concat(b),value=gap(b)-path.length*u*.07;
   if(value>score){score=value;best=path}
   queue.push({...b,i,j,path});
  }
 }
 return best;
}
export function escapeCorner(c,near){
 const g=c.game;
 if(g.time<c.retryCorner)return false;
 c.retryCorner=g.time+.38;
 const mobs=near.slice();
 if(c.target&&c.target.hp>0&&!mobs.includes(c.target))mobs.push(c.target);
 const route=cornerRoute(c,mobs,c.blockedDir);
 c.blockedDir=null;
 if(!route)return false;
 c.approach=null;c.detour=c.kitePath=g.movePath=route;
 return true;
}
export function stalled(c){
 const g=c.game,p=g.player,to=g.movePath?.[0];
 if(!to){c.anchor=null;return false}
 if(!c.anchor||dist(c.anchor,p)>Math.max(3,c.size*.14)){
  c.anchor={x:p.x,y:p.y,time:g.time};return false;
 }
 if(g.time-c.anchor.time<.48)return false;
 const d=dist(p,to)||1;
 c.blockedDir={x:(to.x-p.x)/d,y:(to.y-p.y)/d};c.anchor=null;
 c.approach=c.detour=c.kitePath=g.movePath=null;c.retryCorner=0;
 return true;
}
export function seekBlessing(c,enabled){
 const g=c.game,items=c.shrines?.drops;
 function cancel(){
  if(c.seekPath&&c.seekPath===g.movePath)g.movePath=null;
  c.seekPath=c.seekTarget=null;
 }
 if(!enabled||!c.auto||c.manualMove||g.noahManual||!items?.length){cancel();return false}
 if(c.seekPath&&c.seekPath===g.movePath&&g.movePath?.length&&items.includes(c.seekTarget)&&g.time<c.seekNext)return true;
 if(g.time<c.seekNext){if(!items.includes(c.seekTarget))cancel();return false}
 c.seekNext=g.time+.35;
 if(c.seekPath&&c.seekPath===g.movePath&&stalled(c)&&c.seekTarget)c.seekTarget.retry=g.time+2;
 cancel();
 const p=g.player,u=c.size;
 const mobs=g.enemies.filter(m=>!m.dead&&m.hp>0&&m.def?.damage!==0&&dist(p,m)<12*u);
 const targets=items.filter(b=>!(b.retry>g.time)&&g.inView(b.x,b.y)).sort((a,b)=>dist(a,p)-dist(b,p));
 for(const t of targets.slice(0,3)){
  const route=g.walk?.pathTo?g.walk.pathTo(p.x,p.y,t.x,t.y):[{x:t.x,y:t.y}];
  if(!route?.length||route.length>32||!safeRoute(c,route,mobs)||dist(route.at(-1),t)>u){t.retry=g.time+1;continue}
  c.approach=null;c.seekTarget=t;c.seekPath=g.movePath=route;return true;
 }
 return false;
}
