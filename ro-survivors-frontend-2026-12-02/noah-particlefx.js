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
  1:{src:"./whirlwind-orange.webp",cols:5,rows:5,scale:1.57,ay:.5},
  11:{src:"./hex-shield.webp",cols:9,rows:8,scale:1,ay:.5}
};
// Project only the character, excluding weapon swings, familiars and wings.
export function bodyPose(player,project){
  const layers=player.sprite?.sprites;
  let top=0,bottom=0;
  for(const role of ["body","head","hg0","hg1","hg2"]){
    const layer=layers?.get?.(role);
    if(!layer?.visible||!(layer.height>0)||!Number.isFinite(layer.anchor?.y))continue;
    const y=(layer.y??0)-layer.height*layer.anchor.y;
    top=Math.min(top,y);
    if(role==="body")bottom=Math.max(0,y+layer.height);
  }
  if(bottom-top<32){top=-88;bottom=0}
  const foot=project(player,-bottom),head=project(player,-top);
  const point=f=>({x:foot.x+(head.x-foot.x)*f,y:foot.y+(head.y-foot.y)*f});
  const height=Math.hypot(head.x-foot.x,head.y-foot.y);
  // Shield rim spans about 71% of the sprite width.
  return {waist:point(.43),center:point(.5),diameter:height*1.76,height};
}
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
// Mask the source once so the terrain and player under the spin stay intact.
const softened=new WeakMap();
function softSpin(image,grid){
  if(typeof document==="undefined")return image;
  if(softened.has(image))return softened.get(image);
  const sheet=document.createElement("canvas");
  sheet.width=image.naturalWidth;sheet.height=image.naturalHeight;
  const c=sheet.getContext("2d");
  if(!c)return image;
  c.drawImage(image,0,0);
  c.drawImage(image,0,0);c.globalCompositeOperation="lighter";
  c.globalAlpha=.85;c.drawImage(image,0,0);c.globalAlpha=1;
  c.globalCompositeOperation="destination-out";
  const w=sheet.width/grid.cols,h=sheet.height/grid.rows;
  for(let i=0;i<presets[1].frames;i++){
    const x=(i%grid.cols+.5)*w,y=(Math.floor(i/grid.cols)+.53)*h;
    const r=Math.min(w*.22,h*.46);
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,"rgba(0,0,0,.65)");
    g.addColorStop(.4,"rgba(0,0,0,.58)");
    g.addColorStop(1,"transparent");
    c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
  }
  softened.set(image,sheet);
  if(typeof createImageBitmap==="function")createImageBitmap(sheet).then(bitmap=>softened.set(image,bitmap)).catch(()=>{});
  return sheet;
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
      const source=n===1&&assets===sheets?softSpin(image,grid):image;
      const {x,y,w,h}=rect,dw=width*(grid.scale??1),dh=dw*h/w;
      ctx.save();
      try{
        ctx.translate(point.x,point.y);ctx.rotate(angle);
        ctx.globalCompositeOperation=grid.blend??"source-over";
        ctx.globalAlpha=opacity;
        const left=-dw*(grid.ax??.5),top=-dh*(grid.ay??.5);
        ctx.drawImage(source,x,y,w,h,left,top,dw,dh);
        // Reuse the same frame to reinforce translucent pixels without a second timer.
        if(assets===sheets&&source===image){
          ctx.globalAlpha=opacity*(n===11?.78:1);
          ctx.drawImage(source,x,y,w,h,left,top,dw,dh);
          if(n!==11){
            ctx.globalCompositeOperation="lighter";
            ctx.globalAlpha=opacity*(n===0?.42:.85);
            ctx.drawImage(source,x,y,w,h,left,top,dw,dh);
          }
        }
        return true;
      }catch{ready.delete(n);return false}finally{ctx.restore()}
    }
  };
}

// A short projected path must not shrink the entire atlas to a few pixels.
export function paintCharge(ctx,sprites,a,b,scale,age){
  const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy),angle=Math.atan2(dy,dx);
  if(!Number.isFinite(len+scale+age)||age<0||age>=29/30)return false;
  if(age<.43&&len>0){
    ctx.save();
    try{
      ctx.translate(a.x,a.y);ctx.rotate(angle);ctx.lineCap="round";
      const fade=(1-age/.43)**1.5;
      for(const [color,w,alpha] of [["#4a188e",.44,.65],["#b386ff",.23,.94],["#fffaff",.075,1]]){
        ctx.strokeStyle=color;ctx.lineWidth=Math.max(1.5,scale*w);ctx.globalAlpha=fade*alpha;
        ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(len,0);ctx.stroke();
      }
    }finally{ctx.restore()}
  }
  // Frames 14–29 have the slash centred at about 62% of the cell.
  const width=Math.max(4.4*scale,len*1.13,94);
  const f=age<13/30?.5:1-.12*width*1.12/Math.max(len,1);
  const center={x:a.x+dx*f,y:a.y+dy*f};
  return sprites.draw(ctx,2,age,center,width,angle);
}
