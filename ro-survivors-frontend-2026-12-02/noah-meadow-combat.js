// Noah meadow: separate map policy, input and loadout. The host owns all stats,
// damage, cast/cooldown, loot, experience and settlement.
export const VERSION = "noah-meadow-v1";
export const MONSTER = "poring";
export const HOMES = Object.freeze([[76,38],[84,38],[78,43],[88,44],[64,54],[68,58],[94,57],[97,62],[74,75],[86,81],[60,90],[101,87],[77,107],[87,115],[63,132],[94,132]].map(Object.freeze));
const distance = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);
const alive = e => e && !e.dead && !e.removed;
const level = x => Number.isSafeInteger(x)&&x>0?x:1;
// Existing class catalogue entries are innately unlocked by the host. Talent-only
// skills are only admitted from the host's actual learned/start records.
export const FREE_PAGES=2, MAX_PAGES=4, BAR_SIZE=6;
export function nativeCatalog(job,loadout,available,defs,firstIds=[],learnedRanks={}){
  return [...new Set([job.start,...available.map(x=>x.id),...loadout.starts.map(x=>x.skill)])]
    .filter(id=>id&&defs[id]?.create)
    .map(id=>({id,name:defs[id].name??id,rank:loadout.advancedSkills?.includes(id)?3:firstIds.includes(id)||id===job.start?1:Math.min(2,learnedRanks[id]??job.rank??1),
      maxLevel:defs[id].maxLevel,usable:(!defs[id].needsShield||loadout.shield)&&(!defs[id].weapons||defs[id].weapons.includes(loadout.weapon?.wtype??""))}));
}
const blankPage=()=>({bindings:{},bars:[],levels:{}});
const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));
const codeOk=code=>typeof code==="string"&&/^(Key[A-Z]|Digit[0-9]|Numpad[0-9]|F[1-9]|F1[0-2])$/.test(code)&&!["KeyW","KeyA","KeyS","KeyD","KeyX","KeyB","KeyV"].includes(code);
const readBar=(bar,i)=>({id:typeof bar?.id==="string"?bar.id:"bar"+i,vertical:bar?.vertical===true,hidden:bar?.hidden===true,
  autoPosition:bar?.autoPosition===true||!bar||(!Number.isFinite(bar.x)&&!Number.isFinite(bar.y)),
  x:Number.isFinite(bar?.x)?clamp(bar.x,0,1):.5,y:Number.isFinite(bar?.y)?clamp(bar.y,0,1):.8,
  slots:Array.from({length:BAR_SIZE},(_,j)=>typeof bar?.slots?.[j]==="string"?bar.slots[j]:null)});
