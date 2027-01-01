// Register only validated, licensed sheets. No requests for missing artwork.
export const presets={
  0:{name:"sword-clash-sparks",frames:30,loop:false},
  1:{name:"whirlwind",frames:24,loop:true},
  2:{name:"dash-strike",frames:29,loop:false},
  11:{name:"hex-shield",frames:72,loop:true}
};
const sheets={
  2:{src:"./dash-strike-sheet.png",cols:6,rows:5,scale:1.12,ay:64/172},
  0:{src:"./sword-clash-sparks.webp",cols:6,rows:5,scale:1.32},
  1:{src:"./whirlwind-orange.webp",cols:5,rows:5,scale:1.57,ay:.49},
  11:{src:"./hex-shield.webp",cols:9,rows:8,scale:1.18,ay:.56}
};
export function frameRect(n,image,grid,time){
  const preset=presets[n];
  if(!preset||!Number.isFinite(time)||time<0)return null;
  const {frames,loop}=preset,cols=grid.cols,rows=grid.rows;
  if(![cols,rows,image.naturalWidth,image.naturalHeight].every(x=>Number.isSafeInteger(x)&&x>0)||
    cols*rows<frames||image.naturalWidth%cols||image.naturalHeight%rows)return null;
  const i=Math.floor(time*30+1e-8);
  if(!loop&&i>=frames)return null;
  const frame=i%frames,w=image.naturalWidth/cols,h=image.naturalHeight/rows;
  return {x:frame%cols*w,y:Math.floor(frame/cols)*h,w,h};
}
export function createParticleFX(job,assets=sheets,make=()=>new Image()){
  const ready=new Map();
  for(const n of job===0?[0,1,2]:job===2?[11]:[]){
    const grid=assets[n];
    if(!grid)continue;
    const image=make();
    image.onload=()=>{if(frameRect(n,image,grid,0))ready.set(n,{image,grid})};
    image.src=new URL(grid.src,import.meta.url).href;
  }
  return {
    has:n=>ready.has(n),
    duration:e=>ready.has(e.n)&&(e.n===0||e.n===2&&e.travel)?presets[e.n].frames/30:.56,
    draw(ctx,n,time,point,width,angle=0,opacity=1){
      const item=ready.get(n);
      if(!item||!(width>0)||![point.x,point.y,width,angle,opacity].every(Number.isFinite))return false;
      const {image,grid}=item,rect=frameRect(n,image,grid,time);
      if(!rect)return false;
      const {x,y,w,h}=rect,dw=width*(grid.scale??1),dh=dw*h/w;
      ctx.save();
      try{
        ctx.translate(point.x,point.y);ctx.rotate(angle);
        ctx.globalCompositeOperation=grid.blend??"source-over";
        ctx.globalAlpha=opacity;
        ctx.drawImage(image,x,y,w,h,-dw*(grid.ax??.5),-dh*(grid.ay??.5),dw,dh);
        return true;
      }catch{ready.delete(n);return false}finally{ctx.restore()}
    }
  };
}
