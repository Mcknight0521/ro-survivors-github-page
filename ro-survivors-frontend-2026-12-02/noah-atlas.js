import {geometry} from "./noah-route.js?v=2.7.46";
// V0.4 itinerary. Preview state is intentionally detached from character saves.
export const regions=[["晨港城",93,62],["翠野",93,155],["翠野深處",232,186],["蟻穴",334,112]];
export const quests=[
 ["旅人的起點","艾琳","公會","登記旅人身分，領取委託簿","艾琳",0],
 ["冒險的準備","艾琳","訓練場","找雷恩練習普攻與技能，再試用藥水","雷恩",0],
 ["翠野的委託","雷恩","翠野","穿過南門，擊退路邊的波利與瘋兔，沿原路回城","艾琳",1],
 ["藥師的請求","米菈","翠野","避開曼陀羅花的根鞭，採集受污染的藥草帶回工坊","米菈",1],
 ["異常的魔物","米菈","翠野深處","沿東路進入翠野深處，擊退沙漠幼狼，帶回黑色碎片","格蘭",2],
 ["地底的騷動","格蘭","蟻穴","沿碎片痕跡進入蟻穴，在 (278,60) 調查結晶","格蘭",3],
 ["不祥的結晶","格蘭","圖書館","請奧文比對守護者的封印圖樣，找出河谷商道的線索","奧文",0]
];
export function regionAt(p,size){return p.x>=236*size?3:p.x>=158*size?2:1}
export function regionName(index){return regions[index][0]}
export function route(a,b){
 const ids=[a];while(a!==b){a+=Math.sign(b-a);ids.push(a)}
 return ids.map(i=>regions[i][0]).join(" → ");
}
export function position(scene,player,size){
 const [x,y]=[player.x,player.y].map(v=>Math.floor(v/size));
 const [gx,gy]=scene===0?[174,94]:[80,25];
 return [x,y,[x<gx?"東":x>gx?"西":"",y<gy?"南":y>gy?"北":""].join("")||"已抵達"];
}
export function localMap(scene,wide){
 const {tiles,width,height}=geometry(scene?"field":"town",wide);
 const palette=["#638967","#edd098","#203f42","#ffd352","#386443","#5a6147","#634534","#c49263"];
 const paths=palette.map(()=>"");
 for(let row=0;row<height;row++){
   for(let x=0;x<width;){
     const id=tiles[row*width+x];
     let end=x+1;
     while(end<width&&tiles[row*width+end]===id)end++;
     if(id!==2)paths[id]+="M"+(x*2)+" "+(row*2)+"h"+((end-x)*2)+"v2H"+(x*2)+"Z";
     x=end;
   }
 }
 const bounds=scene?"0 0 "+width*2+" "+height*2:"126 14 112 104";
 return '<svg style="max-height:22dvh;background:#203f42" viewBox="'+bounds+'" aria-label="目前地圖的角色位置">'+paths.map((path,i)=>path?'<path fill="'+palette[i]+'" d="'+path+'"/>':"").join("")+
 '<g data-local><circle r="6" fill="#112835" stroke="#fff" stroke-width="1.5"/><circle r="3.8" fill="#ff564d"/></g></svg>';
}
export function atlas(scene=0,getPlayer=null,size=1,owner=null,story=null,wide=true){
 const demo=!getPlayer;
 let index=Math.min(6,story?.done??0),phase=story?.returning?2:story?.inField?1:0;
 const dialog=document.createElement("dialog");
 dialog.className="nw45";
 dialog.innerHTML=`<style>
 .nw45{box-sizing:border-box;background:#102c35;color:#ecf6ef;width:min(460px,96vw);border:1px solid #d3ad70;border-radius:18px;padding:15px;max-height:92dvh;overflow:auto;overscroll-behavior:contain;touch-action:pan-y;font:14px/1.6 system-ui;text-align:left;white-space:normal;margin:auto}
 .nw45::backdrop{background:#041e2bc4}.nw45 header,.nw45 footer{display:flex;align-items:center;justify-content:space-between;gap:6px}
 .nw45 button,.nw45 select{font:inherit;color:#eff9ef;background:#214955;border:1px solid #649491;border-radius:9px;padding:7px;cursor:pointer}
 .nw45 select{width:100%;margin:8px 0}.nw45 button:disabled{opacity:.45}
 .nw45 b,.nw45 strong{color:#ffda91}.nw45 small{color:#a7ccc9;display:block}
 .nw45 svg{display:block;width:100%;margin:9px 0;border-radius:12px}.nw45 section{padding:10px;background:#173c45;border-radius:10px;margin-bottom:9px}
 </style><header><strong>諾亞　／　共同區 · 序章</strong><button>關閉</button></header>
 <svg viewBox="0 0 410 245" aria-label="晨港城往南到翠野，東行至深處，再往東北到蟻穴">
 <rect width="410" height="245" fill="#366c7a"/>
 <path d="M18 -4H415V250H145Q160 222 107 210T32 139L62 101L23 80L44 44Z" fill="#91b18a" stroke="#efce96" stroke-width="5"/>
 <path d="M175 0Q142 60 190 110T180 247" fill="none" stroke="#649ba6" stroke-width="11"/>
 <path d="M196 0H412V79Q312 30 251 87Z" fill="#778e80"/>
 <g fill="#455f54" stroke="#c1c4a0" stroke-width="2">${[215,249,303,343,377].map((x,i)=>`<path d="M${x-23} 60l23 -${32+13*(i%2)} 25 ${32+13*(i%2)}Z"/>`).join("")}</g>
 <g fill="#376954">${[0,1,2,3,4,5,6,7,8,9,10,11].map(i=>`<path transform="translate(${202+i%4*19+(i>7?105:0)} ${96+Math.floor(i/4)*18+(i>7?55:0)})" d="M0 0l9 -20 9 20Z"/>`).join("")}</g>
 <path d="M93 62V155" stroke="#fff4c6" stroke-width="6"/>
 <path d="M93 155Q162 152 232 186L334 112" stroke="#fff4c6" fill="none" stroke-width="4" />
 <g text-anchor="middle" fill="#fff4cd" font-size="14" font-weight="bold">${regions.map(([name,x,y],i)=>`<circle cx="${x}" cy="${y}" r="8" stroke="#ffe2ac" stroke-width="3" fill="${i===3?'#68432c':'#284856'}"/><rect x="${x-43}" y="${y+12}" width="86" height="24" rx="7" fill="#1a3939"/><text x="${x}" y="${y+29}">${name}</text>`).join("")}</g>
 <g data-goal fill="none" stroke="#ffce55" stroke-width="4"><circle r="16"/></g>
 <path data-pin d="M0 0Q-21 -25 0 -28Q21 -25 0 0" fill="#ee5142" stroke="white" stroke-width="2"/>
 </svg><small>紅標　所在區域　 ·　金圈　目標　 ·　單人野外可徒步往返</small>
 <b data-pos></b>${demo?"":localMap(scene,wide)}<select aria-label="查看任務">${quests.map((q,i)=>`<option value="${i}">序章 00${i+1}　${q[0]}</option>`).join("")}</select><section></section>
 <footer><button>上一步</button><b></b><button>下一步</button></footer>
 <small>路線預覽 · 切換步驟不改變實際進度。${demo?'位置依預演步驟移動。':'開圖時戰鬥仍會繼續。'}</small>`;
 const el=q=>dialog.querySelector(q),[close,prev,next]=dialog.querySelectorAll("button");
 function draw(){
   const [,giver,area,objective,receiver,id]=quests[index];
   const goal=phase===1?id:0;
   if(demo)scene=goal;
   for(const [key,num] of [["pin",scene],["goal",goal]]){
     const [,x,y]=regions[num];el("[data-"+key+"]").setAttribute("transform","translate("+x+" "+y+")");
   }
   el("select").value=index;
   el("section").innerHTML=`<strong>${giver} → ${area} → ${receiver}</strong><br>${objective}<br><small>去程　${route(0,id)}<br>交付　${route(id,0)} · ${receiver}</small>`;
   el("footer b").textContent=["接取 · "+giver,"執行 · "+area,"交付 · "+receiver][phase];
   prev.disabled=!index&&!phase;next.disabled=index===6&&phase===2;
   if(demo)el("[data-pos]").textContent="模擬位置　"+regions[scene][0];
 }
 function step(n){const v=Math.max(0,Math.min(20,index*3+phase+n));index=Math.floor(v/3);phase=v%3;draw()}
 el("select").onchange=e=>{index=Number(e.target.value);phase=1;draw()};
 prev.onclick=()=>step(-1);next.onclick=()=>step(1);
 close.onclick=()=>dialog.close();
 for(const event of ["pointerdown","touchstart","click","wheel"])dialog.addEventListener(event,e=>e.stopPropagation());
 document.body.append(dialog);draw();dialog.showModal();
 let timer;
 if(!demo){
   function refresh(){
     if(!owner.isConnected||!getPlayer()){dialog.close();return}
     if(scene){
       scene=regionAt(getPlayer(),size);
       const [,px,py]=regions[scene];
       el("[data-pin]").setAttribute("transform","translate("+px+" "+py+")");
     }
     const [x,y,dir]=position(scene,getPlayer(),size);
     el("[data-local]").setAttribute("transform","translate("+(x+.5)+" "+(y+.5)+")");
     el("[data-pos]").textContent=(story?"主線 · "+story.title+" ｜ ":"")+regions[scene][0]+"　("+x+", "+(scene?y:119-y)+")　"+(scene===3?"西行 (238,60) 回深處":scene===2?"西行 (160,80) 回翠野":(scene?"回城門":"南門")+" · "+dir);
   }
   timer=setInterval(refresh,250);refresh();
 }
 dialog.onclose=()=>{clearInterval(timer);dialog.remove()};
}
