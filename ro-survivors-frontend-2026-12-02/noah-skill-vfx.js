// Noah original, deterministic Canvas VFX. All inputs are read-only snapshots of
// gameplay events; no RNG, hit queries, damage multipliers, timers or targets.
const TAU=Math.PI*2,clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const themes=[
 ["#fff7d7","#efb46d","#8a492b"],["#effcff","#75dfff","#33639d"],["#fff2c9","#e8a96c","#986b4d"],["#fff4c8","#c7a46d","#524039"],
 ["#efffd4","#77e5a0","#277e6f"],["#ffd4df","#ef6380","#86334d"],["#d9fff5","#62edd4","#346a8e"],["#ebf8ff","#9cc6e7","#526a8b"],
 ["#fff3a6","#ff9953","#ba392c"],["#edffff","#6ddff8","#3b6eb1"],["#fff1b2","#f78b42","#922b29"],["#e1ffff","#6ad6f3","#396bb4"],
 ["#f1daff","#9c83d9","#45336c"],["#ffe1ed","#d77cf9","#693686"],["#ffe1fb","#da87df","#77357d"],["#efddff","#b19be9","#654c91"],
 ["#fff9bf","#f5d77e","#bb763e"],["#e6ffca","#a0f2b1","#489e7a"],["#fffbd3","#d2e99b","#73ad8e"],["#fff0bf","#f4d37b","#a87d39"],
 ["#fff1c6","#f5bb79","#ac6846"],["#f7f1d9","#e5ae83","#a16a50"],["#f7e5ce","#d6ba96","#936f52"],["#fff1bd","#ffa477","#a96749"]
];
export const SKILL_FX_NAMES=["重擊","旋風斬","衝鋒","防禦姿態","雙發矢","留傷箭","扇形散射","撤步射擊","火矢","冰針","落焰","魔力衣","潛行","破隱斬","雙刃","迴身刃","曙光彈","治療術","晨光","祝禱","三連拳","踏步拳","掃堂腿","疾拳"];
export const SKILL_FX_STYLES=["cleaver","whirl","charge","steelguard","twin","wound","fan","retreat","ember","ice","flame","manaward","veil","ambush","crosscut","daggercircle","sunburst","mend","dawn","benediction","triplefist","stepfist","legsweep","haste"];
const active=new Set([3,11,12,19,23]),AREA=new Set([1,6,10,15,16,22]);
const color=(hex,alpha)=>hex+Math.round(clamp(alpha)*255).toString(16).padStart(2,"0");
const polar=(p,r,a,flat=1)=>({x:p.x+r*Math.cos(a),y:p.y+r*flat*Math.sin(a)});
const lerp=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
const ease=t=>1-(1-clamp(t))**3;
function path(c,pts,stroke,width=1,fill=null){if(!pts.length)return;c.beginPath();c.moveTo(pts[0].x,pts[0].y);for(let i=1;i<pts.length;i++)c.lineTo(pts[i].x,pts[i].y);if(fill){c.closePath();c.fillStyle=fill;c.fill()}if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke()}}
function line(c,a,b,col,w=1){path(c,[a,b],col,w)}
function ellipse(c,p,rx,ry,stroke,w=1,fill=null){if(rx<=0||ry<=0)return;c.beginPath();c.ellipse(p.x,p.y,rx,ry,0,0,TAU);if(fill){c.fillStyle=fill;c.fill()}if(stroke){c.strokeStyle=stroke;c.lineWidth=w;c.stroke()}}
function diamond(c,p,angle,r,w,col){const q=(x,y)=>({x:p.x+x*Math.cos(angle)-y*Math.sin(angle),y:p.y+x*Math.sin(angle)+y*Math.cos(angle)});path(c,[q(r,0),q(0,w),q(-r*.5,0),q(0,-w)],null,1,col)}
function glow(c,p,r,t,alpha=.65){if(r<=0)return;const g=c.createRadialGradient(p.x,p.y,0,p.x,p.y,r);g.addColorStop(0,color(t[0],alpha));g.addColorStop(.25,color(t[1],alpha*.7));g.addColorStop(1,color(t[2],0));c.fillStyle=g;c.fillRect(p.x-r,p.y-r,r*2,r*2)}
function particles(c,p,r,k,t,count=8,flat=.65,offset=0){for(let i=0;i<count;i++){const a=i*TAU/count+offset+.29*Math.sin(i*3.1);const d=r*(.18+.73*ease(k))*(.77+.23*Math.sin(i*1.7)**2),q=polar(p,d,a,flat),len=Math.max(1,r*(.025+.042*(1-k)));diamond(c,q,a,len,len*.3,color(i%3?t[1]:t[0],(1-k)*.9));if(i%2===0)line(c,polar(p,d*.76,a,flat),q,color(t[2],(1-k)*.7),Math.max(.8,r*.018))}}
function flash(c,p,s,k,t,angle=0,count=7){const alpha=(1-k)**1.6;glow(c,p,s*.58,t,alpha*.65);for(let i=0;i<count;i++){const a=angle+i*TAU/count;const start=polar(p,s*(.07+ease(k)*.2),a),end=polar(p,s*(.27+ease(k)*.38),a,.82);line(c,start,end,color(t[1],alpha*.85),Math.max(1,s*.055*(1-k)));diamond(c,end,a,s*.09*(1-k)+1,s*.025,color(t[0],alpha))}}
function band(c,p,r,flat,start,span,width,t,alpha=1){
 if(r<=0)return;
 for(const [factor,col,al] of [[1.26,t[2],.45],[1,t[1],.8],[.22,t[0],.95]]){
  const pts=[],steps=26;
  for(let i=0;i<=steps;i++){const f=i/steps,a=start+span*f;pts.push(polar(p,r,a,flat))}
  for(let i=steps;i>=0;i--){const f=i/steps,a=start+span*f;pts.push(polar(p,r*(1-width*factor*Math.sin(Math.PI*f)**.9),a,flat))}
  path(c,pts,null,1,color(col,alpha*al));
 }
}
function rings(c,p,r,flat,k,t,count=2){for(let i=0;i<count;i++){const u=clamp(k+i*.16);ellipse(c,p,r*(.22+.75*ease(u)),Math.max(1,r*flat*(.22+.75*ease(u))),color(t[i%2],(1-u)*.67),Math.max(1,r*.022*(1-u)))}}
function footprint(shape){if(!shape?.points?.length)return null;const p=shape.center,rx=shape.radiusX,ry=Math.max(...shape.points.map(q=>Math.abs(q.y-p.y)));return rx>0&&ry>0?{p,r:rx,flat:ry/rx}:null}
function arrow(c,a,b,k,t,s,offset=0){const f=clamp(k*2.65),d=Math.atan2(b.y-a.y,b.x-a.x),normal={x:-Math.sin(d)*offset,y:Math.cos(d)*offset};const q=u=>{const v=lerp(a,b,u);const f=Math.sin(u*Math.PI);return{x:v.x+normal.x*f,y:v.y+normal.y*f}};if(f<1){const end=q(f);for(let j=5;j>=0;j--){const x=q(Math.max(0,f-j*.036)),y=q(Math.max(0,f-(j+1)*.036));line(c,y,x,color(t[1],.19+.12*(5-j)),Math.max(1,s*(.075+(5-j)*.013)))}line(c,polar(end,s*.38,d+Math.PI),end,t[0],Math.max(1,s*.055));glow(c,end,s*.30,t,.38);diamond(c,end,d,s*.36,s*.11,t[0]);diamond(c,polar(end,s*.36,d+Math.PI),d,s*.17,s*.13,t[2])}}
function slash(c,p,s,k,t,d=0,flip=false){
 const span=2.4,angle=d-1.25+ease(k)*1.7,alpha=1-k,r=s*(1+.18*ease(k));
 glow(c,p,s*.88,t,alpha*.24);
 band(c,p,r,.78,angle+(flip?.9:0),span,.42,t,alpha);
 band(c,p,r*.79,.8,angle-.38,span*.82,.23,t,alpha*.69);
 const head=polar(p,r,angle+span*.86,.78);diamond(c,head,angle+span*.86+Math.PI/2,s*.25,s*.045,color(t[0],alpha));
 particles(c,p,s,k,t,9,.75,d);
}
function fist(c,p,s,k,t,angle){const a=1-k;glow(c,p,s*.7,t,a*.54);ellipse(c,p,s*(.18+.24*ease(k)),s*(.15+.2*ease(k)),color(t[0],a),Math.max(1,s*.067));for(let i=0;i<4;i++){const q=polar(p,s*.22,angle+Math.PI/2*(i-1.5));diamond(c,q,angle,s*.18,s*.10,color(t[1],a*.78))}flash(c,p,s*.85,k,t,angle,5)}

