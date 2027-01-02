// Only daily solo expeditions use this map. The empty arrays satisfy the
// battle renderer, while resident spawn slots own all encounters.
export function wildMap(map,start,species,frontier){
 return {map,start,bgm:"field",waves:[],bosses:[],runLength:Infinity,
  residents:[...new Set(species)],noahFrontier:frontier.map(r=>r[2]),
  jobCap:12,jobExp:.25};
}
export function amount(n){
 if(!(n>0))return '0';
 return String(+n.toPrecision(5));
}
export function awardLine(job,base,reason=''){
 return 'Job +'+amount(job)+'　Base +'+amount(base)+(reason?' · '+reason:'');
}
export function monitor(g,cap){
 const xp=g.charExp,kill=xp.kill;
 const list=document.createElement('div');list.className='nj-awards';document.body.append(list);
 xp.kill=function(level,value){
  const b=this.base,j=this.job,bFull=this.level>=cap,jFull=this.jobLevel>=this.jobMax;
  const result=kill.call(this,level,value);
  const base=bFull?0:this.base-b,job=jFull?0:this.job-j;
  const why=bFull&&jFull?'已滿級':!value?'此怪物無經驗':!base&&!job&&this.level>level&&this.baseMult>0?'等級差距過大':jFull?'Job 已滿級':bFull?'Base 已滿級':'';
  const row=document.createElement('div');row.textContent=awardLine(job,base,why);
  if(!why&&(base>0&&base<1||job>0&&job<1))row.title="小數經驗按本次野外累積";
  list.append(row);if(list.children.length>5)list.firstChild.remove();
  setTimeout(()=>row.remove(),2100);
  return result;
 };
 g.cleanup.push(()=>{xp.kill=kill;list.remove()});
}
let crossing=null;
export function pathFor(g,size,done){
 const step=g.noahQuest,x=g.player.x/size,y=g.player.y/size;
 const target=done?[80,25]:step===8?(g.killsBy.get('poring')?[84,38]:[76,38]):step===11?[87,112]:step===14?[175,78]:step===17?[278,60]:[80,25];
 const path=[];
 if(x>=236&&target[0]<236)return [[238,60]];
 if(x>=158&&target[0]<158)return x<180?[[160,80]]:[[202,60],[202,80],[160,80]].slice(y>70?1:0);
 if(x<158&&target[0]>=158)return [[80,80],[156,80]];
 if(target[0]>=236&&x<236)return [[202,80],[202,60],[234,60]].slice(x>202&&y<=63?1:0);
 path.push(target);return path;
}
function button(parent,label,action){
 const b=document.createElement('button');b.type='button';b.textContent=label;
 b.onclick=e=>{e.stopPropagation();action(b)};parent.append(b);return b;
}
function node(root,cls){
 const d=document.createElement('div');d.className=cls;root.append(d);return d;
}
function folded(key,initial){
 try{return JSON.parse(localStorage.getItem('nj-'+key))??initial}catch{return initial}
}
function save(key,v){try{localStorage.setItem('nj-'+key,JSON.stringify(v))}catch{}}
function card(root,key,go){
 const box=node(root,'nj-task'),body=node(box,'nj-copy'),btn=button(box,'尋路',go);
 function toggle(v){box.classList.toggle('fold',v);head.setAttribute('aria-expanded',String(!v));head.textContent=v?'主線 ＋':'主線　－'}
 const head=button(box,'主線',()=>{const v=!box.classList.contains('fold');toggle(v);save(key,v)});
 box.prepend(head);toggle(folded(key,false));return {box,body,btn};
}
export function outfit(root,hero,stats,portrait,lobby,size,read){
 if(!root||!lobby.story)return;
 styles();root.classList.add('nj-town');
 const old=root.querySelector('.nj-wrap');old?.remove();
 const wrap=node(root,'nj-wrap'),info=node(wrap,'nj-profile');
 const id=node(info,'nj-id');id.textContent=hero.name;
 if(portrait)info.prepend(portrait);
 const saved=root.querySelector('.nx-stock')?.textContent.includes('續玩');
 for(const [key,max] of [['HP',stats.maxHp],['MP',stats.maxMp]]){
  const bar=node(info,'nj-bar');bar.textContent=key+' '+(saved?'續玩保留':Math.round(max)+' / '+Math.round(max));
 }
 const click=s=>()=>root.querySelector(s)?.click();
 const tools=node(wrap,'nj-tools');
 for(const [label,tab] of [['裝備','equip'],['狀態','stats'],['背包','inv'],['技能','noah'],['外觀','cos']])button(tools,label,()=>{
  click('#town-character')();
  requestAnimationFrame(()=>document.querySelector('#charpanel:not(.hidden) .tab-btn[data-tab="'+tab+'"]')?.click());
 });
 button(tools,'練等',click('#town-training'));
 const side=node(wrap,'nj-side');
 const flip=()=>{side.classList.toggle('fold');save('side',side.classList.contains('fold'))};
 button(side,'選單',flip);side.classList.toggle('fold',folded('side',true));
 for(const [label,s] of [['好友','#town-friends'],['公會','#town-guild'],['組隊','#town-party'],['快組','#town-quick'],['對戰','#town-quick-pvp'],['房間','#town-room-open'],['選角','#town-exit'],['重連','#town-retry']]){
  const b=button(side,label,click(s));b.dataset.for=s.slice(1);
 }
 const maps=node(wrap,'nj-maps');
 let zoom=1;
 function adjust(delta){zoom=Math.max(1,Math.min(3,zoom+delta));const m=root.querySelector('.town-minimap-image');m.style.transform='scale('+zoom+')';m.style.transformOrigin='top right';m.style.zIndex=zoom>1?'20':'';m.style.pointerEvents=zoom>1?'auto':'';m.onclick=()=>adjust(-3)}
 button(maps,'＋',()=>adjust(.5));button(maps,'−',()=>adjust(-.5));button(maps,'世界',click('.nx-town button'));
 const task=card(wrap,'town',()=>{
  const j=read();if(!j)return;
  if(j.inField){
   if(crossing?.lobby===lobby){crossing=null;lobby.movePath=null;refresh();return}
   lobby.moveTo(174.5*size,94.5*size);
   crossing={lobby,id:hero.id,step:j.step,path:lobby.movePath,until:Date.now()+120000};
   refresh();
  }else lobby.story.go();
 });
 function refresh(){
  const j=read();if(!j)return;
  task.body.textContent=j.title+' · '+(j.inField?'南門':j.npc);
  task.btn.textContent=crossing?.lobby===lobby?'停止':j.done===7?'日誌':'自動尋路';
 }
 lobby.refreshJourney=refresh;refresh();
 const boss=button(wrap,'首領',()=>root.classList.toggle('nj-open'));boss.className='nj-boss';
 const timer=setInterval(()=>{
   if(!wrap.isConnected){clearInterval(timer);return}
   if(crossing?.lobby===lobby&&(Date.now()>crossing.until||lobby.movePath&&lobby.movePath!==crossing.path)){
    crossing=null;refresh();
   }
   for(const b of side.querySelectorAll('[data-for]')){const target=root.querySelector('#'+b.dataset.for);b.hidden=!target||target.hidden}
   boss.hidden=!root.querySelector('#town-wb-ticker:not([hidden])');
 },400);
}
export function guide(g,size,id,ready,prompt,atlas){
 styles();const root=node(document.body,'nj-field');
 const task=card(root,'field',()=>running?stop(true):go());
 task.btn.textContent='自動尋路';
 const map=button(root,'世界地圖',()=>atlas(map));map.className='nj-world';
 let running=false,path=[],issued=null,started=0,last='',wasAuto=false;
 function stop(cancel){
  if(cancel&&issued===g.movePath)g.movePath=null;
  if(running&&wasAuto)g.noahMeadow.auto=true;
  running=false;issued=null;path=[];task.btn.textContent='自動尋路';
 }
 function go(){
  if(g.player.dead||g.state!=='playing')return;
  path=pathFor(g,size,ready());running=true;wasAuto=g.noahMeadow.auto;
  if(wasAuto)g.noahMeadow.auto=false;
  task.btn.textContent='停止';next();
 }
 function next(){
  if(!path.length)return stop(false);
  const [x,y]=path[0];g.moveTo((x+.5)*size,(y+.5)*size);issued=g.movePath;started=g.time;
 }
 const ticket=crossing;crossing=null;
 if(ticket?.id===id&&ticket.step===g.noahQuest&&ticket.until>Date.now())go();
 const interrupt=e=>{if(running&&!root.contains(e.target))stop(true)};
 document.addEventListener('pointerdown',interrupt,true);document.addEventListener('keydown',interrupt,true);
 g.cleanup.push(()=>{document.removeEventListener('pointerdown',interrupt,true);document.removeEventListener('keydown',interrupt,true);root.remove();stop(false)});
 g.startJourney=go;
 const update=()=>{
  const msg=prompt();if(last!==msg){task.body.textContent=msg;last=msg}
  if(!running)return;
  if(g.player.dead||g.noahMeadow.manualMove||g.movePath&&issued!==g.movePath||g.time-started>55)return stop(true);
  const [x,y]=path[0];
  if(path.length===1&&exitAt(g.script.zone,g.player,size))return;
  if(Math.hypot(g.player.x/size-x-.5,g.player.y/size-y-.5)<1.25){
   path.shift();next();
  }else if(!g.movePath&&g.time-started>.5){stop(false);task.body.textContent='路線中斷，點擊重試';last=msg}
 };
 update.active=()=>running;return update;
}
function styles(){
 if(document.getElementById('nj-style'))return;
 const tag=document.createElement('style');tag.id='nj-style';document.head.append(tag);
 tag.textContent=`
.nj-wrap,.nj-field,.nj-awards{position:fixed;inset:0;z-index:12;pointer-events:none;font:600 12px/1.4 system-ui;color:#fff7de;--top:max(8px,env(safe-area-inset-top));--side:max(8px,env(safe-area-inset-right))}
:is(.nj-wrap,.nj-field) button,.nj-task,.nj-profile,.nj-awards div{background:linear-gradient(#233c56ee,#10243aed);color:#fff5d9;border:1px solid #d0b477;border-radius:9px;box-shadow:0 2px 5px #04152640}
:is(.nj-wrap,.nj-field) button{pointer-events:auto;font:600 13px system-ui;min-height:34px;padding:4px 8px;touch-action:manipulation}
:is(.nj-wrap,.nj-field) button:active{background:#386792}
.nj-task,.nj-world,.nj-maps,.nj-side,.nj-tools,.nj-profile,.nj-boss{position:absolute}
.nj-task{top:calc(var(--top) + 166px);right:var(--side);width:min(37vw,156px);overflow:hidden}
.nj-task button{width:100%;border:0;border-radius:0;background:#284963}
.nj-task button:last-child{background:#ecd49c;color:#152d42}
.nj-copy{padding:6px 9px;font-size:12px}
.nj-task.fold{width:auto}
.fold>:not(:first-child){display:none!important}
.nj-awards{top:39%;bottom:auto;display:grid;justify-items:center;gap:3px;z-index:9}
.nj-awards div{font-size:13px;padding:4px 9px;color:#ffedb3;animation:nj-pop 2.1s forwards}
@keyframes nj-pop{0%{opacity:0;transform:translateY(8px)}10%,76%{opacity:1}100%{opacity:0;transform:translateY(-10px)}}
.nj-wrap{display:none}
.nj-world{right:var(--side);top:calc(var(--top) + 149px)}
.nj-field .nj-task{top:calc(var(--top) + 188px)}
body:has(.nj-field) #hud #timer-box{display:none!important}
@media (orientation:portrait) and (max-width:850px){
.nj-wrap{display:block}
#south-gate-town.nj-town{--nw:min(58vw,236px);--nt:max(8px,env(safe-area-inset-top))}
#south-gate-town.nj-town .town-heading,#south-gate-town.nj-town .town-place-body,#south-gate-town.nj-town .nx-town{display:contents!important}
#south-gate-town.nj-town :is(.town-heading>.ro-title,.town-heading>#town-exit,.town-place-body>strong,#town-connection,#town-retry,.town-heading-tools,.town-quick-actions,.town-actions,.nx-stock,.nx-town>button){display:none!important}
#south-gate-town.nj-town .nx-town>.nx-pair{position:fixed;top:calc(var(--nt) + 68px);left:8px;width:var(--nw);z-index:14}
.nj-profile{left:8px;top:var(--top);width:var(--nw);height:65px;box-sizing:border-box;padding:3px 6px 4px 56px}
.nj-profile canvas{position:absolute;left:3px;top:7px;width:48px;height:48px;border-radius:50%;background:#dbe7e7}
.nj-id{white-space:nowrap;text-overflow:ellipsis;overflow:hidden;font-size:13px}
.nj-bar{text-align:center;font-size:11px;line-height:16px;border-radius:6px;background:#176ca0;color:white;margin-top:2px}
.nj-bar:last-child{background:#6651a9}
.nj-tools{top:calc(var(--top) + 103px);left:8px;display:flex;width:var(--nw);gap:2px}
.nj-tools button{flex:1;padding:0;font-size:clamp(10px,3vw,12px)}
.nj-side{top:calc(var(--top) + 148px);left:8px;display:grid;gap:3px;max-height:58dvh;overflow:auto;pointer-events:auto}
#south-gate-town.nj-town .town-minimap{position:fixed!important;top:var(--nt)!important;right:max(8px,env(safe-area-inset-right))!important;left:auto!important;width:32vw!important;max-width:135px!important;height:auto!important;margin:0!important;overflow:visible!important;box-sizing:border-box}
#south-gate-town.nj-town .town-minimap-image{height:76px!important;width:100%!important;position:relative}
#south-gate-town.nj-town #town-count{font-size:10px!important;min-height:18px!important;height:19px!important;padding:0!important}
#south-gate-town.nj-town #town-coordinates{font-size:10px;line-height:15px;height:16px}
.nj-maps{right:var(--side);top:calc(var(--top) + 123px);display:flex;gap:2px}
.nj-maps button{padding:0 6px;min-width:30px}
.nj-boss{top:calc(var(--top) + 147px);left:66px}
#south-gate-town.nj-town:not(.nj-open) #town-wb-ticker{display:none!important}
#south-gate-town.nj-town.nj-open #town-wb-ticker{top:calc(var(--nt) + 188px)!important;max-width:58vw;font-size:11px}
body:has(.nj-field) #hud #minimap:not(.phone-expanded){left:auto!important;right:var(--ph-right,8px)!important}
body:has(.nj-field) #hud :is(#basic-info,#buffs){left:8px!important;right:auto!important}
body:has(.nj-field) #hud #basic-info{width:min(58vw,236px)!important;background:#f4f8ff!important;border:1px solid #778aaa!important}
body:has(.nj-field) #hud #hud-name,body:has(.nj-field) #hud #hud-name *{color:#162e4c!important}

body:has(#minimap.phone-expanded) .nj-field{display:none}
body:has(.nj-field) #touch-ui .tc-pause{top:calc(var(--ph-top,8px) + 107px)!important;left:8px!important}
body:has(.nj-field) #hud #buffs{top:calc(var(--ph-top,8px) + 110px)!important;left:56px!important}
body:has(.nj-field) #hud #chat-toggle{position:fixed!important;top:auto!important;bottom:calc(70px + env(safe-area-inset-bottom))!important;left:8px!important;right:auto!important;transform:none!important}
body:has(.nj-town,.nj-field) #chat-toggle{top:auto!important;left:8px!important;right:auto!important;bottom:max(10px,env(safe-area-inset-bottom))!important}
}
@media(max-height:510px){.nj-field .nj-task{right:140px;top:8px;width:126px}.nj-copy{max-height:50px;overflow:auto;pointer-events:auto}}
`;
}
export function zoneOf(snapshot,size){
 const x=(snapshot?.player?.x??0)/size;
 return x>=236?3:x>=158?2:1;
}
export function exitAt(zone,p,size){
 const x=Math.floor(p.x/size),y=Math.floor(p.y/size);
 const near=(a,b)=>Math.abs(x-a)<=1&&Math.abs(y-b)<=1;
 if(zone===1&&near(156,80))return [2,164,80];
 if(zone===2&&near(160,80))return [1,152,80];
 if(zone===2&&near(234,60))return [3,244,60];
 if(zone===3&&near(238,60))return [2,230,60];
}
export function transfer(save,[zone,x,y],size){
 const slots={...save.zoneSlots,[save.zone]:save.meadowSlots};
 return {...save,zone,zoneSlots:slots,meadowSlots:slots[zone]??[],
 player:{...save.player,x:(x+.5)*size,y:(y+.5)*size}};
}