export function normalizeSkills(saved){
  const raw=saved?.v===2?saved:{}, pages=Array.from({length:FREE_PAGES},(_,i)=>{
    const old=raw.pages?.[i]??blankPage(),levels={};
    for(const [id,rank] of Object.entries(old.levels??{}))levels[id]=Math.max(levels[id]||1,level(rank));
    return {bindings:Object.fromEntries(Object.entries(old.bindings??{}).filter(([code,id])=>codeOk(code)&&typeof id==="string")),
      bars:Array.isArray(old.bars)?old.bars.map(readBar):[],levels};
  });
  return {v:2,active:raw.active===1?1:0,pages};
}
export function bindSkill(page,code,id,catalog){
  if(!codeOk(code)||!catalog.some(s=>s.id===id)||page.bindings[code]&&page.bindings[code]!==id)return null;
  const bindings=Object.fromEntries(Object.entries(page.bindings).filter(([,v])=>v!==id));
  bindings[code]=id;return {...page,bindings};
}
export const unbindSkill=(page,id)=>({...page,bindings:Object.fromEntries(Object.entries(page.bindings).filter(([,v])=>v!==id))});
export function actualLevel(page,skill){const n=page.levels[skill.id];return Number.isSafeInteger(n)&&n>=1&&Number.isSafeInteger(skill.maxLevel)&&n<=skill.maxLevel?n:1;}
export function startsFor(config,catalog,nativeStarts=[]){
  return catalog.filter(s=>s.usable).map(({id})=>({skill:id,level:Math.max(1,...nativeStarts.filter(x=>x.skill===id).map(x=>level(x.level)))}));
}
export function legalBinding(page,code,catalog){const id=page.bindings[code];return catalog.some(s=>s.id===id&&s.usable)?id:null;}
export function createBar(page){let i=0;while(page.bars.some(b=>b.id==="bar"+i))i++;return {...page,bars:[...page.bars,readBar(null,i)]};}
export function setBar(page,id,patch){return {...page,bars:page.bars.map((b,i)=>b.id===id?readBar({...b,...patch},i):b)};}
export function positionBar(el,bar,w=window.innerWidth,h=window.innerHeight){
  const x=bar.x*Math.max(0,w-el.offsetWidth),y=bar.y*Math.max(0,h-el.offsetHeight);
  el.style.left=x+"px";el.style.top=y+"px";
}
// Layout only unplaced bars against actual measured dimensions. Dragged bars
// keep their saved relative coordinates, even after reload or viewport changes.
export function initialBarPosition(width,height,w,h,reserved,gap=8){
  const maxX=Math.max(0,width-w),maxY=Math.max(0,height-h);
  const xs=new Set([Math.round(maxX/2),0,maxX]),ys=new Set([maxY,0]);
  for(const r of reserved){
    xs.add(clamp(Math.floor(r.left-w-gap),0,maxX));xs.add(clamp(Math.ceil(r.right+gap),0,maxX));
    ys.add(clamp(Math.floor(r.top-h-gap),0,maxY));ys.add(clamp(Math.ceil(r.bottom+gap),0,maxY));
  }
  const free=(x,y)=>reserved.every(r=>x+w+gap<=r.left||x>=r.right+gap||y+h+gap<=r.top||y>=r.bottom+gap);
  const center=maxX/2;
  for(const y of [...ys].sort((a,b)=>b-a))for(const x of [...xs].sort((a,b)=>Math.abs(a-center)-Math.abs(b-center))){
    if(free(x,y))return {x,y,fit:true};
  }
  // A small viewport or arbitrarily many user-created groups can exhaust space.
  // Keep controls reachable; users can hide/reposition groups, no hard count cap.
  return {x:0,y:0,fit:false};
}
export function layoutBars(groups,reserved,width,height){
  const occupied=[...reserved],rect=(x,y,w,h)=>({left:x,top:y,right:x+w,bottom:y+h});
  for(const {el,bar} of groups.filter(g=>!g.bar.autoPosition)){
    positionBar(el,bar,width,height);
    occupied.push(rect(parseFloat(el.style.left),parseFloat(el.style.top),el.offsetWidth,el.offsetHeight));
  }
  for(const {el,bar} of groups.filter(g=>g.bar.autoPosition)){
    const p=initialBarPosition(width,height,el.offsetWidth,el.offsetHeight,occupied);
    el.style.left=p.x+"px";el.style.top=p.y+"px";
    occupied.push(rect(p.x,p.y,el.offsetWidth,el.offsetHeight));
  }
}
export class Meadow {
  constructor(game,size,snapshot){
    this.game=game;this.size=size;this.auto=false;this.target=null;this.queue=new Set();this.repeatBasic=false;
    this.slots=HOMES.map(([x,y],i)=>({i,home:{x:(x+.5)*size,y:(y+.5)*size},enemy:null,done:false,engaged:false}));
    this.saved=Array.isArray(snapshot?.meadowSlots)?snapshot.meadowSlots:null;this.controlled=new Set(game.loadout.noahMeadowStarts.map(x=>x.skill));this.config=game.loadout.noahMeadowConfig;this.wrapped=new WeakSet();this.lastCheckpoint="";
  }
  populate(){
    for(const slot of this.slots){
      const old=this.saved?.find(x=>x.i===slot.i);
      if(old?.done){slot.done=true;continue;}
      const {home}=slot;
      const e=this.game.spawnEnemy(MONSTER,this.game.mobHp,false,home);
      if(!e)throw Error("Meadow native spawn failed");
      slot.enemy=e;
      if(old&&Number.isFinite(old.hp)&&old.hp>0)e.hp=Math.min(e.maxHp,old.hp);
      if(old&&Number.isFinite(old.x)&&Number.isFinite(old.y)&&distance(old,home)<=8*this.size&&(!this.game.walk||this.game.walk.lineClear(home.x,home.y,old.x,old.y))){e.x=old.x;e.y=old.y;}
    }
    this.saved=null;
  }
  snapshot(){return this.slots.map(({i,enemy,done})=>done||enemy&&!alive(enemy)?{i,done:true}:enemy?{i,hp:enemy.hp,x:enemy.x,y:enemy.y}:{i});}
  chaseTarget(enemy){
    const slot=this.slots.find(s=>s.enemy===enemy);
    if(!slot)return this.game.player;
    const p=this.game.player, {home}=slot;
    if(distance(p,home)>8*this.size||distance(enemy,home)>8*this.size){slot.engaged=false;slot.returning=true;}
    if(slot.returning&&distance(enemy,home)<6)slot.returning=false;
    if(!slot.returning&&distance(p,home)<=8*this.size&&(distance(enemy,p)<=4*this.size||enemy.hp<enemy.maxHp&&distance(p,home)<=4*this.size))slot.engaged=true;
    return slot.engaged?p:home;
  }
  resting(enemy,target){return target!==this.game.player&&distance(enemy,target)<6;}
  restoreLevels(catalog){const page=this.config.pages[this.config.active];for(const w of this.game.weapons){const skill=catalog.find(s=>s.id===w.id);if(skill)w.level=actualLevel(page,skill);}}
  timers(){return this.game.weapons.filter(w=>this.controlled.has(w.id)||w.id===this.game.basicAttack).map(w=>({id:w.id,timer:Math.max(0,w.timer||0),cdTotal:w.cdTotal||0}));}
  restoreTimers(saved){for(const row of Array.isArray(saved)?saved:[]){const w=this.game.weapons.find(w=>w.id===row.id);if(w&&Number.isFinite(row.timer)&&row.timer>=0){w.timer=row.timer;if(Number.isFinite(row.cdTotal))w.cdTotal=row.cdTotal;}}}
  checkpoint(){
    const g=this.game,key=[g.kills,g.runLoot.length,g.runCards.length,g.runEggs.length,g.runJewels.length].join(":");
    if(this.lastCheckpoint===key)return;this.lastCheckpoint=key;this.onCheckpoint?.();
  }
  // Wrap only individual meadow weapon instances. Echo/cast/zone progression
  // stays in the native step, and the damage/cooldown formulas are untouched.
  tickWeapon(w,dt){
    if(!this.controlled.has(w.id)&&w.id!==this.game.basicAttack){w.update(dt,this.game);return;}
    if(!this.wrapped.has(w)){
      this.wrapped.add(w);const controller=this, original=w.step;
      if(typeof original==="function")w.step=function(delta,g){
        if(this.casting||this.timer>delta)return original.call(this,delta,g);
        // Preserve echoes even if a new manual activation is not requested.
        if(!controller.allow(this)){if(this.echo&&(this.echo.left-=delta)<=0)this.fireEcho(g);this.timer=Math.max(0,this.timer-delta);return;}
        controller.aiming=this;try{return original.call(this,delta,g);}finally{controller.aiming=null;}
      };
      for(const key of ["aim","pick"]){
        const native=w[key];if(typeof native!=="function")continue;
        w[key]=function(...args){return controller.aiming===this?controller.withAim(()=>native.apply(this,args)):native.apply(this,args);};
      }
    }
    // Orbit weapons implement their own activation instead of the native step.
    // Already-active and permanent effects still tick (including on-end hooks).
    if(w.type==="orbit"&&w.activeLeft<=0&&!w.cfg?.permanent&&!w.alwaysOn?.()&&w.timer<=dt&&!this.allow(w)){w.timer=Math.max(0,w.timer-dt);return;}
    w.update(dt,this.game);
  }
  withAim(fn){
    if(this.aimScope)return fn();
    const g=this.game,nearest=g.nearestEnemies,priority=g.priorityEnemies;
    this.aimScope=true;
    g.nearestEnemies=(n,r)=>this.aim(nearest.call(g,Infinity,r),n);
    g.priorityEnemies=(n,r)=>this.aim(nearest.call(g,Infinity,r),n);
    try{return fn();}finally{g.nearestEnemies=nearest;g.priorityEnemies=priority;this.aimScope=false;}
  }
  candidates(){return this.game.enemies.filter(alive).sort((a,b)=>distance(a,this.game.player)-distance(b,this.game.player));}
  select(enemy){this.target=alive(enemy)?enemy:null;this.queue.clear();this.repeatBasic=false;return this.target;}
  cycle(){const list=this.candidates().filter(e=>this.game.inView(e.x,e.y));return this.select(list[(list.indexOf(this.target)+1)%list.length]);}
  stop(){this.auto=false;this.select(null);this.game.movePath=null;}
  request(id){if(id===this.game.basicAttack){if(!alive(this.target))this.cycle();this.repeatBasic=!!this.target;return;}if(this.controlled.has(id)){if(!alive(this.target))this.cycle();this.queue.add(id);}}
  prepare(){
    if(!alive(this.target)){this.target=null;this.repeatBasic=false;}
    if(this.auto&&!this.target)this.target=this.candidates().filter(e=>this.game.inView(e.x,e.y))[0]??null;
    if(this.auto&&this.target&&!this.game.movePath){
      const basic=this.game.weapons.find(w=>w.id===this.game.basicAttack);
      const reach=basic?.reach?.(this.game)??basic?.cfg?.range;
      if(Number.isFinite(reach)&&distance(this.target,this.game.player)>=reach)this.game.moveTo(this.target.x,this.target.y);
    }
  }
  // Invoked ONLY when native cooldown is ready and no existing cast is running.
  // Triggered weapons outside configured slots and existing echoes retain the native flow.
  allow(weapon){
    if(weapon.id!==this.game.basicAttack&&!this.controlled.has(weapon.id))return true;
    const basic=weapon.id===this.game.basicAttack;
    if(!((this.auto&&alive(this.target))||(basic?this.repeatBasic:this.queue.has(weapon.id))))return false;
    if(!basic&&!this.auto)this.queue.delete(weapon.id);
    return true;
  }
  // Restrict only the initiating native aim query, never damage or AoE resolution.
  aim(list,count){
    if(!alive(this.target)||!list.includes(this.target))return [];
    return [this.target,...list.filter(x=>x!==this.target)].slice(0,count);
  }
}
// The host UI defines --ui globally; there is no per-bar scale.
const u=n=>"calc("+n+"px * var(--ui, 1))";
function box(parent,id,css){const el=document.createElement("section");el.id=id;el.style.cssText="position:fixed;z-index:30;color:#f4f3e9;background:#17251eea;border:1px solid #a5ba83;border-radius:8px;padding:6px;font:"+u(14)+"/1.5 system-ui;"+css;for(const evt of ["pointerdown","pointerup","click","wheel"])el.addEventListener(evt,e=>e.stopPropagation());parent.append(el);return el;}
function button(parent,label,act){const e=document.createElement("button");e.type="button";e.textContent=label;e.style.cssText="background:#344d36;color:white;border:1px solid #91a77e;border-radius:4px;padding:4px 6px;margin:2px;cursor:pointer;font:inherit";e.onclick=act;parent.append(e);return e;}
function line(parent,text){const el=document.createElement("div");el.textContent=text;parent.append(el);return el;}
export function mountSkillPanel(read,save,swapTalent){
  const root=box(document.body,"noah-meadow-town-skills","right:12px;top:20%;max-width:min(340px,86vw);");
  const body=document.createElement("div");body.hidden=true;body.style.cssText="max-height:62vh;overflow:auto";
  let tab=1,capture=null,saving=false;
  button(root,"技能",()=>{tab=1;body.hidden=false;render()});button(root,"配置",()=>{tab=0;body.hidden=false;render()});button(root,"收合",()=>{body.hidden=true;capture=null;});
  let trial;
  function closeTrial(){
    window.removeEventListener("message",exitTrial);
    trial?.remove();trial=null;
  }
  function exitTrial(event){
    if(event.origin===location.origin&&event.source===trial?.contentWindow&&event.data==="noah-close-trial")closeTrial();
  }
  button(root,"演武場",()=>{
    const model=read();
    if(!model||trial)return;
    capture=null;
    trial=document.createElement("iframe");
    trial.title="晨港演武場 · 獨立試玩";
    trial.style.cssText="position:fixed;inset:0;width:100%;height:100%;border:0;z-index:2147483646;background:#101f28";
    trial.src=new URL("./noah-skill-trial.html",import.meta.url).href+"#hero="+encodeURIComponent(model.character?.name||"旅人");
    window.addEventListener("message",exitTrial);
    document.body.append(trial);trial.focus();
  });
  root.append(body);
  function render(){
    const model=read();body.replaceChildren();if(!model)return;
    const {catalog,config,locked,talents}=model, page=config.pages[config.active];
    const update=async next=>{if(saving)return;saving=true;body.inert=true;try{if(locked||!await save(next)){line(body,"本機存檔尚未確認，請先完成未結算遠征或重試。");return;}render();}finally{saving=false;body.inert=false;}};
    const modify=next=>update({...config,pages:config.pages.map((p,i)=>i===config.active?next:p)});
    if(locked)line(body,"有未結算遠征，僅可檢視。");
    if(tab===0){
      line(body,"技能配置");for(let i=0;i<FREE_PAGES;i++){const b=button(body,"配置 "+(i+1)+(config.active===i?" ✓":""),()=>update({...config,active:i}));b.disabled=locked;}
      line(body,"第 3、4 頁待購買規格確認，尚未開放。");
      line(body,"職業天賦配置（沿用現有天賦點）");
      for(let i=0;i<FREE_PAGES;i++){const b=button(body,"天賦 "+(i+1)+(talents.active===i?" ✓":""),async()=>{if(saving||locked)return;saving=true;body.inert=true;try{if(await swapTalent(i))render();else line(body,"天賦存檔未確認。");}finally{saving=false;body.inert=false;}});b.disabled=locked;}
      line(body,"兩類配置獨立；新 SP/TP 產量未定，尚未開放新配點或購買。");
      return;
    }
    for(let i=1;i<=3;i++)button(body,["一轉","二轉","三轉"][i-1],()=>{tab=i;render();});
    if(tab===3){line(body,"三轉未開放新解鎖");if(!catalog.some(s=>s.rank===3))return;}
    for(const s of catalog.filter(s=>s.rank===tab)){
      const row=line(body,s.name+" LV"+actualLevel(page,s)+(s.usable?"":"（裝備條件未滿足）"));
      const old=Object.keys(page.bindings).find(k=>page.bindings[k]===s.id);
      const bind=button(row,old??"綁定",()=>{capture={id:s.id,page,modify};bind.textContent="按下要綁定的鍵";});bind.disabled=locked;
      if(old){const b=button(row,"解除",()=>modify(unbindSkill(page,s.id)));b.disabled=locked;}
    }
    const add=button(body,"新增 6 格快捷欄",()=>modify(createBar(page)));add.disabled=locked;
    for(const bar of page.bars){
      line(body,"快捷欄 "+(page.bars.indexOf(bar)+1));for(let i=0;i<BAR_SIZE;i++){
        const sel=document.createElement("select");sel.add(new Option("空欄",""));for(const s of catalog)sel.add(new Option(s.name,s.id));sel.value=bar.slots[i]??"";sel.disabled=locked;
        sel.onchange=()=>modify(setBar(page,bar.id,{slots:bar.slots.map((id,j)=>j===i?sel.value||null:id)}));body.append(sel);
      }
      const b=button(body,bar.hidden?"顯示":"隱藏",()=>modify(setBar(page,bar.id,{hidden:!bar.hidden})));b.disabled=locked;
    }
  }
  const key=e=>{if(!capture)return;e.preventDefault();e.stopImmediatePropagation();const c=capture;capture=null;const m=read();if(!m||m.locked)return;
    // Temporary safe collision policy: reject reserved or already assigned keys;
    // never override native movement/pause. No numeric skill count limit.
    const next=bindSkill(c.page,e.code,c.id,m.catalog);if(next)c.modify(next);else{render();line(body,"此按鍵暫不可用或已綁定，請選其他鍵。");}};
  window.addEventListener("keydown",key,true);
  return ()=>{closeTrial();window.removeEventListener("keydown",key,true);root.remove();};
}
export function mountCombat(game,controller,labels,saveConfig){
  const root=box(document.body,"noah-meadow-combat","bottom:13%;left:50%;transform:translateX(-50%);max-width:90vw;text-align:center;");
  const status=document.createElement("div");root.append(status);
  const mode=button(root,"手動",()=>{controller.auto=!controller.auto;if(!controller.auto)controller.stop();mode.textContent=controller.auto?"自動｜切回手動":"手動｜開始自動";});
  button(root,"選敵 Tab",()=>controller.cycle());button(root,"普攻 Space",()=>controller.request(game.basicAttack));button(root,"脫戰 X",()=>controller.stop());
  const config=controller.config;let page=config.pages[config.active],groups=[],saving=false,activeDrag=false;
  const barsRoot=document.createElement("div");document.body.append(barsRoot);
  const update=async next=>{if(saving)return false;saving=true;barsRoot.inert=true;const whole={...config,pages:config.pages.map((p,i)=>i===config.active?next:p)};
    try{if(!await saveConfig(whole)){status.textContent="本機快捷欄存檔未確認";return false;}page=next;controller.config=whole;return true;}finally{saving=false;barsRoot.inert=false;}};
  function renderBars(){
    barsRoot.replaceChildren();groups=[];
    for(const bar of page.bars){
      if(bar.hidden)continue;
      const el=box(barsRoot,"noah-meadow-"+bar.id,"padding:3px;");
      const handle=button(el,"↕ 拖曳",()=>{});handle.style.touchAction="none";
      let dragging=false,ox=0,oy=0;
      handle.onpointerdown=e=>{e.preventDefault();e.stopPropagation();dragging=true;activeDrag=true;const r=el.getBoundingClientRect();ox=e.clientX-r.left;oy=e.clientY-r.top;handle.setPointerCapture(e.pointerId);};
      handle.onpointermove=e=>{if(!dragging)return;el.style.left=clamp(e.clientX-ox,0,Math.max(0,innerWidth-el.offsetWidth))+"px";el.style.top=clamp(e.clientY-oy,0,Math.max(0,innerHeight-el.offsetHeight))+"px";};
      const finish=async e=>{if(!dragging)return;dragging=false;activeDrag=false;const p={autoPosition:false,x:parseFloat(el.style.left)/Math.max(1,innerWidth-el.offsetWidth),y:parseFloat(el.style.top)/Math.max(1,innerHeight-el.offsetHeight)};await update(setBar(page,bar.id,p));reposition();};
      handle.onpointerup=finish;handle.onpointercancel=finish;
      button(el,bar.vertical?"橫向":"直向",async()=>{if(await update(setBar(page,bar.id,{vertical:!bar.vertical})))renderBars();});
      button(el,"隱藏",async()=>{if(await update(setBar(page,bar.id,{hidden:true})))renderBars();});
      const slots=document.createElement("div");slots.style.cssText="display:grid;grid-template-columns:repeat("+(bar.vertical?1:6)+","+u(49)+");gap:2px";el.append(slots);
      bar.slots.forEach(id=>{const b=button(slots,id?labels(id):"—",()=>{if(id)controller.request(id)});b.style.cssText+=";width:100%;height:"+u(42)+";overflow:hidden;padding:0;margin:0;line-height:1.15;font-size:"+u(11);b.disabled=!id||!controller.controlled.has(id);const key=Object.keys(page.bindings).find(k=>page.bindings[k]===id);b.title=(key?key+" ":"")+(id?labels(id):"空欄");b.textContent=id?(key?key.replace("Key","").replace("Digit","")+" ":"")+labels(id):"—";});
      groups.push({el,id:bar.id});
    }
    reposition();
  }
  button(root,"顯示已隱藏快捷欄",async()=>{if(await update({...page,bars:page.bars.map(b=>({...b,hidden:false}))}))renderBars();});
  const reposition=()=>!activeDrag&&layoutBars(groups.map(({el,id})=>({el,bar:page.bars.find(x=>x.id===id)})).filter(g=>g.bar),[root.getBoundingClientRect()],innerWidth,innerHeight);
  renderBars();
  window.addEventListener("resize",reposition);
  const controlsResize=new ResizeObserver(reposition);controlsResize.observe(root);
  const ob=new MutationObserver(reposition);ob.observe(document.documentElement,{attributes:true,attributeFilter:["style"]});
  const keys=e=>{if(game.state!=="playing"||e.repeat||e.ctrlKey||e.metaKey||e.altKey||/INPUT|TEXTAREA|SELECT/.test(e.target?.tagName))return;let used=true;
    if(e.code==="Tab")controller.cycle();else if(e.code==="Space")controller.request(game.basicAttack);else if(e.code==="KeyX")controller.stop();else {const id=page.bindings[e.code];if(controller.controlled.has(id))controller.request(id);else used=false;}
    if(used){e.preventDefault();e.stopImmediatePropagation();}
    else if(["KeyW","KeyA","KeyS","KeyD","ArrowUp","ArrowDown","ArrowLeft","ArrowRight"].includes(e.code)&&controller.auto)controller.stop();
  };
  const mouse=e=>{
    if(game.state!=="playing"||e.button!==0)return;
    const target=e.target;if(!(target instanceof HTMLCanvasElement))return;
    const rect=target.getBoundingClientRect(),px=(e.clientX-rect.left)*game.app.screen.width/rect.width,py=(e.clientY-rect.top)*game.app.screen.height/rect.height;
    const hit=controller.candidates().filter(m=>game.inView(m.x,m.y)).map(m=>({m,p:game.screenPos(m.x,m.y,20)})).filter(({p})=>Math.hypot(p.x-px,p.y-py)<32).sort((a,b)=>Math.hypot(a.p.x-px,a.p.y-py)-Math.hypot(b.p.x-px,b.p.y-py))[0];
    if(hit){controller.select(hit.m);game.movePath=null;e.preventDefault();e.stopImmediatePropagation();}
    else if(controller.auto||controller.repeatBasic)controller.stop();
  };
  window.addEventListener("keydown",keys,true);window.addEventListener("pointerdown",mouse,true);
  const timer=setInterval(()=>{const m=controller.target;mode.textContent=controller.auto?"自動｜切回手動":"手動｜開始自動";status.textContent=alive(m)?labels(m.def.id)+" HP "+Math.ceil(m.hp)+"/"+m.maxHp:"未選敵";},150);
  return ()=>{clearInterval(timer);ob.disconnect();controlsResize.disconnect();root.remove();barsRoot.remove();window.removeEventListener("resize",reposition);window.removeEventListener("keydown",keys,true);window.removeEventListener("pointerdown",mouse,true);};
}