// Continuous visuals: state rather than guessed visual duration. The status
// capsule for ward is deliberately transparent: characters and warnings remain legible.
export function paintSkillStatus(c,n,p,s,now,{pulse=0,opacity=1}={}){
 if(!active.has(n)||!(s>0))return;const t=themes[n],z=now*2.2;
 c.save();c.globalCompositeOperation="source-over";c.globalAlpha=clamp(opacity);c.lineCap="round";
 const feet={x:p.x,y:p.y+s*.47},body={x:p.x,y:p.y-s*.12};
 if(n===3){
  // Draw the far pair first. Fade across the torso to keep the weapon visible.
  for(const side of [-1,1])for(let i=0;i<4;i++){
   const a=now*1.65+i*TAU/4,d=Math.sin(a),u=Math.cos(a);
   if((d<0?-1:1)!==side)continue;
   const x=p.x+s*1.16*u,y=p.y+s*(.28*d+.055*Math.sin(now*3+i));
   const h=s*(.38+.045*d),w=h*(.56+.22*Math.abs(d));
   const q=(dx,dy)=>({x:x+w*dx,y:y+h*dy});
   c.globalAlpha=opacity*(side<0?.62:.96)*(.36+.64*Math.min(1,Math.abs(u)*2.2));
   const v=[q(0,-1),q(1,-.68),q(.88,.28),q(.53,.7),q(0,1),q(-.53,.7),q(-.88,.28),q(-1,-.68)];
   const fill=c.createLinearGradient(x-w,y-h,x+w,y+h);
   fill.addColorStop(0,"#b7f1ff99");fill.addColorStop(.45,"#427dad77");fill.addColorStop(1,"#17396699");
   const rim=Math.max(1,h*.085);
   path(c,v,"#48301c",rim*2.2,fill);
   path(c,[...v,v[0]],pulse>.4?"#fffef8":"#ffdb80",rim*(1+pulse));
   line(c,q(0,-.75),q(0,.65),"#fff5c8",rim);
   line(c,q(-.61,-.2),q(.61,-.2),"#fff5c8",rim);
   diamond(c,q(0,-.2),Math.PI/2,h*.23,w*.21,"#ffffff");
  }
 }else if(n===11){
  const rx=s*1.03,ry=1.28*s,center={x:p.x,y:p.y-.24*s};
  const hex=(x,y,r,h)=>{
   c.beginPath();
   for(let i=0;i<6;i++)c.lineTo(x+r*Math.sin(i*TAU/6),y+h*Math.cos(i*TAU/6));
   c.closePath();
  };
  c.save();hex(center.x,center.y,rx,ry);c.fillStyle=color(t[1],.08+.16*pulse);c.fill();
  c.strokeStyle=color(t[0],.88);c.lineWidth=Math.max(1,s*.064);c.stroke();c.clip();
  const u=s*.25;
  for(let j=-3;j<=3;j++)for(let i=-2;i<=2;i++){
    const x=center.x+(i+.5*(j&1))*1.732*u,y=center.y+j*u*1.5;
    hex(x,y,u*.97,u*.97);
    c.strokeStyle=color(t[1],.25+.12*Math.sin(z*3+j));c.lineWidth=1;c.stroke();
    c.fillStyle=color(t[0],pulse*.35+.15*Math.max(0,Math.cos(3*z+j*.7+i*.36))**6);c.fill();
  }
  c.restore();
  if(pulse>0){const r=rx*(.35+.58*(1-pulse));ellipse(c,center,r,Math.min(ry,r*1.23),color(t[0],pulse*.85),2)}
 }else if(n===12){ // discrete shadow ribbons and motes; not invisibility claim
  ellipse(c,feet,s*.82,s*.32,color(t[2],.55),1.5,color(t[2],.16));
  for(let i=0;i<5;i++){const a=z*.46+i*TAU/5,q=polar(feet,s*.85,a,.35),h=s*(.42+.32*Math.sin(z+i)**2);band(c,{x:q.x,y:q.y-h*.2},h,.46,a+1.5,1.2,.42,t,.34)}
 }else if(n===19){ // narrow vertical gold blessing, with feather glyphs
  ellipse(c,feet,s*.96,s*.34,color(t[1],.62),1.4);
  for(let i=0;i<6;i++){const f=(now*.55+i/6)%1,q=polar(feet,s*(.48+.22*f),i*TAU/6+z*.25,.37);q.y-=s*1.55*f;diamond(c,q,-Math.PI/2,s*.13,s*.04,color(t[0],Math.sin(f*Math.PI)*.9));line(c,q,{x:q.x,y:q.y+s*.3},color(t[1],Math.sin(f*Math.PI)*.44),1)}
 }else if(n===23){ // two wrist/foot speed coils and trailing ember streaks
  for(let i=0;i<6;i++){const f=(now*1.65+i/6)%1,q=polar(feet,s*(.48+.42*f),z+i*TAU/6,.36);band(c,q,s*.50,.54,z+i*1.2,1.85,.32,t,.8*(1-f));const y=q.y-s*(i%2?.93:.35)*(1-f);diamond(c,{x:q.x,y},-1.2,s*.26,s*.045,color(t[0],.85*(1-f)));line(c,{x:q.x,y},{x:q.x-s*.23,y:y+s*.2},color(t[1],.60*(1-f)),2)}
  ellipse(c,feet,s*.82,s*.32,color(t[1],.36),1.4);
 }
 c.restore();
}
export function paintSkillCast(c,n,p,s,progress,now,tint){const t=themes[n];if(!t||!(s>0))return;
 c.save();c.globalCompositeOperation="source-over";c.lineCap="round";const f=clamp(progress),feet={x:p.x,y:p.y+s*.42};
 // Retain element tint. Distinct glyph geometry and travel for each spell.
 const hue=tint??t[1],r=s*(.72+.2*f),count=n===10?6:n===16?8:n===9?4:n===17||n===18?5:3;
 ellipse(c,feet,r,r*.46,color(hue,.55),1.35);
 for(let i=0;i<count;i++){const a=i*TAU/count+now*.8,pt=polar(feet,r,a,.46),q=polar(feet,r*.68,a+.12,.46);line(c,pt,q,color(hue,.75),1.5);diamond(c,pt,a,s*.1,s*.028,t[0]);const h=(now*.5+i/count)%1;const lift={x:q.x,y:q.y-s*(.4+1.1*h)};diamond(c,lift,-Math.PI/2,s*.09,s*.035,color(hue,Math.sin(h*Math.PI)*.82))}
 c.restore();
}
export function paintSkillChannel(c,shape,now,{style="original",start=0,interval=1}={}){
 const a=footprint(shape);if(!a)return;const {p,r,flat}=a,t=themes[1];c.save();c.globalCompositeOperation="source-over";const angle=(now-start)*TAU/Math.max(.12,interval); 
 // Full blades ride the world-projected footprint; the old official atlas remains selectable.
 if(style==="original"){
  for(let i=0;i<3;i++){
    const a=angle+i*TAU/3;
    band(c,p,r*(1-.08*i),flat,a,1.85,.17,t,.83);
    const q=polar(p,r*.88,a,flat);
    diamond(c,q,a+Math.PI/2,r*.25,r*.038,color(t[0],.96));
  }
  band(c,p,r,flat,angle,2.75,.48,t,.92);band(c,p,r*.88,flat,angle+Math.PI,2.5,.35,t,.76);
  for(let i=0;i<3;i++)band(c,p,r*(.74+i*.075),flat,angle-i*.48,.94,.13,t,.33);
  for(let i=0;i<7;i++){const theta=angle-i*.45,q=polar(p,r*(.86+.1*Math.sin(i)),theta,flat);diamond(c,q,theta+Math.PI/2,r*.058,r*.014,color(t[0],.86-i*.095))}
 }else{ // no second competing blade; add restrained outer air wake
  band(c,p,r,flat,angle+1.8,1.3,.055,t,.44);
 }
 c.restore();
}

