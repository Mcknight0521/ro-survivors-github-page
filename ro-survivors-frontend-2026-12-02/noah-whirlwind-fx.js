// Visual-only effect renderer. No game state, RNG, audio, damage, or network writes.
// Official candidate: BrokenDesk, MAGICAL X SPIRAL Effects preview #04,
// Effekseer CC0 collection. Original GIF frames 2–13, background removed.
// https://effekseer.github.io/en/contributes/MAGICALxSPIRAL/index.html
export const SPIRAL_ATLAS = new URL("./assets/noah-whirlwind/spiral04-atlas.png", import.meta.url).href;
const TAU = Math.PI * 2;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const mod = x => ((x % 1) + 1) % 1;

export class WhirlwindClock {
  constructor(){this.start=null;this.last=0;this.phase=0;}
  sample(now,start,interval){
    if(!Number.isFinite(now)||!Number.isFinite(start))return 0;
    if(this.start!==start||now<this.last){this.start=start;this.last=now;this.phase=0;return 0;}
    const seconds=Number.isFinite(interval)?clamp(interval,.12,2):1;
    this.phase=mod(this.phase+Math.max(0,now-this.last)/seconds);
    this.last=now;
    return this.phase;
  }
}
export function officialLayers(phase) {
  return [mod(phase),mod(phase+.5)].map(p=>({
    frame:Math.min(11,Math.floor(p*12)),
    opacity:.82*Math.pow(Math.sin(p*Math.PI),.8)
  }));
}
export function paintOfficialWhirlwind(ctx,atlas,center,radius,phase){
  if(!atlas||!(atlas.naturalWidth||atlas.width)||!(atlas.naturalHeight||atlas.height)||!(radius>0))return false;
  ctx.save();
  ctx.globalCompositeOperation="lighter";
  ctx.imageSmoothingEnabled=true;
  for(const {frame,opacity} of officialLayers(phase)){
    ctx.globalAlpha=opacity;
    ctx.drawImage(atlas,frame%4*200,Math.floor(frame/4)*200,200,200,
      center.x-radius,center.y-radius*1.24,radius*2,radius*2);
  }
  ctx.restore();
  return true;
}

// Original Noah candidate: a steel blade, cold cutting edge, thin warm metal glints,
// and a tapered, fading trail. The sweep is projected in a tilted horizontal plane.
export function paintOriginalWhirlwind(ctx,center,radius,phase){
  if(!(radius>0))return;
  const theta=phase*TAU, tilt=.18*Math.sin(theta);
  ctx.save();
  ctx.translate(center.x,center.y);
  ctx.scale(radius,radius);
  ctx.globalCompositeOperation="lighter";
  const project=(a,r,h=0)=>{
    const x=Math.cos(a)*r, d=Math.sin(a)*r, z=h+d*tilt;
    const w=1/(1-.075*d);
    return [x*w,(d*.54-z*.65-.10)*w];
  };
  const point=(a,r,h)=>ctx.lineTo(...project(a,r,h));
  function sweep(head,span,inner,outer,color,opacity){
    ctx.beginPath();
    const slices=42;
    for(let i=0;i<=slices;i++){
      const u=i/slices;
      point(head-span*u,outer-.09*u,.018*Math.sin(u*Math.PI));
    }
    for(let i=slices;i>=0;i--){
      const u=i/slices;
      const taper=Math.pow(1-u,.85);
      point(head-span*u,outer-.09*u-(outer-inner)*taper*(.55+.45*Math.sin(Math.PI*u)),0);
    }
    ctx.closePath();ctx.fillStyle=color;ctx.globalAlpha=opacity;ctx.fill();
  }
  sweep(theta,4.8,.64,.99,"#398cbc",.24);
  sweep(theta-.08,3.9,.70,.99,"#69cde0",.42);
  sweep(theta,3.1,.82,.99,"#c8f5ee",.70);
  sweep(theta,2.48,.965,1,"#fff4d2",.90);
  sweep(theta-.37,2.5,.68,.76,"#6cbdd7",.20);
  // Steel weapon silhouettes fading along the last part of its path.
  function blade(a,alpha,main){
    ctx.globalAlpha=alpha;
    ctx.beginPath();
    point(a-.055,.25,.018);point(a-.11,.69,.028);point(a,.98,.02);
    point(a+.072,.70,-.02);point(a+.045,.25,-.02);
    ctx.closePath();ctx.fillStyle=main?"#b8d8e3":"#539ab8";ctx.fill();
    if(main){
      ctx.beginPath();point(a-.055,.25,.018);point(a-.11,.69,.028);point(a,.98,.02);
      point(a+.006,.36,.008);ctx.closePath();ctx.fillStyle="#fff7df";ctx.fill();
      ctx.beginPath();point(a-.30,.19,0);point(a+.25,.19,.018);
      point(a+.16,.23,0);point(a-.22,.23,0);ctx.closePath();ctx.fillStyle="#dcb76a";ctx.fill();
    }
  }
  for(let i=5;i>=1;i--)blade(theta-i*.23,.21*(1-i/6),false);
  blade(theta,.94,true);
  // Sparse tip glints orbit behind the cutting edge, with no hit implication.
  for(let i=0;i<7;i++){
    const q=(i+.5)/7,a=theta-2.8*q,r=.94+.018*Math.sin(i*2.1);
    const [x,y]=project(a,r,.03*Math.cos(i*1.7));
    ctx.globalAlpha=.66*(1-q);ctx.fillStyle=i%3?"#a9ecf8":"#ffe5a0";
    ctx.beginPath();ctx.arc(x,y,.008+.013*(1-q),0,TAU);ctx.fill();
  }
  ctx.restore();
}

export function createWhirlwindPainter(){
  const atlas=typeof Image!=="undefined"?new Image():null;
  if(atlas){atlas.decoding="async";atlas.src=SPIRAL_ATLAS;}
  const clock=new WhirlwindClock();
  return {clock,draw(ctx,center,radius,now,start,interval,mode){
    const phase=clock.sample(now,start,interval);
    if(mode==="official"&&paintOfficialWhirlwind(ctx,atlas,center,radius,phase))return true;
    if(mode==="official")return false;
    paintOriginalWhirlwind(ctx,center,radius,phase);
    return true;
  }};
}
