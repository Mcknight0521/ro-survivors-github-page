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
      maxLevel:defs[id].maxLevel,usable:(!defs[id].needsShield||loadout.shield)&&(!defs[id].weapons||defs[id].weapons.includes(loadout.weapon?.wtype??""))})).concat(kitFor(job));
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
  return catalog.filter(s=>s.usable&&!s.fieldAction).map(({id})=>({skill:id,level:Math.max(1,...nativeStarts.filter(x=>x.skill===id).map(x=>level(x.level)))}));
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
export const RESPAWN_SECONDS=10;
export class Meadow {
  constructor(game,size,snapshot){
    this.resuming=!!snapshot;this.game=game;this.size=size;this.auto=false;this.target=null;this.queue=new Set();this.repeatBasic=false;
    this.slots=HOMES.map(([x,y],i)=>({i,home:{x:(x+.5)*size,y:(y+.5)*size},enemy:null,done:false,engaged:false}));
    this.saved=Array.isArray(snapshot?.meadowSlots)?snapshot.meadowSlots:null;this.controlled=new Set(game.loadout.noahMeadowStarts.map(x=>x.skill));this.config=game.loadout.noahMeadowConfig;this.wrapped=new WeakSet();this.lastCheckpoint="";
  }
  populate(){
    for(const slot of this.slots){
      const old=this.saved?.find(x=>x.i===slot.i);
      if(old?.done){slot.done=true;slot.due=(this.game.time||0)+(Number.isFinite(old.remaining)?clamp(old.remaining,0,RESPAWN_SECONDS):RESPAWN_SECONDS);continue;}
      const {home}=slot;
      const e=this.game.spawnEnemy(MONSTER,this.game.mobHp,false,home);
      if(!e)throw Error("Meadow native spawn failed");
      slot.enemy=e;
      if(old&&Number.isFinite(old.hp)&&old.hp>0)e.hp=Math.min(e.maxHp,old.hp);
      if(old&&Number.isFinite(old.x)&&Number.isFinite(old.y)&&distance(old,home)<=8*this.size&&(!this.game.walk||this.game.walk.lineClear(home.x,home.y,old.x,old.y))){e.x=old.x;e.y=old.y;}
    }
    this.saved=null;
  }
  scheduleDeaths(){
    for(const slot of this.slots){
      if(!slot.done&&slot.enemy&&!alive(slot.enemy)){
        slot.done=true;slot.due=(this.game.time||0)+RESPAWN_SECONDS;
        slot.engaged=false;slot.returning=false;
      }
    }
  }
  respawn(){
    const g=this.game;
    if(g.state!=="playing"||g.player.dead)return;
    this.scheduleDeaths();
    for(const slot of this.slots){
      if(!slot.done||g.time<slot.due)continue;
      const enemy=g.spawnEnemy(MONSTER,g.mobHp,false,slot.home);
      if(!enemy){slot.due=g.time+1;continue}
      Object.assign(slot,{enemy,done:false,due:0,engaged:false,returning:false});
      this.lastCheckpoint="";
    }
  }
  snapshot(){
    this.scheduleDeaths();
    return this.slots.map(({i,enemy,done,due})=>done?{i,done:true,remaining:clamp(due-(this.game.time||0),0,RESPAWN_SECONDS)}:enemy?{i,hp:enemy.hp,x:enemy.x,y:enemy.y}:{i});
  }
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
  timers(){return (this.kit?.save()??[]).concat(this.game.weapons.filter(w=>this.controlled.has(w.id)||w.id===this.game.basicAttack).map(w=>({id:w.id,timer:Math.max(0,w.timer||0),cdTotal:w.cdTotal||0})));}
  restoreTimers(saved){
    const skills=this.game.loadout.noahMeadowCatalog?.filter(s=>s.fieldAction)??[];
    if(skills.length===4&&!this.kit){this.kit=new FieldKit(this,skills);this.kit.restore(Array.isArray(saved)?saved:[])}
    for(const row of Array.isArray(saved)?saved:[]){const w=this.game.weapons.find(w=>w.id===row.id);if(w&&Number.isFinite(row.timer)&&row.timer>=0){w.timer=row.timer;if(Number.isFinite(row.cdTotal))w.cdTotal=row.cdTotal;}}}
  checkpoint(){
    this.respawn();
    const g=this.game,key=[g.kills,g.runLoot.length,g.runCards.length,g.runEggs.length,g.runJewels.length].join(":");
    if(this.lastCheckpoint===key)return;this.lastCheckpoint=key;this.onCheckpoint?.();
  }
  // Wrap only individual meadow weapon instances. Echo/cast/zone progression
  // stays in the native step, and the damage/cooldown formulas are untouched.
  tickWeapon(w,dt){
    if(this.kit&&w.id===this.game.basicAttack)dt*=1+(this.kit.j===1?.01:this.kit.j===5?.015:0)+(this.kit.rush>this.game.time?.08:0);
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
  stop(){if(this.kit){this.kit.spin=false;this.kit.sync()}this.auto=false;this.select(null);this.game.movePath=null;}
  request(id){const s=this.kit?.skills.find(x=>x.id===id);if(s)return this.kit.cast(s.n);if(this.kit?.spin)return this.kit.notice("先按旋風斬停轉");if(id===this.game.basicAttack){if(!alive(this.target))this.cycle();this.repeatBasic=!!this.target;return;}if(this.controlled.has(id)){if(!alive(this.target))this.cycle();this.queue.add(id);}}
  prepare(){
    if(!alive(this.target)){this.target=null;this.repeatBasic=false;}
    if(this.auto&&!this.target)this.target=this.candidates().filter(e=>this.game.inView(e.x,e.y))[0]??null;
    this.kit?.tick();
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
    if(this.kit?.spin)return false;
    const basic=weapon.id===this.game.basicAttack;
    if(this.kit&&this.kit.hide>this.game.time&&this.auto)return false;
    if(!((this.auto&&alive(this.target))||(basic?this.repeatBasic:this.queue.has(weapon.id))))return false;
    if(!basic&&!this.auto)this.queue.delete(weapon.id);
    this.kit?.reveal();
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
  let tab=1,capture=null,saving=false,category="全部",sort=false;
  const open=n=>{capture=null;tab=n;body.hidden=false;body.scrollTop=0;render()};
  button(root,"角色",()=>open(-1));button(root,"裝備",()=>open(-2));
  button(root,"技能",()=>{tab=1;body.hidden=false;render()});button(root,"配置",()=>{tab=0;body.hidden=false;render()});button(root,"收合",()=>{body.hidden=true;capture=null;});
  button(root,"天賦",()=>open(-3));button(root,"背包",()=>{category="全部";open(-4)});
  root.append(body);
  let db;
  import("./build/soul_linker-JI7_ZzFw.js").then(m=>{db=m;if(!body.hidden&&tab<0)render()}).catch(()=>{});
  function render(){
    const model=read();body.replaceChildren();if(!model)return;
    const {catalog,config,locked,talents}=model, page=config.pages[config.active];
    const update=async next=>{if(saving)return;saving=true;body.inert=true;try{if(locked||!await save(next)){line(body,"本機存檔尚未確認，請先完成未結算遠征或重試。");return;}render();}finally{saving=false;body.inert=false;}};
    const modify=next=>update({...config,pages:config.pages.map((p,i)=>i===config.active?next:p)});
    if(locked)line(body,"有未結算遠征，僅可檢視。");
    const fieldSkills=catalog.filter(s=>s.fieldAction),j=fieldSkills.length?fieldSkills[0].n>>2:-1;
    const ch=model.character;
    if(tab<0){
      const title=line(body,(ch.name||"旅人")+"　LV "+ch.level+"　JOB "+ch.jobLevel+" · 晨港城");
      title.style.cssText="color:#ffdf95;font-weight:bold;margin:6px";
      if(tab===-1){
        line(body,"職業　"+(db?.j?translate(db,db.j(ch.promotion||ch.job)?.name):ch.job));
        line(body,"EXP "+ch.exp+" · JOB EXP "+ch.jobExp);
        for(const key of ["str","agi","vit","int","dex","luk"])line(body,key.toUpperCase()+"　"+(ch.stats?.[key]??"—"));
        if(j>=0){line(body,"翠野 · "+familyNames[j]+"系");line(body,"MP 上限 "+mpMax(j)+"　自然回復 "+mpRate(j)+"／秒");
          line(body,locked?"繼續遠征時讀取場內剩餘 MP。":"新遠征以滿 MP 出發，旋風斬引導時暫停回魔。");
          line(body,"試玩數值，僅本職新技能使用。")}
        button(body,"查看技能",()=>open(1));return;
      }
      if(tab===-3){
        for(const [id,level] of Object.entries(ch.talents??{}).filter(([,v])=>v>0))line(body,translate(db,db?.d?.[id]?.name??id)+"　LV "+level);
        if(!Object.values(ch.talents??{}).some(v=>v>0))line(body,"尚未分配天賦");
        button(body,"切換配置",()=>open(0));return;
      }
      const rows=bagRows(ch,db),gear=tab===-2;
      if(!gear){
        for(const cat of ["全部","裝備","卡片","消耗品","材料","通貨","其他"])button(body,(category===cat?"✓ ":"")+cat,()=>{category=cat;render()});
        button(body,sort?"恢復順序":"按名稱整理",()=>{sort=!sort;render()});
        line(body,"角色持有物 · 不含共用倉庫、帳號錢包與未結算拾取");
      }
      const shown=rows.filter(r=>gear?r.worn:category==="全部"||r.cat===category);
      if(sort)shown.sort((a,b)=>a.name.localeCompare(b.name,"zh-Hant"));
      if(!shown.length)line(body,!gear&&["消耗品","通貨","其他","材料"].includes(category)?"此分類尚未接入角色背包":"此處沒有物品");
      for(const r of shown){
        const detail=document.createElement("details"),head=document.createElement("summary");
        head.style.cssText="cursor:pointer;padding:6px;border-bottom:1px solid #ffffff24";
        head.textContent=(r.worn?"◆ ":"")+r.name+" × "+r.count;
        if(r.icon){const img=document.createElement("img");img.src=r.icon;img.alt="";img.style.cssText="width:26px;height:26px;vertical-align:middle;margin-right:5px";head.prepend(img)}
        detail.append(head);line(detail,r.description);
        if(r.slot&&!r.worn){const equipped=rows.filter(x=>x.worn&&x.slot===r.slot);
          for(const x of equipped)line(detail,"已穿戴　"+x.name+" · "+x.description)}
        body.append(detail);
      }
      if(gear)button(body,"查看背包裝備",()=>{category="裝備";open(-4)});
      return;
    }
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
    const field=catalog.filter(s=>s.fieldAction);
    if(tab===1&&field.length){const j=field[0].n>>2;line(body,"翠野 · "+familyNames[j]+" LV1　直接點按或用未占用的 1–4 鍵");line(body,"被動已啟用 · "+skillNames.slice(8*j,8*j+4).join("／"));}
    if(tab===1&&j>=0){
      line(body,"MP 上限 "+mpMax(j)+" · 每秒 +"+mpRate(j)+" · 僅下列新技能消耗");
      for(const text of passiveInfo[j])line(body,text);
    }
    for(const s of catalog.filter(s=>s.rank===tab).sort((a,b)=>Number(!!b.fieldAction)-Number(!!a.fieldAction))){
      const row=line(body,s.name+" LV"+actualLevel(page,s)+(s.usable?"":"（裝備條件未滿足）"));
      if(s.fieldAction){
        const n=s.n;row.style.cssText="border-top:1px solid #ffffff22;padding:6px 0;color:#ffdf95";
        line(row,actionInfo[n]).style.color="#ecf2de";
        line(row,mana[n]+" MP"+(n===1?"／秒":"")+" · "+(n===1?"引導":(castBase[n]?castBase[n]+" 秒詠唱":"瞬發"))+" · 冷卻 "+cooldown[n]+" 秒").style.color="#9edff8";
      }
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
  return ()=>{window.removeEventListener("keydown",key,true);root.remove();};
}
export function mountCombat(game,controller,labels,saveConfig){
  const root=box(document.body,"noah-meadow-combat","bottom:13%;left:50%;transform:translateX(-50%);max-width:90vw;text-align:center;");
  const status=document.createElement("div");root.append(status);
  const mode=button(root,"手動",()=>{controller.auto=!controller.auto;if(!controller.auto)controller.stop();mode.textContent=controller.auto?"自動｜切回手動":"手動｜開始自動";});
  button(root,"選敵 Tab",()=>controller.cycle());button(root,"普攻 Space",()=>controller.request(game.basicAttack));button(root,"脫戰 X",()=>controller.stop());
  const config=controller.config;let page=config.pages[config.active],groups=[],saving=false,activeDrag=false;
  const unmount=mountFieldSkills(root,controller,()=>page);
  const label=labels;labels=id=>controller.kit?.skills.find(x=>x.id===id)?.name??label(id);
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
      bar.slots.forEach(id=>{const b=button(slots,id?labels(id):"—",()=>{if(id)controller.request(id)});b.style.cssText+=";width:100%;height:"+u(42)+";overflow:hidden;padding:0;margin:0;line-height:1.15;font-size:"+u(11);b.disabled=!id||(!controller.controlled.has(id)&&!controller.kit?.skills.some(x=>x.id===id));const key=Object.keys(page.bindings).find(k=>page.bindings[k]===id);b.title=(key?key+" ":"")+(id?labels(id):"空欄");b.textContent=id?(key?key.replace("Key","").replace("Digit","")+" ":"")+labels(id):"—";});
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
    if(e.code==="Tab")controller.cycle();else if(e.code==="Space")controller.request(game.basicAttack);else if(e.code==="KeyX")controller.stop();else {const kit=controller.kit?.skills??[],fallback=/^Digit[1-4]$/.test(e.code)?kit[Number(e.code.at(-1))-1]:null;const id=page.bindings[e.code]??(fallback&&!Object.values(page.bindings).includes(fallback.id)?fallback.id:null);if(controller.controlled.has(id)||kit.some(x=>x.id===id))controller.request(id);else used=false;}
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
  const loot=button(root,"拾取清單",()=>{pending.hidden=!pending.hidden;refreshLoot()});
  const pending=line(root,"");pending.hidden=true;pending.style.cssText="max-height:15vh;overflow:auto;white-space:pre-line";
  let db;import("./build/soul_linker-JI7_ZzFw.js").then(m=>db=m).catch(()=>{});
  function refreshLoot(){
    if(pending.hidden)return;
    const drops=[...(game.runLoot??[]).map(r=>(db?.d0?.(r.id)??r.id)+(r.autoSold?"（自售）":"")),...(game.runCards??[]).map(r=>(db?.c$?.(r.id??r)??r.id??r))];
    pending.textContent="本次裝備與卡片 · 回城結算\n"+(drops.join("、")||"尚無拾取");
  }
  const timer=setInterval(()=>{refreshLoot();const m=controller.target;mode.textContent=controller.auto?"自動｜切回手動":"手動｜開始自動";status.textContent=alive(m)?labels(m.def.id)+" HP "+Math.ceil(m.hp)+"/"+m.maxHp:"未選敵";
    const wait=controller.slots.filter(x=>x.done);
    if(wait.length)status.textContent+=" · "+wait.length+" 處重生中，最近 "+Math.ceil(Math.max(0,Math.min(...wait.map(x=>x.due))-game.time))+" 秒";
  },150);
  return ()=>{unmount();clearInterval(timer);ob.disconnect();controlsResize.disconnect();root.remove();barsRoot.remove();window.removeEventListener("resize",reposition);window.removeEventListener("keydown",keys,true);window.removeEventListener("pointerdown",mouse,true);};
}


// First-job skills are actions on the live character, never inventory weapons.
const families=[
  "swordsman knight crusader lord_knight paladin",
  "archer hunter sniper bard dancer clown gypsy gunslinger",
  "mage wizard sage professor high_wizard",
  "thief ninja assassin rogue assassin_cross stalker",
  "acolyte priest high_priest",
  "taekwon fighter monk champion star_gladiator soul_linker"
].map(s=>s.split(" "));
const familyNames=["劍士","弓箭手","法師","盜賊","牧師","格鬥家"];
const skillNames=["強健體魄","鋼鐵之軀","自我修補","武器大師","重擊","旋風斬","衝鋒","防禦姿態","弓術基礎","穩定放弦","追風步","遠望","雙發矢","留傷箭","扇形散射","撤步射擊","魔力研習","魔力容器","調息","咒文熟讀","火矢","冰針","落焰","魔力衣","短刃精通","察隙","輕身","夜行步","潛行","破隱斬","雙刃","迴身刃","祈禱研習","慈心","靜心","信念","曙光彈","治療術","晨光","祝禱","拳法基礎","壯骨","快拳","吐納","三連拳","踏步拳","掃堂腿","疾拳"];
const mana=[15,3,12,15,14,16,22,12,20,12,32,24,18,20,13,19,12,18,36,20,14,9,18,18];
const cooldown=[2,0,7,15,2,6,5,9,3,4,7,18,18,6,2,5,2,2,8,5,2,4,4,14];
function kitFor(job){
  const index=id=>families.findIndex(list=>list.includes(id?.replace?.(/_peco$/,"")));
  const j=index(job?.id)>=0?index(job.id):index(job?.base);
  if(j<0)return [];
  return skillNames.slice(j*8+4,j*8+8).map((name,i)=>({
    id:"noah_lv1_"+(j*4+i),name,rank:1,maxLevel:1,usable:true,fieldAction:true,n:j*4+i
  }));
}
const point=v=>({x:v.x,y:v.y});
export class FieldKit{
  constructor(controller,skills){
    this.c=controller;const g=this.g=controller.game;
    this.skills=skills;this.j=skills[0].n>>2;
    this.max=mpMax(this.j);this.mp=this.max;
    this.ready=new Map();this.effects=[];this.casts=[];this.dots=new Map();
    this.last=g.time;this.guard=this.ward=this.shield=this.bless=this.rush=this.hide=0;
    this.message="";this.until=0;this.spin=false;
    const hurt=g.hurtPlayer;
    g.hurtPlayer=(amount,enemy,pierce,magic)=>{
      if(this.ward>g.time&&this.shield>0&&!g.god&&!g.player.dead&&g.pickShieldUntil<=g.time){
        const absorb=Math.min(this.shield,amount);this.shield-=absorb;amount-=absorb;
        if(amount<=0)return;
      }
      const hp=g.hp;
      const result=hurt.call(g,amount,enemy,pierce,magic);
      if(g.hp<hp)this.reveal();
      return result;
    };
    const recompute=g.recomputeStats;
    g.recomputeStats=(...args)=>{
      const hp=g.hp,max=g.stats.maxHp;
      recompute.apply(g,args);
      this.passives();
      g.hp=Math.min(g.stats.maxHp,hp+Math.max(0,g.stats.maxHp-max));
    };
    this.passives();
    if(!controller.resuming)g.hp+=this.hpBonus;
    for(const s of skills)g.hitElem?.set(s.id,({8:"fire",9:"water",10:"fire",16:"holy"})[s.n]??"neutral");
  }
  passives(){
    const s=this.g.stats,j=this.j;
    this.hpBonus=j===0?5:j===5?8:0;s.maxHp+=this.hpBonus;
    if(j===0){s.def+=3;s.regen+=10}
    if(j===5)s.regen+=6;
    if(j===3){s.critChance=Math.min(1,s.critChance+.005);s.flee=Math.min(.5,s.flee+.005)}
    if(j===2||j===4)s.matk+=2;else{s.atk+=2;s.atkRanged+=2}
    if(j===2)s.castHaste+=.01;
    if(j===1)s.speedMult*=1.01;
    this.baseSpeed=s.speedMult;this.baseReduction=s.damageReduction;
    this.sync();
  }
  sync(){
    const g=this.g;
    g.stats.speedMult=this.baseSpeed*(this.spin?.8:this.hide>g.time?1.03:1);
    g.stats.damageReduction=this.guard>g.time?Math.max(this.baseReduction,Math.min(.6,this.baseReduction+.1)):this.baseReduction;
  }
  reveal(){
    if(this.hide&&this.g.hiddenUntil===this.hide)this.g.hiddenUntil=this.g.time;
    this.hide=0;
  }
  save(){
    return [{id:"noah_mp",timer:this.mp},...this.skills.map(s=>({id:s.id,timer:this.left(s.n)}))];
  }
  restore(rows){
    for(const r of rows??[]){
      if(!Number.isFinite(r?.timer))continue;
      if(r.id==="noah_mp")this.mp=clamp(r.timer,0,this.max);
      const s=this.skills.find(x=>x.id===r.id);
      if(s)this.ready.set(s.n,this.g.time+clamp(r.timer,0,cooldown[s.n]));
    }
  }
  left(n){return Math.max(0,(this.ready.get(n)??0)-this.g.time)}
  reach(){
    const g=this.g,w=g.weapons.find(x=>x.id===g.basicAttack);
    const value=w?.reach?.(g)??w?.cfg?.range;
    return Number.isFinite(value)?value:this.c.size*([1,2,4].includes(this.j)?8:2);
  }
  notice(msg){this.message=msg;this.until=this.g.time+1.6}
  fx(a,b,color,r=0){
    this.effects.push({a:point(a),b:point(b),color,r,start:this.g.time});
    if(this.effects.length>32)this.effects.shift();
  }
  step(x,y){
    const g=this.g,p=g.player,from=point(p);
    const [a,b]=g.walk?.resolveSwept?.(p.x,p.y,x,y)??g.walk?.resolve?.(p.x,p.y,x,y)??[p.x,p.y];
    if(g.walk?.lineClear(p.x,p.y,a,b)){p.x=a;p.y=b;g.movePath=null;this.fx(from,p,"#fff5a2")}
  }
  power(){
    const s=this.g.stats;
    return Math.max(1,this.j===1?s.atkRanged:[2,4].includes(this.j)?s.matk:s.atk)*(this.bless>this.g.time?1.03:1);
  }
  hit(n,m,pct,count=1){
    const g=this.g;
    if(!alive(m))return;
    this.fx(g.player,m,({8:"#ff9346",9:"#80e8ff",10:"#ff6638",16:"#fff4ae"})[n]??["#ffd082","#a5ffba","#68dcff","#de96ff","#fff7ac","#ffbd84"][this.j]);
    for(let i=0;i<count&&alive(m);i++)
      g.damageEnemy(m,this.power()*pct/100,{src:this.skills[n%4].id,part:this.skills[n%4].name,fromX:g.player.x,fromY:g.player.y});
  }
  area(o,r,fn,color="#ffce76"){
    const g=this.g;r*=Math.sqrt(Math.max(.01,g.stats.areaMult||1));
    this.fx(o,o,color,r);
    for(const m of this.c.candidates())if(distance(o,m)<=r+(m.def.radius||0)&&g.walk.lineClear(o.x,o.y,m.x,m.y))fn(m);
  }
  cast(n,automatic=false){
    const g=this.g,c=this.c,p=g.player,u=c.size,now=g.time;
    const fail=msg=>{if(!automatic)this.notice(msg);return false};
    if(!this.skills.some(s=>s.n===n)||g.state!=="playing"||p.dead||g.timeStopUntil>now)return false;
    if(this.spin){if(n===1&&!automatic){this.spin=false;this.sync();return true}return fail("先按旋風斬停轉")}
    if(g.loadout.missingWeapon)return fail("請先裝備武器");
    if(this.left(n)>0||this.casts.some(q=>q.n===n))return fail("冷卻中");
    if(this.mp<mana[n])return fail("MP 不足");
    const reach=this.reach();
    const range=[reach,0,u*7,0,reach+.1*u,reach+.1*u,6*u,reach+.1*u,9*u,8*u,8*u,0,0,reach,reach,0,8*u,0,0,0,reach,4*u,0,0][n];
    if(range&&!alive(c.target))c.cycle();
    const t=c.target;
    if(range){
      if(!alive(t)||!g.inView(t.x,t.y))return fail("請先選敵");
      if(distance(p,t)>range+(t.def.radius||0))return fail("距離太遠，請靠近");
      if(!g.walk.lineClear(p.x,p.y,t.x,t.y))return fail("前方有障礙");
      if(n===2&&distance(p,t)<2*u)return fail("太近，改用重擊");
      p.facingX=t.x-p.x;p.facingY=t.y-p.y;
    }
    const ground=t&&point(t),hidden=this.hide>now;
    if(n!==12)this.reveal();
    this.mp-=mana[n];this.ready.set(n,now+cooldown[n]);
    const delay=(castBase[n]||0)/(1+Math.max(0,g.stats.castHaste||0));
    if(this.j===2||this.j===4)p.cast();else p.attack();
    this.notice(this.skills[n%4].name);
    const fire=()=>{
      const hit=(m,v,k)=>this.hit(n,m,v,k),d=t?Math.max(1,distance(p,t)):1;
      switch(n){
        case 0:hit(t,110);break;
        case 1:this.spin=true;this.paid=now+1;this.next=now;c.repeatBasic=false;c.queue.clear();break;
        case 2:case 21:{
          const f=Math.max(0,1-u/d);this.step(p.x+(t.x-p.x)*f,p.y+(t.y-p.y)*f);
          if(distance(p,t)<=reach+t.def.radius)hit(t,n===2?80:65);break;
        }
        case 3:this.guard=now+3;this.fx(p,p,"#a3d9ff",u);break;
        case 4:hit(t,60,2);break;
        case 5:hit(t,55);if(alive(t))this.dots.set(t,{next:this.dots.get(t)?.next??now+2,left:4});break;
        case 6:this.area(p,6*u,m=>{if((t.x-p.x)*(m.x-p.x)+(t.y-p.y)*(m.y-p.y)>=.866*d*distance(m,p))hit(m,90)},"#a5ffba");break;
        case 7:hit(t,60);this.step(p.x+3*u*(p.x-t.x)/d,p.y+3*u*(p.y-t.y)/d);break;
        case 8:hit(t,150);break;
        case 9:hit(t,75);break;
        case 10:this.area(ground,2.5*u,m=>hit(m,160),"#ff7939");break;
        case 11:this.ward=now+4;this.shield=this.power()*.6;this.fx(p,p,"#88deff",u);break;
        case 12:this.hide=now+4;g.hiddenUntil=Math.max(g.hiddenUntil||0,this.hide);c.repeatBasic=false;c.queue.clear();this.fx(p,p,"#ce86ff",u);break;
        case 13:hit(t,hidden?180:120);break;
        case 14:hit(t,55,2);break;
        case 15:this.area(p,2*u,m=>hit(m,95),"#ce86ff");break;
        case 16:this.area(ground,1.5*u,m=>hit(m,m===t?105:52.5),"#fff5aa");break;
        case 17:case 18:g.healPlayer(this.power()*(n===17?1.2:.65)*1.01);this.fx(p,p,"#91ffb8",u*(n===17?1:4));break;
        case 19:this.bless=now+20;this.fx(p,p,"#fff8ab",u);break;
        case 20:hit(t,38,3);break;
        case 22:this.area(p,2*u,m=>hit(m,85));break;
        case 23:this.rush=now+5;this.fx(p,p,"#ff9466",u);break;
      }
      this.sync();
    };
    if(delay)this.casts.push({n,end:now+delay,fire,ground});else fire();
    return true;
  }

  tick(){
    const g=this.g,c=this.c,now=g.time,p=g.player,u=c.size;
    if(now<=this.last||g.state!=="playing"||p.dead)return;
    const dt=Math.min(.25,now-this.last);this.last=now;
    this.mp=Math.min(this.max,this.mp+(this.spin?0:dt)*mpRate(this.j));
    this.casts=this.casts.filter(q=>{if(q.end>now)return true;q.fire();return false});
    for(const [m,d] of this.dots){
      if(!alive(m)){this.dots.delete(m);continue}
      if(now>=d.next){this.hit(5,m,20);d.next+=2;if(!--d.left)this.dots.delete(m)}
    }
    if(this.spin){
      if(c.auto&&(!alive(c.target)||distance(p,c.target)>3*u))this.spin=false;
      if(now>=this.paid){if(this.mp<3)this.spin=false;else{this.mp-=3;this.paid+=1}}
      if(this.spin&&now>=this.next){
        this.next=now+clamp(g.weapons.find(w=>w.id===g.basicAttack)?.cdTotal||1,.12,2);
        p.attack();this.area(p,2.3*u,m=>this.hit(1,m,70));
      }
    }
    this.sync();
    if(!c.auto||this.spin||!alive(c.target))return;
    const close=distance(p,c.target)<2.2*u;
    for(const i of [[2,3,0,1],[1,2,0,3],[2,0,1,3],[0,1,2,3],[3,1,2,0],[3,1,0,2]][this.j]){
      const n=this.j*4+i;
      if(([1,15,22].includes(n)&&!close)||(n===7&&!close)||(n===12&&this.left(13))||
        (this.hide>now&&n!==13)||(n===19&&this.bless>now)||([17,18].includes(n)&&g.hp>=g.stats.maxHp*.75))continue;
      if(this.cast(n,true))break;
    }
  }
}
function mountFieldSkills(root,controller,pageOf){
  const kit=controller.kit,g=controller.game;
  if(!kit)return ()=>{};
  const meter=line(root,""),track=line(root,""),fill=line(track,""),row=line(root,"");
  track.style.cssText="height:6px;background:#10212f;border-radius:4px;overflow:hidden;margin:3px";
  fill.style.cssText="height:100%;background:linear-gradient(90deg,#4394ed,#75d8ff)";
  row.style.cssText="display:grid;grid-template-columns:repeat(4,1fr)";
  const buttons=kit.skills.map(s=>button(row,s.name,()=>controller.request(s.id)));
  const cv=document.createElement("canvas");
  cv.style.cssText="position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:22";
  document.body.append(cv);const ctx=cv.getContext("2d");
  let frame;
  function draw(){
    frame=requestAnimationFrame(draw);
    if(cv.width!==innerWidth||cv.height!==innerHeight){cv.width=innerWidth;cv.height=innerHeight}
    ctx.clearRect(0,0,cv.width,cv.height);
    const now=g.time;
    kit.effects=kit.effects.filter(e=>now-e.start<.38);
    if(g.state!=="playing")return;
    const project=v=>{const q=g.screenPos(v.x,v.y,16);return {x:q.x*cv.width/g.app.screen.width,y:q.y*cv.height/g.app.screen.height}};
    for(const e of kit.effects){
      const a=project(e.a),b=project(e.b),k=clamp((now-e.start)/.38,0,1);
      ctx.globalAlpha=1-k;ctx.lineWidth=4;ctx.strokeStyle=e.color;ctx.beginPath();
      if(e.r){
        const radius=Math.max(6,distance(a,project({x:e.a.x+e.r,y:e.a.y})))*(.5+.5*k);
        ctx.ellipse(a.x,a.y,radius,radius*.62,0,k*4,k*4+Math.PI*1.85);
      }else{ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.moveTo(b.x-12,b.y+10);ctx.lineTo(b.x+12,b.y-10)}
      ctx.stroke();
    }
  }
  draw();
  function refresh(){
    const now=g.time,page=pageOf();
    const buffs=[["防禦",kit.guard],["護盾",kit.shield>0?kit.ward:0],["祝禱",kit.bless],["疾拳",kit.rush],["潛行",kit.hide]].filter(([,end])=>end>now).map(([s,end])=>s+Math.ceil(end-now));
    fill.style.width=100*kit.mp/kit.max+"%";
    meter.textContent=familyNames[kit.j]+" LV1 · MP "+Math.floor(kit.mp)+"/"+kit.max+" "+buffs.join(" ")+" "+(kit.until>now?kit.message:"");
    kit.skills.forEach((s,i)=>{
      const b=buttons[i],q=kit.casts.find(q=>q.n===s.n),left=kit.left(s.n);
      const key=Object.keys(page.bindings).find(k=>page.bindings[k]===s.id)??(!page.bindings["Digit"+(i+1)]?"Digit"+(i+1):"");
      const text=(key?key.replace(/^Digit|^Key/,"")+" ":"")+s.name+"\n"+(s.n===1&&kit.spin?"按下停轉":q?"詠唱 "+(q.end-now).toFixed(1):left?left.toFixed(1)+" 秒":mana[s.n]+" MP"+(s.n===1?"/秒":""));
      if(b.textContent!==text)b.textContent=text;
      b.style.whiteSpace="pre";b.style.opacity=left||kit.mp<mana[s.n]?".62":"1";
    });
  }
  refresh();const timer=setInterval(refresh,100);
  return ()=>{clearInterval(timer);cancelAnimationFrame(frame);cv.remove()};
}

const mpMax=j=>300+[0,0,8,0,6,0][j];
const mpRate=j=>[2,4].includes(j)?7:6;
const castBase={8:1,10:2,16:.8,17:1,18:1.5};
const passiveInfo=[
 ["強健體魄 HP +5 · 鋼鐵之軀 物防 +3","自我修補 每秒 +10 HP · 武器大師 物攻 +2"],
 ["弓術基礎 遠攻 +2 · 穩定放弦 普攻速度 +1%","追風步 移速 +1% · 遠望 新射擊距離 +0.1 格"],
 ["魔力研習 魔攻 +2 · 魔力容器 MP +8","調息 每秒 +1 MP · 咒文熟讀 詠唱速度 +1%"],
 ["短刃精通 物攻 +2 · 察隙 暴擊 +0.5 百分點","輕身 迴避 +0.5 百分點 · 夜行步 潛行移速 +3%"],
 ["祈禱研習 魔攻 +2 · 慈心 治療量 +1%","靜心 每秒 +1 MP · 信念 MP +6"],
 ["拳法基礎 物攻 +2 · 壯骨 HP +8","快拳 普攻速度 +1.5% · 吐納 每秒 +6 HP"]
];
const actionInfo=[
 "單體物理 110%，距離同普攻","周身每段 70%，移速 80%，再按停轉。引導中不能普攻或施放其他技能","突進 2–7 格，物理 80%","自身減傷提高 10 百分點，維持 3 秒",
 "單體雙箭，每箭 60%","物理 55%，每 2 秒再造成 20%，共 4 次","前方扇形 6 格，物理 90%","射擊 60%，後退 3 格",
 "單體火 150%，9 格","單體冰 75%，8 格","目標位置半徑 2.5 格，火 160%","4 秒內吸收魔攻 60% 的傷害",
 "潛行 4 秒，攻擊或受傷現形","物理 120%，潛行起手 180%","近戰兩段，每段 55%","周身 2 格，物理 95%",
 "單體光 105%，周圍敵人承受一半","自身治療 120% 魔攻","自身治療 65% 魔攻，隊友尚未接入","新技能攻擊與治療基礎值 +3%，持續 20 秒",
 "三段攻擊，每段 38%","4 格內踏近，物理 65%","周身 2 格，物理 85%","普攻速度 +8%，持續 5 秒"
];
function translate(db,name){
  if(!name)return "未命名";
  try{return db?.t?.(name)||String(name)}catch{return String(name)}
}
export function bagRows(ch,db){
  const rows=[],worn=new Set(Object.values(ch.equipped??{}));
  for(const entry of ch.inventory??[]){
    const def=db?.bg?.[entry.itemId],slot=def?.slot;
    const cards=(entry.cards??[]).map(id=>id?(db?.c$?.(id)??id):"空");
    const description=[worn.has(entry.uid)?"穿戴中":"背包",db?.bU?.find(x=>x.gear===slot)?.name??slot,entry.ilvl?"物等 "+entry.ilvl:"",entry.tier?"階級 "+entry.tier:"",db?.bs?.[entry.quality]?.name??entry.quality,entry.unid?"未鑑定":"",cards.length?"卡槽 "+cards.join("／"):""].filter(Boolean).join(" · ");
    rows.push({icon:db?.c_?.(entry.itemId),name:db?.bk?.(entry.itemId,entry.unid?"":db?.bl?.(entry.affixes))??String(entry.itemId),count:1,cat:"裝備",slot,worn:worn.has(entry.uid),description});
  }
  for(const [id,count] of Object.entries(ch.cards??{})){
    if(!Number.isFinite(count)||count<=0)continue;
    rows.push({name:(db?.c$?.(id)??id),count,cat:"卡片",description:"未鑲嵌卡片 · "+id});
  }
  return rows;
}