// Single attack/utility snapshot. For area events use the true projected shape,
// including its radius in both axes; for single targets use actor-size only.
export function paintSkillEffect(c,e,{a,b,player,scale,phase,shape=null,fanEnds=[],pixel=null}){
 const n=e.n,t=themes[n],s=scale,k=clamp(phase);if(!t||k>=1||!(s>0))return;
 const d=Math.atan2(b.y-a.y,b.x-a.x),feet={x:b.x,y:b.y+s*.34},hero={x:player.x,y:player.y+s*.42},alpha=1-k;
 c.save();c.globalCompositeOperation="source-over";c.lineCap="round";c.lineJoin="round";
 if(e.react){paintSkillStatus(c,n,player,s,e.start+k*.56,{pulse:1-k,opacity:.85*alpha});c.restore();return}
 if(e.travel){ // actual swept start→end snapshots, no implied extra attack range
  if(n===2){
    for(let j=-2;j<=2;j++){
      const offset=j*s*.105;
      const q=lerp(a,b,Math.min(1,k*4)),h=lerp(a,b,Math.max(0,k*1.45-.45));
      line(c,{x:h.x-offset*Math.sin(d),y:h.y+offset*Math.cos(d)},{x:q.x-offset*Math.sin(d),y:q.y+offset*Math.cos(d)},color(t[j?1:0],alpha),j?1.5:s*.15);
    }
    slash(c,b,s*1.28,k,t,d+.5);
  }
  const col=n===7?themes[7]:n===21?themes[21]:themes[2];for(let i=0;i<5;i++){const q=lerp(a,b,i/5),q2=lerp(a,b,Math.min(1,i/5+.23));line(c,{x:q.x,y:q.y+s*.2*(i%2?1:-1)},q2,color(col[1],alpha*(.16+i*.1)),Math.max(1,s*.07*alpha));diamond(c,q,d,s*.3*alpha,s*.03,color(col[0],alpha*.5))}
  particles(c,n===7?a:b,s*.62,k,col,6,.38,d);if(n===7)pixel?.("smoke",a,k,.43*s/32,false,"violet",.65*alpha);c.restore();return
 }
 if(e.fan){for(let i=0;i<fanEnds.length;i++)arrow(c,a,fanEnds[i],k,t,s,0);
  const q=footprint(shape);if(q&&shape.points.length>3){const rim=shape.points.slice(1,-1);for(let i=1;i<rim.length;i+=3){const p=lerp(shape.center,rim[i],ease(k));diamond(c,p,Math.atan2(p.y-a.y,p.x-a.x),s*.16,s*.035,color(t[0],alpha*.7))}}
  c.restore();return
 }
 if(e.r){
  const area=AREA.has(n)&&footprint(shape);
  if(area){const {p,r,flat}=area;
   if(n===10){pixel?.("flame",p,k*.83,r/110,false,"",.9);rings(c,p,r,flat,k,t,3);for(let i=0;i<7;i++){const f=i*TAU/7,pt=polar(p,r*.71,f,flat);const h=r*(.2+.22*Math.sin(i*2+k*6)**2)*alpha;glow(c,pt,r*.11,t,.38*alpha);diamond(c,{x:pt.x,y:pt.y-h*.6},-Math.PI/2,h,r*.035,color(t[1],alpha*.78))}particles(c,p,r,k,t,14,flat)}
   else if(n===16){pixel?.("holy",p,.14+.86*k,r/90);rings(c,p,r,flat,k,t,2);for(let i=0;i<8;i++){const pt=polar(p,r*.72,i*TAU/8,flat);line(c,{x:pt.x,y:pt.y-r*.7*alpha},pt,color(t[0],alpha*.62),Math.max(1,r*.016));diamond(c,pt,-Math.PI/2,r*.075*alpha,r*.025,color(t[1],alpha*.7))}particles(c,p,r,k,t,10,flat)}
   else if(n===15){for(let i=0;i<4;i++)band(c,p,r*(.88+.04*(i%2)),flat,i*TAU/4+ease(k)*2.4,.93,.36,t,alpha);for(let i=0;i<4;i++)diamond(c,polar(p,r*.72,i*TAU/4+k*3,flat),i*TAU/4+.9,r*.13,r*.028,color(t[0],alpha));particles(c,p,r,k,t,12,flat,.8)}
   else if(n===22){rings(c,p,r,flat,k,t,2);band(c,p,r,flat,-1.4+ease(k)*3.2,2.6,.24,t,alpha);for(let i=0;i<7;i++){const pt=polar(p,r*(.4+.5*ease(k)),i*TAU/7,flat);glow(c,pt,r*.09,t,.24*alpha);diamond(c,pt,i*TAU/7,r*.06,r*.035,color(t[2],alpha*.68))}particles(c,p,r,k,t,10,flat,.5)}
   c.restore();return;
  }
  if(active.has(n)){paintSkillStatus(c,n,player,s,e.start+k*.56,{opacity:alpha,pulse:n===3||n===11?alpha*.6:0});particles(c,hero,s*.83,k,t,8,.6);c.restore();return}
  if(n===17||n===18){const radius=s*(n===17?.69:1.05);pixel?.("heal",hero,k,n===17?.49*s/32:s/32);ellipse(c,hero,radius*.85,radius*.34,color(t[1],alpha*.7),1.5);for(let i=0;i<(n===17?5:9);i++){const f=(k+i*.12)%1,q=polar(hero,radius*(.35+.35*f),i*TAU/(n===17?5:9),.48);q.y-=s*1.75*f;diamond(c,q,-Math.PI/2,s*.125,s*.038,color(t[0],alpha*Math.sin(f*Math.PI)));if(n===18)glow(c,q,s*.21,t,alpha*.36)}if(n===18)rings(c,hero,radius,.42,k,t,2);c.restore();return}
 }
 if(n===0){
  for(let i=0;i<18;i++){
    const a=i*2.4,r=s*(.27+ease(k)*(.52+.25*(i%4)));
    const q=polar(b,r,a,.8),tail=polar(b,r*(.58+.34*k),a,.8);
    q.y+=s*k*k*.5;tail.y+=s*k*k*.5;
    line(c,tail,q,color(i%2?"#ffb038":"#fff5bd",alpha),Math.max(1,s*.064*alpha));
  }
  slash(c,b,s*.98,k,t,d+1.7,true);
  slash(c,b,s*1.13,k,t,d);flash(c,feet,s*1.1,k,t,d,10)}
 else if(n===2){band(c,b,s*.97,.62,d-1.05,2.1,.36,t,alpha);flash(c,feet,s*1.07,k,t,d,7)}
 else if(n===4){arrow(c,a,b,k,t,s,s*.3);arrow(c,a,b,Math.max(0,k-.1),t,s,-s*.3);if(k>.28)flash(c,feet,s*.68,(k-.28)/.72,t,d,5)}
 else if(n===5){if(!e.dot){arrow(c,a,b,k,t,s);if(k>.25)slash(c,feet,s*.61,(k-.25)/.75,t,d)}else{for(let i=0;i<4;i++)diamond(c,polar(feet,s*.25*ease(k),i*TAU/4,.6),Math.PI/2,s*.11,s*.05,color(t[1],alpha));flash(c,feet,s*.35,k,t,d,4)}}
 else if(n===6){flash(c,feet,s*.49,k,t,d,4)}
 else if(n===7){arrow(c,a,b,k,t,s);if(k>.35)flash(c,feet,s*.48,(k-.35)/.65,t,d,4)}
 else if(n===8||n===9){const f=clamp(k*2.65);if(f<1){for(let j=5;j>=0;j--){let q=lerp(a,b,Math.max(0,f-j*.04));if(n===8)q.y-=Math.sin(f*Math.PI)*s*.46;glow(c,q,s*(.27-j*.027),t,.75-j*.09);diamond(c,q,d,s*.18,s*.045,color(t[0],.82-j*.1))}}if(k>.25){const q=(k-.25)/.75;pixel?.(n===8?"spark":"snow",feet,q,.8*s/32,false,n===8?"amber":"frost");flash(c,feet,s*.8,q,t,d,n===8?9:6)}}
 else if(n===13){slash(c,b,s*.91,k,t,d+.7);band(c,b,s*.78,.73,d-2,1.6,.31,t,alpha*.75);flash(c,feet,s*.92,k,t,d,8)}
 else if(n===14){slash(c,b,s*.88,k,t,d-.6);slash(c,b,s*.77,k,t,d+Math.PI+.3,true);flash(c,feet,s*.92,k,t,d+1,8)}
 else if(n===20){for(let i=0;i<3;i++){const q=clamp((k-i*.12)*1.38);if(k<i*.12||q>=1)continue;fist(c,{x:b.x+Math.sin(i*2.1)*s*.18,y:b.y-s*.22+(i%2)*s*.32},s*.63,q,t,d+i*.22)}}
 else if(n===21){fist(c,b,s*1.03,k,t,d);rings(c,feet,s*.83,.45,k,t,1)}
 else if([1,10,15,16,22].includes(n)){flash(c,feet,s*.48,k,t,d,5)}
 c.restore();
}
