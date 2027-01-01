// Training only. Timers use the map's simulation clock and survive a resume.
export const rules=Object.freeze({attack:.4,cast:.4,speed:.2,area:.5,life:100,lightning:1000,radius:4});
const hues={威力:"#ffb560",魔力:"#70beff",狂暴:"#ff647b",神速:"#ffe776",生命:"#70f7ab",擴張:"#e792ff",雷霆:"#8ce9ff"};
const names=Object.keys(hues);
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const pos=b=>Number.isFinite(b?.x)&&Number.isFinite(b?.y);
export class Shrines{
 constructor(c,s){
  this.c=c;this.g=c.game;this.cfg=rules;this.seen=new WeakSet();
  this.until={};this.next={};
  this.drops=(Array.isArray(s?.drops)?s.drops:[]).filter(b=>pos(b)&&names.includes(b.name)).map(({x,y,name})=>({x,y,name}));
  for(const n of names)if(Number.isFinite(s?.until?.[n])){
    this.until[n]=s.until[n];
    if(Number.isFinite(s.next?.[n]))this.next[n]=Math.max(s.next[n],this.until[n]-19);
  }
 }
 checkpoint(){
  if(this.queued)return;
  this.queued=true;
  queueMicrotask(()=>{this.queued=false;this.c.onCheckpoint?.()});
 }
 save(){
  return {drops:this.drops.map(({x,y,name})=>({x,y,name})),until:{...this.until},next:{...this.next}};
 }
 active(name){return this.until[name]>this.g.time}
 visible(){return this.drops.length>0}
 kill(m){
  if(!m?.elite||m.trap||!pos(m)||this.seen.has(m))return;
  this.seen.add(m);
  const g=this.g,random=g.noahShrineRandom??Math.random;
  if(random()>=.02)return;
  let {x,y}=m;
  if(g.walk?.reachable&&!g.walk.reachable(x,y))[x,y]=g.walk.nearestReachable(x,y)??[g.player.x,g.player.y];
  this.drops.push({x,y,name:names[Math.floor(random()*names.length)]});
  this.checkpoint();
 }
 activate(name){
  const now=this.g.time;
  if(!this.active(name)&&(name==="生命"||name==="雷霆"))this.next[name]=now+1;
  this.until[name]=now+20;
  this.c.kit?.notice(name+"祝福");
  this.checkpoint();
 }
 tick(collect){
  const g=this.g,now=g.time;
  if(g.state!=="playing")return;
  for(const n of ["生命","雷霆"]){
   if(g.player.dead){if(this.next[n]<=now)this.next[n]=now+1;continue}
   while(this.next[n]<=now&&this.next[n]<=this.until[n]){
    this.next[n]++;
    if(n==="雷霆")this.c.kit?.thunderPulse();
    else if(g.hp<g.stats.maxHp)g.healPlayer(rules.life);
   }
  }
  if(!collect||g.player.dead)return;
  for(let i=this.drops.length-1;i>=0;i--){
   const b=this.drops[i],p=g.player;
   if(dist(b,p)>Math.max(10,this.c.size*.8)||g.walk&&!g.walk.lineClear(p.x,p.y,b.x,b.y))continue;
   this.drops.splice(i,1);this.activate(b.name);
  }
 }
 labels(){return names.filter(n=>this.active(n)).map(n=>n+Math.ceil(this.until[n]-this.g.time))}
 draw(ctx,project){
  const g=this.g;
  const paint=(b,name)=>{
   if(!g.inView(b.x,b.y))return;
   const q=project(b),x=q.x,y=q.y,col=hues[name],h=24+Math.sin(g.time*3+b.x)*2;
   ctx.save();ctx.globalCompositeOperation="source-over";
   ctx.lineWidth=2;ctx.strokeStyle=col;ctx.fillStyle="#132341d9";
   ctx.beginPath();ctx.ellipse(x,y,15,6,0,0,Math.PI*2);ctx.fill();ctx.stroke();
   ctx.beginPath();ctx.moveTo(x,y-h-12);ctx.lineTo(x+9,y-h);ctx.lineTo(x,y-h+14);ctx.lineTo(x-9,y-h);ctx.closePath();ctx.fill();ctx.stroke();
   ctx.fillStyle=col;ctx.fillRect(x-2,y-h-5,4,10);
   ctx.font="bold 13px sans-serif";ctx.textAlign="center";ctx.strokeStyle="#10172e";ctx.lineWidth=3;
   ctx.strokeText(name+"祭壇",x,y-h-17);ctx.fillText(name+"祭壇",x,y-h-17);ctx.restore();
  };

  for(const b of this.drops)paint(b,b.name);
 }
}
