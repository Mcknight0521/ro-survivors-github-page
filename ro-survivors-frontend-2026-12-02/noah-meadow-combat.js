import {objectiveMet} from "./noah-prologue.js?v=2.7.47";
import {atlas} from "./noah-atlas.js?v=2.7.47";
export {atlas,regionAt,regionName} from "./noah-atlas.js?v=2.7.47";
import {qualities,qualityNames,wants,stalled,escapeCorner,seekBlessing,safeRoute} from "./noah-field-assist.js";
import {Shrines} from "./noah-shrines.js";
import {paintSkillEffect,paintSkillStatus,paintSkillChannel,paintSkillCast} from "./noah-skill-vfx.js";
import {createParticleFX,bodyPose,paintCharge} from "./noah-particlefx.js";
import {effect as newPixelEffect} from "./noah-pixelfx.js";
// Noah meadow: separate map policy, input and loadout. The host owns all stats,
// damage, cast/cooldown, loot, experience and settlement.
export const VERSION = "noah-meadow-v1";
export const MONSTER = "poring";
// Reuse the native stage definitions. Preserve the original slots and respawn timers.
export const meadowSpecies=Object.freeze([
  "poring","lunatic","poring","lunatic","fabre","poring","lunatic","fabre",
  "roda_frog","poring","fabre","roda_frog","lunatic","mandragora","roda_frog","mandragora"
]);
export const frontier=[
 [175,78,"baby_desert_wolf"],[190,93,"rocker"],[202,69,"baby_desert_wolf"],
 [220,59,"rocker"],[211,110,"baby_desert_wolf"],[197,48,"rocker"],[250,58,"familiar"],[274,47,"familiar"],[289,61,"familiar"]
];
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
const codeOk=code=>typeof code==="string"&&/^(Key[A-Z]|Digit[0-9]|Numpad[0-9]|F[1-9]|F1[0-2])$/.test(code)&&!["KeyX","KeyB","KeyV"].includes(code);
const readBar=(bar,i)=>({id:typeof bar?.id==="string"?bar.id:"bar"+i,vertical:bar?.vertical===true,hidden:bar?.hidden===true,
  autoPosition:bar?.autoPosition===true||!bar||(!Number.isFinite(bar.x)&&!Number.isFinite(bar.y)),
  x:Number.isFinite(bar?.x)?clamp(bar.x,0,1):.5,y:Number.isFinite(bar?.y)?clamp(bar.y,0,1):.8,
  slots:Array.from({length:BAR_SIZE},(_,j)=>typeof bar?.slots?.[j]==="string"?bar.slots[j]:null)});
const movementIds=new Set(["noah_lv1_2","noah_lv1_7","noah_lv1_27"]);
export function autoOptions(raw={}){
  const pct=(n,fallback)=>Number.isInteger(n)&&n>=1&&n<=99?n:fallback;
  return {seekBlessing:raw?.seekBlessing!==false,qualities:qualities(raw?.qualities),moveOff:raw?.moveOff===true,moveRed:raw?.moveRed===true,moveNear:raw?.moveNear===true,movement:movementIds.has(raw?.movement)?raw.movement:null,evade:raw?.evade!==false,hp:raw?.hp===true,mp:raw?.mp===true,
    hpAt:pct(raw?.hpAt,50),mpAt:pct(raw?.mpAt,30)};
}
export function normalizeSkills(saved){
  const raw=saved?.v===2?saved:{}, pages=Array.from({length:FREE_PAGES},(_,i)=>{
    const old=raw.pages?.[i]??blankPage(),levels={};
    for(const [id,rank] of Object.entries(old.levels??{}))levels[id]=id.startsWith("noah_rank_")?(Number.isSafeInteger(rank)&&rank>0?rank:0):level(rank);
    return {automation:autoOptions(old.automation),passiveV2:old.passiveV2===true,paidRanks:old.paidRanks===true,autoSkills:Array.isArray(old.autoSkills)?[...new Set(old.autoSkills.filter(x=>typeof x==="string"))]:[],bindings:Object.fromEntries(Object.entries(old.bindings??{}).filter(([code,id])=>codeOk(code)&&typeof id==="string")),
      bars:Array.isArray(old.bars)?old.bars.map(readBar):[],levels};
  });
  return {v:2,active:raw.active===1?1:0,pages};
}
export function bindSkill(page,code,id,catalog){
  if(!codeOk(code)||Object.values(controls).includes(code)||!catalog.some(s=>s.id===id)||page.bindings[code]&&page.bindings[code]!==id)return null;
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
export function layoutBars(groups,reserved,width,height,protectPad=false){
  const occupied=[...reserved],rect=(x,y,w,h)=>({left:x,top:y,right:x+w,bottom:y+h});
  for(const {el,bar} of groups.filter(g=>!g.bar.autoPosition)){
    positionBar(el,bar,width,height);
    let pos=rect(parseFloat(el.style.left),parseFloat(el.style.top),el.offsetWidth,el.offsetHeight);
    if(protectPad&&reserved.some(r=>pos.left<r.right&&pos.right>r.left&&pos.top<r.bottom&&pos.bottom>r.top)){
      const alt=initialBarPosition(width,height,el.offsetWidth,el.offsetHeight,occupied);
      if(alt.fit){
        // Temporary phone placement only. Never write a rotated layout into a player's save.
        el.style.left=alt.x+"px";el.style.top=alt.y+"px";
        pos=rect(alt.x,alt.y,el.offsetWidth,el.offsetHeight);
      }
    }
    occupied.push(pos);
  }
  for(const {el,bar} of groups.filter(g=>g.bar.autoPosition)){
    const p=initialBarPosition(width,height,el.offsetWidth,el.offsetHeight,occupied);
    el.style.left=p.x+"px";el.style.top=p.y+"px";
    occupied.push(rect(p.x,p.y,el.offsetWidth,el.offsetHeight));
  }
}
export const RESPAWN_SECONDS=10;
// https://rodatabase.com/monster/id/1002 (normal drops, independent rolls)
export const materials=[['jellopy','傑勒比結晶',70],['wing','蒼蠅翅膀',5],['mucus','黏稠液體',4],['apple','蘋果',1.5],['greenApple','青蘋果',0.2]];
function quantities(data){
 return Object.fromEntries(materials.map(([id])=>[id,Number.isSafeInteger(data?.[id])&&data[id]>0?data[id]:0]));
}
function summaryOf(data){
 const q=quantities(data);
 return materials.filter(([id])=>q[id]).map(([id,name])=>name+" × "+q[id]).join("、");
}
export function bankMaterials(character,controller){
 if(controller.banked)return;
 const q=quantities(character.noahMaterials),extra=quantities(controller.materials);
 for(const [id] of materials)q[id]+=extra[id];
 character.noahMaterials=q;controller.banked=true;
}
const BASIC_CELLS=6;
const RANGED_BASICS=new Set(["atk_bow","atk_gun","atk_shuriken","atk_rod","atk_instrument","atk_infused","atk_whip"]);
export class Meadow {
  collectMaterials(random=Math.random){
    const got=[];
    for(const [id,name,p] of materials)if(random()<p/100){this.materials[id]++;got.push(name)}
    if(got.length){this.pickupText=got.join("、")+" +1";this.pickupUntil=this.game.time+3}
  }
  constructor(game,size,snapshot){
    this.game=game;this.shrines=game.noahTraining&&game.script?.noahMode!=="boss"&&!game.noahManual&&!game.noahRoute?new Shrines(this,snapshot?.shrines):null;this.failedWalks=0;this.warnings=new Set();this.materials=quantities(snapshot?.meadowMaterials);this.resuming=!!snapshot;this.size=size;this.auto=false;this.target=null;this.queue=new Set();this.repeatBasic=false;
    const homes=game.script?.noahFrontier?[...HOMES,...frontier]:HOMES;
    this.slots=homes.map(([x,y,id],i)=>({i,species:id??meadowSpecies[i],home:{x:(x+.5)*size,y:(y+.5)*size},enemy:null,done:false,engaged:false})).filter(s=>!game.script?.zone||game.script.zone===(s.i<16?1:s.i<22?2:3));
    this.saved=Array.isArray(snapshot?.meadowSlots)?snapshot.meadowSlots:null;this.controlled=new Set(game.loadout.noahMeadowStarts.map(x=>x.skill));this.config=game.loadout.noahMeadowConfig;this.wrapped=new WeakSet();this.lastCheckpoint="";
  }
  populate(){
    for(const slot of this.slots){
      const old=this.saved?.find(x=>x.i===slot.i);
      if(old?.done){slot.done=true;slot.due=(this.game.time||0)+(Number.isFinite(old.remaining)?clamp(old.remaining,0,RESPAWN_SECONDS):RESPAWN_SECONDS);continue;}
      const {home}=slot;
      const species=old&&(!old.species||old.species===MONSTER)?MONSTER:slot.species;
      const e=this.game.spawnEnemy(species,this.game.mobHp,false,home);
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
      const enemy=g.spawnEnemy(slot.species,g.mobHp,false,slot.home);
      if(!enemy){slot.due=g.time+1;continue}
      Object.assign(slot,{enemy,done:false,due:0,engaged:false,returning:false});
      this.lastCheckpoint="";
    }
  }
  snapshot(){
    this.scheduleDeaths();
    return this.slots.map(({i,enemy,done,due})=>done?{i,done:true,remaining:clamp(due-(this.game.time||0),0,RESPAWN_SECONDS)}:enemy?{i,species:enemy.def.id,hp:enemy.hp,x:enemy.x,y:enemy.y}:{i});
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
    if(skills.length>0&&!this.kit){this.kit=new FieldKit(this,skills);this.kit.restore(Array.isArray(saved)?saved:[]);
      const o=this.config.pages[this.config.active].automation;
      const move=this.movementChoices?.()[0];
      if(move&&o&&!o.moveOff&&!o.movement&&!this.game.noahManual)Object.assign(o,{movement:move.id,moveRed:true,moveNear:true})}
    for(const row of Array.isArray(saved)?saved:[]){const w=this.game.weapons.find(w=>w.id===row.id);if(w&&Number.isFinite(row.timer)&&row.timer>=0){w.timer=row.timer;if(Number.isFinite(row.cdTotal))w.cdTotal=row.cdTotal;}}}
  checkpoint(){
    this.respawn();
    const g=this.game,key=[g.kills,g.runLoot.length,g.runCards.length,g.runEggs.length,g.runJewels.length].join(":");
    if(this.lastCheckpoint===key)return;this.lastCheckpoint=key;this.onCheckpoint?.();
  }
  // Wrap only individual meadow weapon instances. Echo/cast/zone progression
  // stays in the native step, and the damage/cooldown formulas are untouched.
  rangedBasic(){
    return RANGED_BASICS.has(this.game.basicAttack);
  }
  basicRange(){
    const w=this.game.weapons.find(w=>w.id===this.game.basicAttack);
    const reach=w?.reach?.(this.game)??w?.cfg?.range;
    return this.rangedBasic()?Math.min(this.size*BASIC_CELLS,Number.isFinite(reach)?reach:Infinity):reach;
  }
  basicClear(t,reach=this.basicRange()){
    const g=this.game,p=g.player;
    return alive(t)&&distance(p,t)<=reach&&g.inView(t.x,t.y)&&
      !(t.hiddenUntil>g.time)&&(!g.walk||g.walk.lineClear(p.x,p.y,t.x,t.y));
  }
  fireBasic(fn){
    const g=this.game,limit=this.basicRange(),add=g.addProjectile;
    if(!this.basicClear(this.target,limit))return false;
    // A basic shot gets a volley number in the host. Never shorten unrelated spells.
    if(add)g.addProjectile=function(shot){
      const speed=Math.hypot(shot.vx,shot.vy);
      if(shot.hitOpts?.volley!=null&&speed>0&&!shot.returns){
        const reach=limit+Math.hypot(shot.x-g.player.x,shot.y+30-g.player.y);
        shot.maxLife=shot.life=Math.min(shot.life,reach/speed);
      }
      return add.call(g,shot);
    };
    try{return this.withAim(fn)}finally{if(add)g.addProjectile=add}
  }
  tickWeapon(w,dt){
    if(this.shrines?.active("狂暴")&&w.id===this.game.basicAttack)dt*=1+this.shrines.cfg.attack;
    if(this.kit&&w.id===this.game.basicAttack)dt*=1+(this.kit.j===1?(this.game.stats.noahBowSpeed||0):this.kit.j===5?.015*this.kit.ranks[2]:0)+(this.kit.rush>this.game.time?this.kit.value(23)/100:0);
    if(!this.controlled.has(w.id)&&w.id!==this.game.basicAttack){w.update(dt,this.game);return;}
    if(!this.wrapped.has(w)){
      this.wrapped.add(w);const controller=this, original=w.step;
      if(typeof original==="function")w.step=function(delta,g){
        if(this.casting||this.timer>delta)return original.call(this,delta,g);
        // Preserve echoes even if a new manual activation is not requested.
        if(!controller.allow(this)){if(this.echo&&(this.echo.left-=delta)<=0)this.fireEcho(g);this.timer=Math.max(0,this.timer-delta);return;}
        controller.aiming=this;try{return original.call(this,delta,g);}finally{controller.aiming=null;}
      };
      if(w.id===this.game.basicAttack&&this.rangedBasic()&&typeof w.fire==="function"){
        const fire=w.fire;
        w.fire=function(...args){return controller.fireBasic(()=>fire.apply(this,args))};
      }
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
  cancelMelee(){
    if(this.meleePath&&this.game.movePath===this.meleePath)this.game.movePath=null;
    this.meleePath=null;this.meleeOrder=null;
  }
  walkMelee(n,range){
    const g=this.game,t=this.target;
    if(!alive(t)||!g.moveTo)return false;
    this.cancelMelee();
    this.meleeOrder={n,range,target:t,until:g.time+8,retry:0};
    this.kit?.notice("靠近目標中");
    this.followMelee();
    return true;
  }
  followMelee(){
    const g=this.game,o=this.meleeOrder,p=g.player,t=this.target;
    if(!o)return;
    if(g.state!=="playing"||p.dead||!alive(t)||t!==o.target||!g.inView(t.x,t.y)||g.time>=o.until||
      (this.meleePath&&g.movePath!==this.meleePath&&this.meleePath.length)){
      this.cancelMelee();return;
    }
    if(distance(p,t)<=o.range&&!(t.hiddenUntil>g.time)&&(!g.walk||g.walk.lineClear(p.x,p.y,t.x,t.y))){
      this.cancelMelee();
      if(o.n!==null)this.kit.cast(o.n);
      return;
    }
    if(g.time>=o.retry){
      g.moveTo(t.x,t.y);this.meleePath=g.movePath;o.retry=g.time+.2;
      if(!g.movePath?.length){this.cancelMelee();this.kit?.notice("無法靠近目標")}
    }
  }
  select(enemy){this.cancelMelee();this.target=alive(enemy)?enemy:null;this.queue.clear();this.repeatBasic=false;return this.target;}
  cycle(){const list=this.candidates().filter(e=>this.game.inView(e.x,e.y));return this.select(list[(list.indexOf(this.target)+1)%list.length]);}
  stop(){this.aimMove=null;this.manualMove=false;this.kitePath=null;if(this.kit){this.kit.spin=false;this.kit.sync()}this.auto=false;this.select(null);this.game.movePath=null;}
  request(id){this.cancelMelee();const s=this.kit?.skills.find(x=>x.id===id);const cancel=this.aimMove===s?.n;this.aimMove=null;
    if(s&&movementIds.has(id)){
      const {keys,touchMove,player:p}=this.game;
      const down=k=>keys&&(held(keys,k)||keys.has("arrow"+k)||keys.has("Arrow"+k[0].toUpperCase()+k.slice(1)))?1:0;
      let x=down("right")-down("left"),y=down("down")-down("up");
      if(!x&&!y){x=touchMove?.x||0;y=touchMove?.y||0}
      const len=Math.hypot(x,y);
      if(len>0){
        const [dx,dy]=this.moveAxes?.(x/len,y/len)??[x/len,y/len];
        const factor=this.kit.moveRange(s.n)/Math.hypot(dx,dy);
        return this.kit.cast(s.n,false,{x:p.x+dx*factor,y:p.y+dy*factor});
      }
    }
    if(s&&this.auto&&!this.game.noahManual&&movementIds.has(id)){
      if(this.manualMove)return;
      if(s.n!==27&&alive(this.target))return this.kit.cast(s.n);
      if(!this.tryMovement(null,null,s))this.kit.notice("位移未就緒或無安全落點");
      return;
    }
    if(s&&(s.n===27||(!alive(this.target)&&movementIds.has(id)))){
      if(cancel)return this.kit.notice("已取消位移");
      if(this.game.canUseRunWeapon?.(s)===false||!this.kit.rank(s.n)||this.kit.left(s.n)||this.kit.mp<this.kit.cost(s.n)||this.kit.spin||this.kit.needsBow()||this.game.loadout.missingWeapon)return this.kit.cast(s.n);
      if(!this.manualMove)this.game.movePath=null;
      this.aimMove=s.n;return this.kit.notice("點選地面位移，再按技能取消");
    }
    if(s)return this.kit.cast(s.n);if(this.kit?.spin)return this.kit.notice("先按旋風斬停轉");if(id===this.game.basicAttack){if(!alive(this.target))this.cycle();this.repeatBasic=!!this.target;
    if(!this.auto&&this.target&&!this.rangedBasic()&&this.kit){
      const r=this.kit.reach();
      if(!this.basicClear(this.target,r))this.walkMelee(null,r*.95);
    }
    if(this.target&&this.rangedBasic()&&!this.basicClear(this.target))this.kit?.notice(distance(this.target,this.game.player)>this.basicRange()?"普攻射程 6 格，請靠近":"目標不在視線內");return;}if(this.controlled.has(id)){if(!alive(this.target))this.cycle();this.queue.add(id);}}
  trackWarning(inside,active){
    if(!this.game.noahManual)this.warnings.add({inside,active});
  }
  wantsDrop(item){
    return wants(item,this.config.pages[this.config.active].automation?.qualities);
  }
  manualWalk(){
    this.anchor=this.detour=this.seekPath=this.seekTarget=null;
    this.cancelMelee();this.approach=this.escape=this.kitePath=null;
    this.manualMove=true;this.game.movePath=null;
  }
  avoidMobs(){
    const g=this.game,p=g.player,u=this.size;
    const options=this.config.pages[this.config.active].automation;
    if(!this.auto||g.noahManual||options?.evade===false||p.dead||g.state!=="playing"){
      if(this.kitePath&&g.movePath===this.kitePath)g.movePath=null;
      this.kitePath=null;return false;
    }
    if(g.time<this.nextScan)return g.time<this.holdPositionUntil||!!(this.kitePath&&g.movePath===this.kitePath&&g.movePath.length);
    this.nextScan=g.time+.15;
    const ranged=this.rangedBasic()||this.kit?.j===2,near=[];
    let min=Infinity;
    for(const m of g.enemies){
      if(!alive(m)||m.def?.boss||m.trap||m.hiddenUntil>g.time||m.def?.damage===0||(!ranged&&m===this.target))continue;
      const d=distance(p,m)-(m.def?.radius||0);
      if(d>6*u||!g.inView(m.x,m.y))continue;
      near.push(m);min=Math.min(min,d);
    }
    if(this.detour&&g.movePath===this.detour&&g.movePath.length){
      if(!stalled(this)&&safeRoute(this,g.movePath,near))return true;
      g.movePath=this.detour=this.kitePath=null;
    }
    if(min>u*(ranged?2:1)){
      if(this.kitePath&&g.movePath===this.kitePath&&stalled(this))return false;
      return !!(this.kitePath&&g.movePath===this.kitePath&&g.movePath.length);
    }
    if(stalled(this)&&escapeCorner(this,near))return true;
    const valid=(x,y)=>!g.bounds||(x>=g.bounds.x0&&x<=g.bounds.x1&&y>=g.bounds.y0&&y<=g.bounds.y1);
    let best=null,score=min+.1*u;
    for(const r of [2*u,u])for(let i=0;i<16;i++){
      const a=i*Math.PI/8,x=p.x+r*Math.cos(a),y=p.y+r*Math.sin(a);
      if(!valid(x,y)||g.walk&&!g.walk.lineClear(p.x,p.y,x,y))continue;
      if(!ranged&&alive(this.target)&&Math.hypot(x-this.target.x,y-this.target.y)>(this.basicRange()||u)+(this.target.def?.radius||0))continue;
      let safe=true;
      for(const w of this.warnings)for(let k=1;k<=4;k++)if(w.inside(p.x+(x-p.x)*k/4,p.y+(y-p.y)*k/4))safe=false;
      if(!safe)continue;
      let gap=Infinity;
      for(const m of near){
        const radius=m.def?.radius||0;
        const t=clamp(((m.x-p.x)*(x-p.x)+(m.y-p.y)*(y-p.y))/(r*r),0,1);
        if(Math.hypot(p.x+t*(x-p.x)-m.x,p.y+t*(y-p.y)-m.y)<Math.min(distance(p,m),radius+.35*u)-.01){gap=-Infinity;break}
        gap=Math.min(gap,Math.hypot(x-m.x,y-m.y)-radius);
      }
      if(gap>score){score=gap;best={x,y}}
    }
    if(!best){
      if(this.approach&&g.movePath===this.approach)g.movePath=null;
      if(escapeCorner(this,near))return true;
      this.holdPositionUntil=this.nextScan;
      return true;
    }
    if(this.tryMovement("moveNear",best))return true;
    this.pursue(best.x,best.y);this.kitePath=g.movePath;this.approach=null;
    if(!g.movePath?.length){
      if(++this.failedWalks>=2&&escapeCorner(this,near))this.failedWalks=0;
      this.holdPositionUntil=this.nextScan;
    }else this.failedWalks=0;
    return true;
  }
  // Check the immediate walking segment, including paths just issued this frame.
  guardAutoPath(){
    const g=this.game,p=g.player,next=g.movePath?.[0];
    if(!next||!this.warnings.size)return false;
    const steps=Math.max(1,Math.ceil(distance(p,next)/Math.max(1,this.size/4)));
    for(let i=1;i<=steps;i++){
      const x=p.x+(next.x-p.x)*i/steps,y=p.y+(next.y-p.y)*i/steps;
      for(const w of this.warnings)if(w.inside(x,y)){
        g.movePath=this.approach=this.kitePath=this.escape=null;
        return true;
      }
    }
    return false;
  }
  pursue(x,y){
    this.game.moveTo(x,y);
    this.guardAutoPath();
  }
  avoidRed(){
    const g=this.game,p=g.player;
    if(!this.auto||g.noahManual||p.dead||g.state!=="playing"||!this.warnings.size)return false;
    const danger=(x,y)=>{for(const w of this.warnings)if(w.inside(x,y))return true;return false};
    if(!danger(p.x,p.y))return this.guardAutoPath();
    const safeEnd=(x,y)=>!(danger(x,y)||danger(x+10,y)||danger(x-10,y)||danger(x,y+10)||danger(x,y-10));
    const cached=this.escape===g.movePath&&g.movePath?.length;
    if(cached&&g.time<this.nextDodge){
      const last=g.movePath.at(-1);
      if(safeEnd(last.x,last.y))return true;
    }
    // An obsolete escape or pursuit must never survive a failed path search.
    g.movePath=this.escape=this.approach=this.kitePath=null;
    if(!cached&&g.time<this.retryDodge)return true;
    this.retryDodge=g.time+.08;
    if(this.tryMovement("moveRed"))return true;
    const bounds=g.bounds;
    for(let r=24;r<=640;r+=16)for(let i=0;i<24;i++){
      const a=i*Math.PI/12,x=p.x+r*Math.cos(a),y=p.y+r*Math.sin(a);
      if(bounds&&(x<bounds.x0||x>bounds.x1||y<bounds.y0||y>bounds.y1))continue;
      if(!safeEnd(x,y))continue;
      if(g.walk&&!g.walk.lineClear(p.x,p.y,x,y))continue;
      g.moveTo(x,y);
      if(g.movePath?.length){this.approach=null;this.escape=g.movePath;this.nextDodge=g.time+.18;return true}
    }
    return true;
  }
  prepare(){
    if(this.game.noahManual)this.auto=false;
    if(this.game.state!=="playing"||this.game.player.dead){this.shrines?.tick(false);this.aimMove=null;return;}
    for(const w of this.warnings)if(!w.active())this.warnings.delete(w);
    const {touchMove,keys}=this.game;
    const steering=!!(touchMove?.x||touchMove?.y||keys&&["left","right","up","down"].some(k=>held(keys,k)));
    if(steering&&this.auto&&!this.manualMove)this.manualWalk();
    if(this.aimMove!=null){this.shrines?.tick(false);this.kit?.tick();return}
    this.followMelee();
    if(!alive(this.target)){this.target=null;this.repeatBasic=false;}
    if(this.auto&&!this.target)this.target=this.candidates().filter(e=>this.game.inView(e.x,e.y))[0]??null;
    if(this.kit)for(const boss of this.game.bosses??[])if(!boss.dead&&boss.hp!==boss.noahLastHp&&boss.def?.boss==="mvp")this.kit.chargeMvp(boss);
    if(this.manualMove&&!steering&&!this.game.movePath?.length)this.manualMove=false;
    this.dodging=!this.manualMove&&this.avoidRed();
    const kiting=!this.manualMove&&!this.dodging&&this.avoidMobs();
    const opts=this.config.pages[this.config.active].automation;
    this.shrines?.tick(this.manualMove||!this.auto||opts.seekBlessing!==false);
    const seeking=seekBlessing(this,!kiting&&!this.dodging&&opts.seekBlessing!==false);
    this.kit?.tick();
    if(this.manualMove||this.dodging||kiting||seeking)return;
    if(this.rangedBasic()){
      const g=this.game;
      if(this.approach&&g.movePath!==this.approach)this.approach=null;
      if(!this.auto||!this.target||this.basicClear(this.target)){
        if(this.approach){g.movePath=null;this.approach=null}
      }else if(!g.movePath&&(g.time||0)>=(this.retryWalk??0)){
        this.pursue(this.target.x,this.target.y);this.approach=g.movePath;this.retryWalk=g.time+.2;
      }
      return;
    }
    if(this.auto&&this.target&&!this.game.movePath){
      const basic=this.game.weapons.find(w=>w.id===this.game.basicAttack);
      const reach=basic?.reach?.(this.game)??basic?.cfg?.range;
      if(Number.isFinite(reach)&&distance(this.target,this.game.player)>=reach)this.pursue(this.target.x,this.target.y);
    }
  }
  // Invoked ONLY when native cooldown is ready and no existing cast is running.
  // Triggered weapons outside configured slots and existing echoes retain the native flow.
  shortcuts(){
    const p=this.config.pages[this.config.active],bound=Object.values(p.bindings);
    const ids=p.bars.length||bound.length?[...p.bars.flatMap(b=>b.slots),...bound]:(this.kit?.skills??[]).map(s=>s.id);
    return [...new Set(ids.filter(id=>id&&id!==this.game.basicAttack&&(this.controlled.has(id)||this.kit?.skills.some(s=>s.id===id))))];
  }
  movementChoices(){
    const bound=this.shortcuts();
    return (this.kit?.skills??[]).filter(s=>movementIds.has(s.id)&&bound.includes(s.id)&&this.kit.rank(s.n)>0);
  }

  tryMovement(key,away,pressed){
    const options=this.config.pages[this.config.active].automation;
    if(!pressed&&!options?.[key])return false;
    const skill=pressed??this.readyMovement();
    if(!skill)return false;
    const g=this.game,p=g.player,u=this.size,n=skill.n,r=this.kit.moveRange(n);
    const angle=away?Math.atan2(away.y-p.y,away.x-p.x):0;
    const threats=g.enemies.filter(m=>alive(m)&&!m.trap&&!(m.hiddenUntil>g.time)&&
      distance(p,m)<=r+u+(m.def?.radius||0));
    for(let radius=r;radius>=u;radius-=u){
      for(let i=0;i<(away?1:24);i++){
        const a=angle+i*Math.PI/12;
        const dest={x:p.x+radius*Math.cos(a),y:p.y+radius*Math.sin(a)};
        if(!this.kit.clearMove(n,dest))continue;
        if(threats.some(m=>distance(m,dest)<(m.def?.radius||0)+u*.35))continue;
        if(away&&threats.some(m=>distance(m,p)-(m.def?.radius||0)<=2*u&&distance(m,dest)<=distance(m,p)))continue;
        let safe=true;
        for(const w of this.warnings){
          for(const [dx,dy] of [[0,0],[10,0],[-10,0],[0,10],[0,-10]])
            if(w.inside(dest.x+dx,dest.y+dy))safe=false;
          if(!w.inside(p.x,p.y))for(let j=1;j<radius*4/u;j++)
            if(w.inside(p.x+j*u/4*Math.cos(a),p.y+j*u/4*Math.sin(a)))safe=false;
        }
        if(safe)return this.kit.cast(n,!pressed,dest);
      }
      if(n!==27)break;
    }
    return false;
  }
  readyMovement(){
    const g=this.game,k=this.kit;
    if(!this.auto||this.manualMove||this.aimMove!=null||g.noahManual||g.state!=="playing"||g.player.dead||
       g.hp<=0||g.timeStopUntil>g.time||!k||k.spin||k.needsBow()||g.loadout.missingWeapon)return null;
    const id=this.config.pages[this.config.active].automation?.movement;
    const skill=this.movementChoices().find(s=>s.id===id);
    if(!skill||g.canUseRunWeapon?.(skill)===false||k.left(skill.n)>0||k.casts.some(q=>q.n===skill.n)||k.mp<k.cost(skill.n))return null;
    return skill;
  }
  enabled(id){
    return !!this.config.pages[this.config.active].autoSkills?.includes(id)&&this.shortcuts().includes(id);
  }
  allow(weapon){
    if(weapon.id!==this.game.basicAttack&&!this.controlled.has(weapon.id))return true;
    if(this.kit?.spin||this.manualMove||this.aimMove!=null)return false;
    const basic=weapon.id===this.game.basicAttack;
    if(basic&&this.rangedBasic()&&!this.basicClear(this.target))return false;
    if(this.kit&&this.kit.hide>this.game.time&&this.auto)return false;
    if(!((this.auto&&alive(this.target)&&(basic||this.enabled(weapon.id)))||(basic?this.repeatBasic:this.queue.has(weapon.id))))return false;
    if(!basic)this.queue.delete(weapon.id);
    this.kit?.reveal();
    return true;
  }
  // Restrict only the initiating native aim query, never damage or AoE resolution.
  aim(list,count){
    if(this.aiming?.id===this.game.basicAttack&&this.rangedBasic()){const limit=this.basicRange();list=list.filter(m=>this.basicClear(m,limit))}
    if(!alive(this.target)||!list.includes(this.target))return [];
    return [this.target,...list.filter(x=>x!==this.target)].slice(0,count);
  }
}
// The host UI defines --ui globally; there is no per-bar scale.
const u=n=>"calc("+n+"px * var(--ui, 1))";
function box(parent,id,css){const el=document.createElement("section");el.id=id;el.className="noah-float";el.style.cssText="position:fixed;z-index:30;padding:4px;font-size:"+u(13)+";"+css;for(const evt of ["pointerdown","pointerup","click","wheel"])el.addEventListener(evt,e=>e.stopPropagation());parent.append(el);return el;}
function combatButton(parent,label,act){
  const b=button(parent,label,act);
  b.style.touchAction="none";
  b.addEventListener("touchstart",e=>{
    if(b.disabled)return;
    e.stopPropagation();
    e.preventDefault();
    act();
  },{passive:false});
  return b;
}
function button(parent,label,act){const e=document.createElement("button");e.type="button";e.textContent=label;e.className="ro-btn small";e.onclick=act;parent.append(e);return e;}
function line(parent,text){const el=document.createElement("div");el.textContent=text;parent.append(el);return el;}
function uiStyle(){
 const style=document.createElement("style");
 style.textContent=`
 body:has(#charpanel:not(.hidden)) .noah-route-hint{display:none!important}
 #charpanel.noah-open .panel-body>.tab:not(#noah-meadow-town-skills){display:none!important}
 #charpanel .cp-tabrow:has(.noah-switch){display:flex;justify-content:center;flex-wrap:wrap;gap:4px}
 #charpanel .cp-tabrow:has(.noah-switch) .tabs{flex-wrap:wrap}
 #charpanel .cp-tabrow:has(.noah-switch) button{padding:5px 10px}
 #noah-meadow-town-skills{color:var(--ro-text,#293d68);min-height:0;flex:1 1 auto;overflow:auto;padding:4px;display:block}
 #noah-meadow-town-skills[hidden]{display:none!important}
 .noah-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(325px,100%),1fr));gap:7px;margin:7px 0}
 .noah-card{display:grid;grid-template-columns:auto 1fr;align-items:start;gap:9px;padding:9px;border:1px solid var(--ro-border);border-radius:10px;background:linear-gradient(#fff,#eff4ff);font-size:var(--fs-sm,13px);line-height:1.5}
 .noah-card b{color:#243d79}.noah-card .noah-glyph{width:42px;height:42px;border-radius:9px;box-shadow:0 1px 3px #1c336750}
 .noah-sub{color:#49669f;font-size:var(--fs-xs,12px)}
 .noah-next{color:#18704e;font-weight:bold}
 .noah-nav{display:flex;align-items:center;flex-wrap:wrap;gap:3px;padding:5px;background:var(--ro-panel-2);border-radius:8px}
 .noah-nav strong{margin:0 6px;color:#274681}
 #noah-meadow-town-skills select{margin:2px;max-width:30%;font:inherit;color:#23396b;border:1px solid var(--ro-border);border-radius:6px}
 #hud:has(#noah-mp) #buffs{margin-top:15px}
 #noah-mp{height:13px;margin-top:3px}
 #noah-mp>div{background:linear-gradient(90deg,#523db5,#8465ef,#a3a5ff)}
 #skillbar:has(#noah-meadow-combat){pointer-events:auto;max-width:96vw;padding:4px 6px;bottom:max(8px,env(safe-area-inset-bottom));z-index:5}
 body:has(#noah-meadow-combat) .noah-route-hint{top:26%!important;bottom:auto!important;font-size:12px!important;max-width:76vw!important;animation:noahHintOut 1s 5s forwards}
 body:has(#noah-meadow-combat) .noah-route-hint.noah-tracking{animation:none;line-height:1.4;padding:4px 8px;top:max(20%,95px)!important}
 @media(max-height:540px){body:has(#noah-meadow-combat) .noah-route-hint.noah-tracking{top:auto!important;bottom:6px!important;max-width:38vw!important}}
 @keyframes noahHintOut{to{opacity:0}}
 #skillbar:has(#noah-meadow-combat){width:max-content!important;box-sizing:border-box}
 #noah-meadow-combat .noah-slots{flex-wrap:nowrap;width:100%}
 #noah-meadow-combat{display:grid;justify-items:center;gap:3px;color:#263e71;font-weight:800;max-width:96vw}
 .noah-actions,.noah-slots{display:flex;align-items:center;gap:3px;justify-content:center;max-width:100%;flex-wrap:wrap}
 #noah-meadow-combat .ro-btn{margin:0;padding:4px 7px;font-size:var(--fs-xs,12px)}
 #noah-meadow-combat .skill-slot{cursor:pointer;width:clamp(53px,15vw,66px);height:54px;display:grid;place-items:center;gap:0;padding:2px;font:inherit;color:#253c6c;font-size:12px}
 #noah-meadow-combat .skill-slot img{width:32px;height:32px}
 #noah-meadow-combat .skill-slot .lvl{right:0;bottom:auto;top:0;font-size:10px}
 .noah-key{position:absolute;left:1px;top:1px;font-size:10px;font-weight:bold;background:#fff9;color:#29427f}
 .noah-note{font-size:var(--fs-xs,12px);color:#354e85;text-align:center}
 .noah-loot{position:absolute;bottom:calc(100% + 6px);left:50%;transform:translateX(-50%);width:min(330px,88vw);white-space:pre-line;padding:10px;max-height:32vh;overflow:auto;font-size:var(--fs-sm,13px)}
 .noah-float{background:var(--hud-panel);border:1px solid var(--ro-border);box-shadow:var(--hud-shadow);border-radius:10px;color:#2a3a6a}
 @media(max-height:540px){#noah-meadow-combat{display:flex;flex-wrap:wrap;justify-content:center}.noah-note{flex-basis:100%}#noah-meadow-combat .skill-slot{height:45px;width:48px;font-size:10px}#noah-meadow-combat .skill-slot img{width:24px;height:24px}.noah-actions{max-width:240px}}
 /* Touch combat is independent of the native one-row phone dock. */
 #hud #skillbar.noah-touch{
   position:fixed;inset:auto max(8px,env(safe-area-inset-right)) max(8px,env(safe-area-inset-bottom)) auto;
   transform:none;zoom:1;z-index:8;width:auto!important;max-width:none;height:auto!important;
   border:0;box-shadow:none;background:none;padding:0;touch-action:auto;pointer-events:none;
 }
 #hud #skillbar.noah-touch #noah-meadow-combat{
   display:grid;grid-template-columns:repeat(4,var(--pad));grid-template-rows:auto auto var(--pad);
   gap:4px;justify-items:stretch;align-items:end;pointer-events:none;max-width:none;
 }
 #hud .noah-touch #noah-meadow-combat :is(button,select,input,.noah-loot,.noah-tools){pointer-events:auto}
 #hud .noah-touch #noah-meadow-combat .noah-pots{display:contents}
 #hud .noah-touch #noah-meadow-combat .noah-slots{
   display:grid;grid-template-columns:repeat(4,var(--pad));gap:4px;grid-area:2/1/3/5;
   max-width:none!important;overflow:visible!important;touch-action:none;justify-content:end!important;
 }
 #hud #skillbar.noah-touch #noah-meadow-combat :is(.skill-slot,.pad-key,[data-flask]){
   box-sizing:border-box;position:relative;width:var(--pad)!important;height:var(--pad)!important;
   min-width:0!important;min-height:0!important;padding:0!important;margin:0;border-radius:13px;
   display:grid!important;place-items:center;align-content:center;gap:0!important;
   border:1px solid #a8c8f7;background:linear-gradient(#fcfeff,#ccdef5);
   color:#1b3862;font-size:12px;line-height:1.1;box-shadow:0 2px 4px #09172a88;
   user-select:none;-webkit-touch-callout:none;touch-action:none;
 }
 #hud #skillbar.noah-touch #noah-meadow-combat .skill-slot:disabled{display:none!important}
 #hud #skillbar.noah-touch .skill-slot img{width:calc(var(--pad) - 19px);height:calc(var(--pad) - 19px)}
 #hud #skillbar.noah-touch .skill-slot span:not(.cd):not(.cdt):not(.lvl){font-size:10px;white-space:nowrap;letter-spacing:-.35px}
 #hud #skillbar.noah-touch .noah-slots:not(:has(.skill-slot:enabled)){display:none}
 #hud .noah-touch .noah-key,#hud .noah-touch .skill-slot .lvl,#hud .noah-touch [data-flask] small{display:none}
 #hud .noah-touch [data-flask]>span:first-child{transform:scale(.79);margin:-3px}
 #hud .noah-touch [data-flask] b{font-size:10px;white-space:nowrap}
 #hud #skillbar.noah-touch #noah-meadow-combat{display:block;width:var(--arc-width);height:var(--arc-height)}
 #hud #skillbar.noah-touch #noah-meadow-combat .noah-slots{display:contents}
 #hud #skillbar.noah-touch #noah-meadow-combat :is(.skill-slot,.pad-key,[data-flask]){
   position:absolute;grid-area:auto;left:auto;right:var(--rx);bottom:var(--by);
   width:var(--diameter)!important;height:var(--diameter)!important;border-radius:50%;overflow:hidden;
   border:2px solid #d7b970;color:#fff6d6;background:radial-gradient(circle at 40% 25%,#365774,#10213c 78%);
   box-shadow:0 2px 4px #0009,inset 0 0 0 2px #10243c;clip-path:circle(50%);text-shadow:0 1px 2px #000;
 }
 #hud #skillbar.noah-touch #noah-meadow-combat .pad-attack{font-size:17px;letter-spacing:1px;background:radial-gradient(circle at 40% 30%,#287e91,#102944 78%);border:3px solid #ffdc8a;box-shadow:inset 0 0 0 3px #10243c,inset 0 0 14px #7be7ec}
 #hud #skillbar.noah-touch #noah-meadow-combat .skill-slot img{width:74%;height:auto;grid-area:1/1}
 #hud #skillbar.noah-touch #noah-meadow-combat .skill-slot{grid-template-columns:100%;grid-template-rows:100%}
 #hud #skillbar.noah-touch .skill-slot>span:first-of-type{display:none}
 #hud #skillbar.noah-touch .skill-slot:not(.ready) img{filter:grayscale(.95)}
 #hud #skillbar.noah-touch [data-flask]{color:white!important}
 #hud #skillbar.noah-touch [data-flask]>span:nth-child(2){display:none!important}
 #hud #skillbar.noah-touch #noah-meadow-combat [data-flask]{display:grid!important;place-items:center;gap:0!important}
 #hud #skillbar.noah-touch [data-flask]>span:first-child{margin:0;transform:translate(-1px,-1px) scale(.93)}
 #hud #skillbar.noah-touch [data-flask]::after{content:attr(data-count);position:absolute;right:5px;bottom:4px;background:#132036;border-radius:10px;padding:1px 4px;font:bold 12px/14px sans-serif}
  #hud #skillbar.noah-touch #noah-meadow-combat .pad-key:is(.primary,[aria-expanded=true]){background:#20559c;color:white}
 #hud .noah-touch .noah-note{pointer-events:none;font-size:11px;line-height:1.3}
 #hud .noah-touch .pad-meter{grid-area:1/1/2/3;align-self:center;color:white;text-shadow:0 1px 3px #001129;background:#102647aa;border-radius:6px;max-height:42px;overflow:hidden}
 body:has(.noah-loot:not([hidden]),.noah-tools:not([hidden]),#skillbar.show-native) .noah-field-layer{visibility:hidden!important}
 #hud .noah-touch .noah-tools,#hud .noah-touch .noah-loot{
   position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);bottom:auto;
   width:min(320px,86vw);max-width:none;max-height:74dvh;overflow:auto;overscroll-behavior:contain;
   padding:10px;box-sizing:border-box;touch-action:pan-y;background:#f3f8ff;color:#143360;border-radius:14px;
   border:1px solid #90b1db;box-shadow:0 5px 16px #091c4577;z-index:2;
 }
 #hud .noah-touch .noah-tools{display:flex;flex-wrap:wrap;gap:6px;justify-content:center}
 #hud .noah-touch .noah-tools .noah-note{flex-basis:100%}
 #hud .noah-touch .noah-tools button,#hud .noah-touch .noah-loot button{min-height:44px}
 #hud .noah-touch :is(.noah-tools,.noah-loot)[hidden],#hud .noah-touch .noah-tools button[hidden]{display:none!important}
 #hud .noah-touch .noah-loot{z-index:3}
 body:has(#skillbar.noah-touch :is(.noah-tools,.noah-loot):not([hidden]),#skillbar.noah-touch.show-native) .noah-touch-bars{visibility:hidden}
 #hud:has(#skillbar.noah-touch:not(.show-native))>:is(#runitems,#battle-controls){display:none!important}
 #hud:has(#skillbar.noah-touch.show-native)>:is(#runitems,#battle-controls){z-index:9}
 #hud:has(#skillbar.noah-touch.show-native) #noah-meadow-combat>:not(.pad-more){visibility:hidden}
 #hud:has(#skillbar.noah-touch.show-native) #battle-controls{right:auto;left:var(--ph-left,10px);bottom:calc(max(8px,env(safe-area-inset-bottom)) + 122px);max-height:calc(100dvh - 175px);overflow-y:auto}
 #hud:has(#skillbar.noah-touch.show-native) #runitems{bottom:calc(max(8px,env(safe-area-inset-bottom)) + var(--pad,54px) + 6px)}
 #hud #skillbar.noah-touch .pad-key:active,#hud #skillbar.noah-touch .skill-slot:active{filter:brightness(1.2)}
 #hud #skillbar.noah-touch .pad-meter{position:fixed;bottom:auto;top:calc(var(--ph-top,12px) + 108px);left:50%;transform:translateX(-50%);width:max-content;max-width:52vw;pointer-events:none}
 .phone-ui #hud:has(.noah-touch) #minimap:not(.phone-expanded){left:var(--ph-left);right:auto}
 .phone-ui #hud:has(.noah-touch) :is(#basic-info,#timer-box,#buffs){left:auto;right:var(--ph-right);transform:none}
 .phone-ui body:has(#skillbar.noah-touch) #touch-ui .tc-pause{left:calc(var(--ph-left) + var(--ph-map) + 6px);right:auto}
 .phone-ui #hud:has(.noah-touch) #timer-box{top:calc(var(--ph-top) + 82px)}
 .phone-ui #hud:has(.noah-touch) #buffs{top:calc(var(--ph-top) + 107px)}
 @media(max-height:400px){
   .phone-ui #hud:has(.noah-touch) :is(#basic-info,#timer-box,#buffs){right:calc(var(--ph-right) + 104px);max-width:calc(100vw - 350px)}
   #hud #skillbar.noah-touch .pad-meter{top:50%;max-width:34vw}
 }
 `;
 document.head.append(style);return style;
}
export function mountSkillPanel(read,save){
  const panel=document.getElementById("charpanel"),tabs=panel.querySelector(".cp-tabrow .tabs");
  const style=uiStyle(),root=document.createElement("div"),body=root;
  root.id="noah-meadow-town-skills";root.className="tab";root.hidden=true;
  panel.querySelector(".panel-body").append(root);

  const trigger=document.createElement("button");trigger.type="button";trigger.className="tab-btn noah-switch";trigger.dataset.tab="noah";trigger.textContent="技能";
  tabs.append(trigger);
  let tab=1,capture=null,saving=false,oldTab;
  function close(){
    if(!body.hidden&&oldTab&&!tabs.querySelector(".active:not(.noah-switch)"))oldTab.classList.add("active");
    body.hidden=true;trigger.classList.remove("active");panel.classList.remove("noah-open");capture=null;
  }
  function click(e){
    if(e.target.closest(".noah-switch")){
      e.preventDefault();e.stopImmediatePropagation();
      oldTab=tabs.querySelector(".active:not(.noah-switch)")||oldTab;
      oldTab?.classList.remove("active");trigger.classList.add("active");panel.classList.add("noah-open");
      tab=1;body.hidden=false;render();
    }else if(e.target.closest(".tab-btn"))close();
  }
  tabs.addEventListener("click",click,true);
  const observer=new MutationObserver(()=>{if(panel.classList.contains("hidden")&&!body.hidden)close()});
  observer.observe(panel,{attributes:true,attributeFilter:["class"]});
  function render(){
    const model=read();const scroll=body.scrollTop;body.replaceChildren();if(!model)return;
    const {catalog,config,locked,character}=model,page=config.pages[config.active];
    const field=catalog.filter(s=>s.fieldAction),j=field.length?field[0].n>>2:-1;
    const budget=jobPoints(character),ranks=ranksFor(page,j,budget),free=budget-spentRanks(ranks,j);
    const update=async next=>{
      if(saving||locked)return;
      saving=true;body.inert=true;
      try{
        if(!await save(next)){line(body,"存檔未確認，請稍後重試。");return}
        window.dispatchEvent(new Event("ro-save-replaced"));render()
      }finally{saving=false;body.inert=false}
    };
    const modify=next=>update({...config,pages:config.pages.map((p,i)=>i===config.active?next:p)});
    const nav=line(body,"");nav.className="noah-nav";
    for(const [n,label] of [[1,"一轉"],[2,"二轉"],[3,"三轉"],[4,"快捷欄"],[0,"配置"]]){
      const b=button(nav,label,()=>{capture=null;tab=n;body.scrollTop=0;render()});b.classList.toggle("active",tab===n);
    }
    const info=document.createElement("strong");info.textContent="配置 "+(config.active+1)+"　可用 SP "+free+" / "+budget;nav.append(info);
    if(j===2&&!locked&&free===budget)line(body,"法師首級有 3 SP。先點選一招，再進入戰鬥。");
    if(locked)line(body,"請先完成遠征，才能調整技能。");
    if(tab===0){
      line(body,"技能配置 · 每頁各自分配同一份 SP");
      for(let i=0;i<2;i++)button(body,"配置 "+(i+1)+(config.active===i?" ✓":""),()=>update({...config,active:i})).disabled=locked;
      return;
    }
    function binding(parent,s){
      const old=Object.keys(page.bindings).find(k=>page.bindings[k]===s.id);
      const bind=button(parent,old??"綁定",()=>{capture={id:s.id,page,modify};bind.textContent="請按鍵"});bind.disabled=locked||!ranks[4+skillSlot(s.n)];
      if(old)button(parent,"解除",()=>modify(unbindSkill(page,s.id))).disabled=locked;
    }
    if(tab!==4){
      if(tab===1&&j>=0){
        const header=line(body,"");header.style.cssText="display:flex;align-items:center;flex-wrap:wrap;justify-content:space-between;margin-top:6px";
        const mp=manaStats(j,ranks,model.effectiveInt);
        line(header,familyNames[j]+" · MP "+mp.maxMp+" · 每秒 +"+Number(mp.mpPerSec.toFixed(2))+"　每升 1 JOB 獲得 3 SP");
        const refund=button(header,"免費重配",()=>{
          const levels={...page.levels};for(let i=0;i<rankCount(j);i++)delete levels[rankKey(rankId(j,i))];modify({...page,levels});
        });refund.disabled=locked||free===budget;
        const grid=line(body,"");grid.className="noah-grid";
        for(const i of [...field.map((_,i)=>4+i),0,1,2,3,...(j<3?[rankCount(j)-1]:[])]){
          const s=field[i-4],k=rankId(j,i),l=ranks[i],max=maxRanks[k],name=s?.name??skillNames[k];
          const card=line(grid,"");card.className="noah-card";card.append(icon(j,i));
          const content=line(card,""),title=document.createElement("b");content.append(title);
          title.textContent=name+"　Lv "+l+" / "+max+(s?"":"　被動");
          line(content,(l?"":"未習得 · 首級　")+description(j,i,l||1)+(j===1&&s?" · 需裝備弓":""));
          const cost=lv=>costAt(s.n,lv)+" MP"+(s.n===1?"／秒":"");
          if(s)line(content,cost(l||1)+" · "+(s.n===1?"引導":castBase[s.n]?castBase[s.n]+" 秒詠唱":"瞬發")+" · 冷卻 "+cooldown[s.n]+" 秒").className="noah-sub";
          if(l&&l<max)line(content,"下級　"+description(j,i,l+1)+(s&&cost(l)!==cost(l+1)?" · "+cost(l+1):"")).className="noah-next";
          const controls=line(content,"");
          for(const delta of [-1,1]){
            const next=allocate(page,j,budget,i,delta),b=button(controls,delta===1?"＋ 1 SP":"−",()=>{if(next)modify(next)});
            b.disabled=locked||!next;b.setAttribute("aria-label",name+(delta===1?"升級":"退點"));if(delta===1)b.classList.add("primary");
          }
          if(s&&(l||Object.values(page.bindings).includes(s.id)))binding(controls,s);
        }
      }
      if(tab!==1||j<0)line(body,"此階段尚未開放。");
      body.scrollTop=scroll;return;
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
  const key=e=>{if(!capture||body.hidden||panel.classList.contains("hidden"))return;e.preventDefault();e.stopImmediatePropagation();const c=capture;capture=null;const m=read();if(!m||m.locked)return;
    // Temporary safe collision policy: reject reserved or already assigned keys;
    // never override native movement/pause. No numeric skill count limit.
    const next=bindSkill(c.page,e.code,c.id,m.catalog);if(next)c.modify(next);else{render();line(body,"此按鍵暫不可用或已綁定，請選其他鍵。");}};
  window.addEventListener("keydown",key,true);
  return ()=>{window.removeEventListener("keydown",key,true);observer.disconnect();tabs.removeEventListener("click",click,true);close();root.remove();trigger.remove();style.remove();};
}
// Default touch controls only. Custom six-slot bars keep their own layout and saved coordinates.
export function touchPadSize(width,height,ui=1){
  const side=width>=480&&width>height;
  const room=Math.floor((width-128-(side?16:12))/(side?5:4));
  return Math.max(44,Math.min(room,height<=375?46:54,Math.round(50*ui)));
}
export function arcLayout(w,h,ui=1){
  const wide=w>h;
  const d=Math.min(touchPadSize(w,h,ui),h<365?44:54),step=d+4;
  const cx=d*1.1,cy=d*2.08;
  const circle=(x,y,size=d)=>({x,y,size});
  const skills=(wide?[-9,26,61,96,4,25,46,67]:[-6,28,62,96,8,30,52,74]).map((deg,i)=>{
    const a=deg*Math.PI/180,r=d*(i<4?1.86:3.07);
    return circle(cx+Math.cos(a)*r,cy+Math.sin(a)*r);
  });
  const width=Math.max(step*5-4,d*4.8);
  const tools=Array.from({length:5},(_,i)=>circle(d/2+step*i,d/2));
  return {skills,tools,attack:circle(cx,cy,d*1.68),width,height:Math.ceil(cy+3.6*d)};
}
export function mountCombat(game,controller,labels,saveConfig){
  const style=uiStyle(),dock=document.getElementById("skillbar");
  const root=document.createElement("div");root.id="noah-meadow-combat";dock.replaceChildren(root);
  for(const type of ["click","pointerdown","pointerup","wheel"])root.addEventListener(type,e=>e.stopPropagation());
  const status=line(root,"");status.className="noah-note";
  const actions=line(root,"");actions.className="noah-actions";
  const mode=combatButton(actions,"手動",()=>{controller.auto=!controller.auto;controller.aimMove=null;if(!controller.auto)controller.stop()});
  mode.disabled=!!game.noahManual;mode.title=game.noahManual?"限手動戰鬥":"手動／自動戰鬥";
  const targetKey=combatButton(actions,"選敵",()=>controller.cycle());targetKey.title=keyName(controls.target);
  const attackKey=combatButton(actions,"普攻",()=>controller.request(game.basicAttack));attackKey.title=keyName(controls.attack);
  combatButton(actions,"脫戰",()=>controller.stop()).title=keyName(controls.stop);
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
      bar.slots.forEach(id=>{const b=combatButton(slots,id?labels(id):"—",()=>{if(id)controller.request(id)});b.style.cssText+=";width:100%;height:"+u(42)+";overflow:hidden;padding:0;margin:0;line-height:1.15;font-size:"+u(11);b.disabled=!id||(!controller.controlled.has(id)&&!controller.kit?.skills.some(x=>x.id===id));const key=Object.keys(page.bindings).find(k=>page.bindings[k]===id);b.title=(key?key+" ":"")+(id?labels(id):"空欄");b.textContent=id?(key?key.replace("Key","").replace("Digit","")+" ":"")+labels(id):"—";});
      groups.push({el,id:bar.id});
    }
    reposition();
  }
  const revealBars=button(actions,"展開",async()=>{if(await update({...page,bars:page.bars.map(b=>({...b,hidden:false}))}))renderBars();});
  const touch=document.documentElement.matches(".phone-ui,.touch")||matchMedia("(pointer:coarse)").matches;
  const padButtons=[mode,targetKey,attackKey];
  let arrange;
  if(touch)barsRoot.className="noah-touch-bars";
  const reposition=()=>{
    if(touch){
      const ui=parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--ui"))||1;
      arrange?.(arcLayout(innerWidth,innerHeight,ui));
      dock.style.setProperty("--pad",touchPadSize(innerWidth,innerHeight,ui)+"px");
    }
    if(!activeDrag)layoutBars(groups.map(({el,id})=>({el,bar:page.bars.find(x=>x.id===id)})).filter(g=>g.bar),[root.getBoundingClientRect(),...(touch?[...padButtons.map(b=>b.getBoundingClientRect()),{left:0,top:innerHeight-148,right:116,bottom:innerHeight}]:[])],innerWidth,innerHeight,touch);
  };
  renderBars();
  window.addEventListener("resize",reposition);
  const controlsResize=new ResizeObserver(reposition);controlsResize.observe(root);
  const ob=new MutationObserver(reposition);ob.observe(document.documentElement,{attributes:true,attributeFilter:["style"]});
  const keys=e=>{if(game.state!=="playing"||e.repeat||e.ctrlKey||e.metaKey||e.altKey||/INPUT|TEXTAREA|SELECT/.test(e.target?.tagName))return;let used=true;
    if(page.bindings[e.code]&&controller.kit?.skills.some(s=>s.id===page.bindings[e.code]))controller.request(page.bindings[e.code]);else if(e.code===controls.target)controller.cycle();else if(e.code===controls.attack)controller.request(game.basicAttack);else if(e.code===controls.stop)controller.stop();else {const kit=controller.kit?.skills??[],fallback=/^Digit[1-8]$/.test(e.code)?kit[Number(e.code.at(-1))-1]:null;const id=page.bindings[e.code]??(fallback&&!Object.values(page.bindings).includes(fallback.id)?fallback.id:null);if(controller.controlled.has(id)||kit.some(x=>x.id===id))controller.request(id);else used=false;}
    if(used){e.preventDefault();e.stopImmediatePropagation();}
    else if([controls.up,controls.down,controls.left,controls.right].includes(e.code)&&controller.auto)controller.manualWalk();
  };
  const mouse=e=>{
    if(game.state!=="playing"||e.button!==0)return;
    const target=e.target;if(!(target instanceof HTMLCanvasElement))return;
    const rect=target.getBoundingClientRect(),px=(e.clientX-rect.left)*game.app.screen.width/rect.width,py=(e.clientY-rect.top)*game.app.screen.height/rect.height;
    if(controller.aimMove!=null){
      // The canvas joystick also consumes touchstart. Route touch aiming there once.
      if(e.pointerType==="touch")return;
      const n=controller.aimMove;controller.aimMove=null;
      e.preventDefault();e.stopImmediatePropagation();
      const dest=game.world3d?.pickGround(e.clientX-rect.left,e.clientY-rect.top);
      if(dest)controller.kit.cast(n,false,dest);else controller.kit.notice("請選可通行地面");
      return;
    }
    const hit=controller.candidates().filter(m=>game.inView(m.x,m.y)).map(m=>({m,p:game.screenPos(m.x,m.y,20)})).filter(({p})=>Math.hypot(p.x-px,p.y-py)<32).sort((a,b)=>Math.hypot(a.p.x-px,a.p.y-py)-Math.hypot(b.p.x-px,b.p.y-py))[0];
    if(hit){controller.select(hit.m);game.movePath=null;e.preventDefault();e.stopImmediatePropagation();}
    else if(controller.auto)controller.manualWalk();
    else if(controller.repeatBasic||controller.meleeOrder)controller.stop();
  };
  const aimTouch=e=>{
    if(controller.aimMove==null||game.state!=="playing"||!(e.target instanceof HTMLCanvasElement))return;
    const finger=e.changedTouches[0];if(!finger)return;
    mouse({target:e.target,button:0,clientX:finger.clientX,clientY:finger.clientY,
      preventDefault:()=>e.preventDefault(),stopImmediatePropagation:()=>e.stopImmediatePropagation()});
  };
  window.addEventListener("keydown",keys,true);window.addEventListener("pointerdown",mouse,true);
  window.addEventListener("touchstart",aimTouch,{capture:true,passive:false});
  const chooser=line(root,"");chooser.hidden=true;chooser.className="ro-window noah-loot";
  chooser.setAttribute("aria-label","自動施放技能");
  button(actions,game.noahManual?"選招":"自動設定",()=>{pending.hidden=true;chooser.hidden=!chooser.hidden;if(!chooser.hidden)showChoices()});
  function showChoices(){
    chooser.replaceChildren();
    if(!game.noahManual){
      const opts=autoOptions(page.automation);
      line(chooser,"自動戰鬥設定 · 配置 "+(config.active+1));
      for(const [key,name] of [["evade","閃避小怪"],...(controller.shrines?[["seekBlessing","走動撿祝福祭壇"]]:[]),["hp","自動紅水"],["mp","自動藍水"]]){
        const row=line(chooser,"");row.style.cssText="display:flex;gap:6px;align-items:center;min-height:36px";
        const label=document.createElement("label"),check=document.createElement("input");
        check.type="checkbox";check.checked=opts[key];label.append(check,name);row.append(label);
        check.onchange=()=>change(page.autoSkills,{...opts,[key]:check.checked});
        if(key==="evade"||key==="seekBlessing")continue;
        const field=document.createElement("input");field.type="number";field.min="1";field.max="99";
        field.inputMode="numeric";field.value=opts[key+"At"];field.style.width="55px";
        field.setAttribute("aria-label",name+"門檻");
        field.onchange=()=>{
          if(!field.value||!field.checkValidity()){field.value=opts[key+"At"];return}
          change(page.autoSkills,{...opts,[key+"At"]:Number(field.value)});
        };
        row.append(key.toUpperCase()+" ≤ ",field,"%");
      }
      line(chooser,"每瓶自動使用間隔 1 秒，手動不受限。");
      const moves=controller.movementChoices();
      if(moves.length||opts.movement){
        const label=document.createElement("label"),select=document.createElement("select");
        select.add(new Option("關閉",""));
        for(const s of moves)select.add(new Option(s.name,s.id));
        if(opts.movement&&!moves.some(s=>s.id===opts.movement)){
          const unavailable=new Option("已選技能暫不可用",opts.movement);
          unavailable.disabled=true;select.add(unavailable);
        }
        select.value=opts.movement??"";
        select.onchange=()=>change(page.autoSkills,{...opts,movement:select.value||null,moveOff:!select.value,moveRed:!!select.value,moveNear:!!select.value});
        label.append("自動位移 ",select);chooser.append(label);
        if(opts.movement){
          for(const [key,name] of [["moveRed","身在紅色預警內"],["moveNear","閃避小怪時"]]){
            const row=document.createElement("label"),toggle=document.createElement("input");
            toggle.type="checkbox";toggle.checked=opts[key];row.style.display="block";
            toggle.onchange=()=>change(page.autoSkills,{...opts,[key]:toggle.checked});
            row.append(toggle,name);chooser.append(row);
          }
          line(chooser,"勾選後優先保留此招給位移，暫停該招的一般自動施放。閃避小怪時須開啟小怪閃避。");
        }
      }
    }
    const selected=qualities(page.automation?.qualities);
    line(chooser,"掉落稀有度 · "+(selected.length?"只撿勾選項目":"全部撿取"));
    const grid=line(chooser,"");grid.style.cssText="display:grid;grid-template-columns:repeat(3,1fr)";
    qualityNames.forEach((name,q)=>{
      const label=document.createElement("label"),box=document.createElement("input");
      label.style.cssText="display:flex;align-items:center;min-height:40px;gap:4px";
      box.type="checkbox";box.checked=selected.includes(q);
      box.onchange=()=>change(page.autoSkills,{...page.automation,qualities:box.checked?[...selected,q]:selected.filter(i=>i!==q)});
      label.append(box,name);grid.append(label);
    });
    line(chooser,"全不勾即全撿，怪物卡與無稀有度物品一律撿取。");
    const ids=controller.shortcuts().filter(id=>{if(id==="noah_lv1_27")return false;const s=controller.kit?.skills.find(x=>x.id===id);return !s||controller.kit.rank(s.n)>0});
    line(chooser,"自動施放 · 配置 "+(config.active+1));
    line(chooser,ids.length?"未勾選時只會普攻":"請先在人物技能頁設定快捷鍵");
    const list=line(chooser,"");list.style.cssText="display:grid;grid-template-columns:1fr 1fr;gap:4px;margin:6px 0";
    for(const id of ids){
      const label=document.createElement("label"),box=document.createElement("input");
      label.style.cssText="display:flex;align-items:center;gap:6px;min-height:36px;text-align:left;background:#edf4ff;border-radius:6px;padding:3px;cursor:pointer";
      box.type="checkbox";box.checked=controller.enabled(id);box.style.cssText="width:18px;height:18px;accent-color:#346bc8";
      label.append(box,document.createTextNode(labels(id)));list.append(label);
      box.onchange=()=>change(ids.filter((x,i)=>list.children[i].firstChild.checked));
    }
    const controls=line(chooser,"");controls.className="noah-actions";
    button(controls,"只普攻",()=>change([]));button(controls,"完成",()=>chooser.hidden=true);
    async function change(autoSkills,automation=page.automation){
      chooser.inert=true;
      try{if(!await update({...page,autoSkills,automation}))throw Error();showChoices()}
      catch{showChoices();line(chooser,"儲存失敗，請重試")}
      finally{chooser.inert=false}
    }
  }
  if(game.noahRoute)button(actions,"世界地圖",()=>atlas(1,()=>game.player,controller.size,root,game.noahJournal?.inField?{...game.noahJournal,returning:objectiveMet(game,game.noahJournal.step)}:game.noahJournal,!!game.script.noahFrontier));
  const loot=button(actions,"掉落",()=>{chooser.hidden=true;pending.hidden=!pending.hidden;refreshLoot()});
  const pending=line(root,"");pending.hidden=true;pending.className="ro-window noah-loot";
  const lootBody=line(pending,"");
  let db;import("./build/soul_linker-JI7_ZzFw.js").then(m=>{db=m;controller.moveAxes=m.f6;controller.castBar=m.noahCastBar;controller.hitAudio=id=>m.cU.play(id,.30,3)}).catch(()=>{});
  if(touch){
    dock.classList.add("noah-touch");
    actions.classList.add("noah-tools");actions.hidden=true;actions.prepend(status);
    for(const [i,b] of padButtons.entries()){
      b.classList.add("pad-key","pad-"+["mode","target","attack"][i]);root.append(b);
    }
    const more=combatButton(root,"更多",()=>{
      const open=actions.hidden&&pending.hidden&&chooser.hidden&&!dock.classList.contains("show-native");
      dock.classList.remove("show-native");if(!pending.hidden)pending.hidden=true;if(!chooser.hidden)chooser.hidden=true;
      actions.hidden=!open;more.setAttribute("aria-expanded",String(open));
      more.textContent=open?"收起":"更多";
    });
    more.classList.add("pad-key","pad-more");more.setAttribute("aria-expanded","false");
    const closeTools=()=>{
      actions.hidden=true;dock.classList.remove("show-native");
      more.textContent="更多";more.setAttribute("aria-expanded","false");
    };
    button(actions,"物品與戰鬥選單",()=>{
      actions.hidden=true;dock.classList.add("show-native");more.textContent="返回";
    });
    button(actions,"關閉",closeTools);
    button(pending,"關閉",()=>pending.hidden=true);
    for(const panel of [actions,chooser,pending]){
      panel.addEventListener("touchstart",e=>e.stopPropagation(),{passive:true});
    }
    // Both panels are siblings of the menu. Keep a close target inside scrollable content.
    const syncPanels=()=>{
      if(!pending.hidden||!chooser.hidden)actions.hidden=true;
      else if(!dock.classList.contains("show-native"))closeTools();
    };
    const panels=new MutationObserver(syncPanels);
    for(const panel of [chooser,pending])panels.observe(panel,{attributes:true,attributeFilter:["hidden"]});
    const slots=root.querySelector(".noah-slots");
    const order=controller.kit?.j===2?[27,11,8,9,10,24,25,26]:controller.kit?.j===0?[2,3,0,1,30,31]:controller.kit?.j===1?[7,4,5,6,28,29,32]:[];
    const skillKeys=Array.from(slots?.children??[]).map((el,i)=>({el,n:controller.kit.skills[i].n})).filter(x=>!x.el.disabled);
    const priority=n=>order.includes(n)?order.indexOf(n):100+n;
    skillKeys.sort((a,b)=>priority(a.n)-priority(b.n));
    const potions=root.querySelector(".noah-pots")?.children??[];
    const place=(el,p)=>{
      if(!el||!p)return;
      el.style.setProperty("--rx",(p.x-p.size/2)+"px");
      el.style.setProperty("--by",(p.y-p.size/2)+"px");
      el.style.setProperty("--diameter",p.size+"px");
    };
    arrange=layout=>{
      root.style.setProperty("--arc-width",layout.width+"px");
      root.style.setProperty("--arc-height",layout.height+"px");
      place(attackKey,layout.attack);
      skillKeys.forEach(({el},i)=>place(el,layout.skills[i]));
      [more,mode,targetKey,potions[1],potions[0]].forEach((el,i)=>place(el,layout.tools[i]));
    };
    root.disposeTouch=()=>{panels.disconnect();dock.classList.remove("noah-touch","show-native");dock.style.removeProperty("--pad")};
    reposition();
  }
  function refreshLoot(){
    const ground=(game.pickups??[]).filter(p=>!p.dead&&controller.wantsDrop(p)&&["loot","card","egg"].includes(p.kind));
    loot.textContent="掉落"+(ground.length?" "+ground.length:"");
    if(pending.hidden)return;
    const info=controller.lootInfo?.()??{},item=id=>db?.d0?.(id)??id,card=id=>db?.c$?.(id)??id;
    const drops=[...(game.runLoot??[]).map(r=>item(r.id)+(r.autoSold?"（自售）":"")),...(game.runCards??[]).map(r=>card(r.id??r)),...(game.runEggs??[]).map(r=>item(r.id??r))];
    const names=ground.map(x=>x.kind==="card"?card(x.ref):item(x.ref));
    const possible=[...(info.gear??[]),info.card,info.egg].filter(Boolean);
    const counts=items=>{const entries=new Map();for(const x of items)entries.set(x,(entries.get(x)||0)+1);return Array.from(entries,([k,v])=>k+(v>1?" × "+v:"")).join("、")||"無"};
    if(game.noahTraining){lootBody.textContent=[game.noahManual?"本場地面待撿":"練等模式 · 地面待撿",counts(names),"已拾取",summaryOf(controller.materials),counts(drops)].filter(Boolean).join("\n");return}
    lootBody.textContent=["翠野 · 波利、瘋兔、綠棉蟲、蛙與曼陀羅花｜波利掉落",materials.map(([,name,p])=>name+" "+p+"%").join("、"),"材料自動拾取，回城存入背包","其他掉落 · "+counts(possible),info.count>=info.cap?"本次小怪裝備掉落已達上限":"","地面待撿 · 靠近拾取",counts(names),"已拾取 · 回城自動入帳",summaryOf(controller.materials),counts(drops)].filter(Boolean).join("\n");
  }
  const timer=setInterval(()=>{refreshLoot();const m=controller.target;mode.textContent=controller.auto?"自動":"手動";mode.classList.toggle("primary",controller.auto);revealBars.hidden=!page.bars.some(b=>b.hidden);status.textContent=(game.noahManual?"手動戰鬥 · ":game.noahTraining?"練等模式 · ":"")+(alive(m)?labels(m.def.id)+" HP "+Math.ceil(m.hp)+"/"+m.maxHp:"未選敵");
    if(game.time<controller.pickupUntil)status.textContent="拾取 "+controller.pickupText;
    const wait=controller.slots.filter(x=>x.done);
    if(wait.length)status.textContent+=" · "+wait.length+" 處重生中，最近 "+Math.ceil(Math.max(0,Math.min(...wait.map(x=>x.due))-game.time))+" 秒";
  },150);
  return ()=>{root.disposeTouch?.();unmount();style.remove();clearInterval(timer);ob.disconnect();controlsResize.disconnect();root.remove();barsRoot.remove();window.removeEventListener("resize",reposition);window.removeEventListener("keydown",keys,true);window.removeEventListener("pointerdown",mouse,true);window.removeEventListener("touchstart",aimTouch,true);};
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
const skillNames=["血量增幅","鋼鐵之軀","自我修補","武器大師","重擊","旋風斬","衝鋒","防禦姿態","弓術精通","快速射擊","精準射擊","弱點洞察","雙發矢","留傷箭","扇形散射","撤步射擊","魔力精通","魔力增幅","魔力回流","快速詠唱","火矢","冰針","落焰","魔力衣","短刃精通","察隙","輕身","夜行步","潛行","破隱斬","雙刃","迴身刃","祈禱研習","慈心","靜心","信念","曙光彈","治療術","晨光","祝禱","拳法基礎","壯骨","快拳","吐納","三連拳","踏步拳","掃堂腿","疾拳"];
const mana=[15,3,12,15,14,16,22,12,20,12,32,24,18,20,13,19,12,18,36,20,14,9,18,18];
const cooldown=[2,0,5,20,2,5,3,5,3,2,7,40,18,6,2,5,2,2,8,5,2,4,4,14];
// Keep 0–23 and existing rank keys stable for all six families.
const extraMage=["冰霜新星","雷矢","雷暴","瞬間移動"];
const rankCount=j=>[11,12,13,8,8,8][j];
const fifth=(j,i)=>j<3&&i===rankCount(j)-1;
skillNames.push(...extraMage,"陷阱投擲","箭雨","防禦增幅","靈巧身法","元素精通","精準射擊","弱點洞察");
const rankId=(j,i)=>fifth(j,i)?54+j:j===0&&i>=8?59+i-8:j===1&&i===10?61:j===1&&(i===2||i===3)?55+i:j===2&&i>=8?48+i-8:j===1&&i>=8?52+i-8:j*8+i;
const activeId=(j,i)=>j===0&&i>=4?30+i-4:j===1&&i===6?32:j===2&&i>=4?24+i-4:j===1&&i>=4?28+i-4:j*4+i;
const skillSlot=n=>n>=30?n-26:n>=28?n-24:n>=24?n-20:n%4;
const school={8:"fire",9:"ice",10:"fire",16:"holy",24:"ice",25:"lightning",26:"lightning"};
const groundSpells=new Set([10,24,26]);
export function kitFor(job){
  const index=id=>families.findIndex(list=>list.includes(id?.replace?.(/_peco$/,"")));
  const j=index(job?.id)>=0?index(job.id):index(job?.base);
  if(j<0)return [];
  return skillNames.slice(j*8+4,j*8+8).concat(j===2?extraMage:j===1?["陷阱投擲","箭雨","迅捷步伐"]:j===0?["盾擊","氣定神閒"]:[]).map((name,i)=>({
    id:"noah_lv1_"+activeId(j,i),name,rank:1,maxLevel:1,usable:true,fieldAction:true,n:activeId(j,i)
  }));
}
const point=v=>({x:v.x,y:v.y});
// Radius is derived from the existing area multiplier (area, not linear radius).
// All six implemented damaging AoEs read this same geometry. No balance changes.
export function skillAreaRadius(n,unit,rank,areaMult){
  const factor=({1:2.3,6:6,10:2.5,24:2.5,26:2.5,28:2.5,29:3,30:2.5,15:2,16:1.5,22:2})[n];
  if(factor===undefined)return 0;
  const base=factor*unit*(n===1?Math.sqrt(1+.4*(rank-1)/19):1);
  return base*Math.sqrt(Math.max(.01,areaMult||1));
}
// Project the actual world circle/cone, not a fixed screen-space ellipse.
// The horizontal extent sizes the authored effect; the footprint itself is exact
// to the sampled world radius and uses the same centre/angle as the hit query.
export function projectSkillArea(project,origin,radius,angle=null,half=Math.PI/3){
  const center=project(origin),fan=angle!==null,steps=fan?16:40,points=[];
  for(let i=0;i<=steps;i++){
    const a=fan?angle-half+i*2*half/steps:i*Math.PI*2/steps;
    points.push(project({x:origin.x+radius*Math.cos(a),y:origin.y+radius*Math.sin(a)}));
  }
  const radiusX=Math.max(...points.map(p=>Math.abs(p.x-center.x)));
  return {center,points:fan?[center,...points,center]:points,radiusX};
}
export function paintSkillAreaOutline(ctx,shape,color,alpha=1){
  if(!shape.points.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)))return;
  ctx.save();ctx.globalCompositeOperation="source-over";ctx.globalAlpha=alpha;
  ctx.strokeStyle=color;ctx.lineWidth=1.25;
  ctx.beginPath();shape.points.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));
  ctx.closePath();ctx.stroke();ctx.restore();
}
const hpFlat=l=>l?Math.round(30+120*(l-1)/9):0;
const defFlat=l=>l?Math.round(3+97*(l-1)/19):0;
export function avoidsStun(stats,random=Math.random){
  return stats.stunAvoid>0&&random()<stats.stunAvoid;
}
export function applyNoahPassives(s,j,ranks){
    const [a,b,c,d]=ranks;
    if(s.ext)s.ext.noahVIT=0;
    s.healingPower=1.5*(s.int??0);s.healBonus=j===4?b/100:0;
    const fifthRank=ranks[rankCount(j)-1]||0;
    const bonus=j===0?Math.round((s.maxHp+hpFlat(a))*(1+Math.floor(a/2)/100))-s.maxHp:j===5?8*b:0;s.maxHp+=bonus;
    if(j===0){
      s.noahDefRate=Math.floor(fifthRank/4)/100;
      s.def=(s.def||0)+defFlat(fifthRank);
      s.def+=(s.def+(s.armor||0))*s.noahDefRate;
      s.regen=(s.regen||0)+2*c;
      s.stunAvoid=Math.min(1,(s.stunAvoid||0)+.02*b);
    }
    if(j===5)s.regen+=6*d;
    if(j===3){s.critChance=Math.min(1,s.critChance+.005*b);s.flee=Math.min(.5,s.flee+.005*c)}
    if(j===2||j===4)s.matk=(s.matk||0)+2*a;else{s.atk=(s.atk||0)+2*(j===0?d:a);s.atkRanged=(s.atkRanged||0)+2*(j===0?d:a)}
    if(j===2){s.noahCastReduction=.01*d;s.noahElementChance=.01*fifthRank}
    if(j===1){
      s.noahBowSpeed=.01*b;
      s.extraAccuracy=(s.extraAccuracy||0)+.01*c;
      s.critChance=Math.min(1,(s.critChance||0)+.005*d);
      s.flee=Math.min(.5,(s.flee||0)+.01*fifthRank);
    }
  return bonus;
}
export function panelStats(s,hero){
 const j=families.findIndex(group=>group.includes(hero.job));
 if(j<0)return s;
 const cfg=normalizeSkills(hero.noahMeadowSkills);
 const ranks=ranksFor(cfg.pages[cfg.active],j,jobPoints(hero));
 applyNoahPassives(s,j,ranks);
 Object.assign(s,manaStats(j,ranks,s.int));
 return s;
}
// Percentages in the host's damageMult and dotDmg are already fractions.
// Only the host applies damageMult, crit, mitigation and damage taken.
const spellCurve={8:[30,12,150],9:[15,8,120],25:[10,8,200]};
const interpolate=(lo,hi,l)=>Math.round(lo+(hi-lo)*(l-1)/19);
export function damageParts(n,l,power,pct,stats={},part="hit",rawOverride){
  const ailment=["ignite","bleed","poison"].includes(part),dot=ailment||part==="ground";
  const element=part==="poison"?"poison":part==="bleed"?"physical":part==="ignite"?"fire":school[n]??"physical";
  const tags=new Set(["damage",element,dot?"dot":"hit"]);
  if(ailment){tags.add("ailment");tags.add(part)}
  else{
    tags.add(school[n]?"spell":"attack");
    if([1,2,6,10,15,16,22,24,26,28,29,30].includes(n))tags.add("area");
    if([4,5,6,7].includes(n))tags.add("projectile");
    if([0,1,2,13,14,20,21,30].includes(n))tags.add("melee");
    if([28,29].includes(n))tags.add("duration");
    if(part==="ground")tags.add("ground");
  }
  const base=spellCurve[n],raw=rawOverride??((base?base[0]+(l-1)*base[1]:0)+power*pct/100);
  return resolveDamage(raw,element,tags,stats);
}
export function basicParts(power,stats,element="physical",style){
  if(element==="neutral")element="physical";
  const tags=new Set(["damage","attack","hit",element]);
  if(style)tags.add(style);
  return resolveDamage(power,element,tags,stats);
}
function resolveDamage(raw,element,tags,stats){
  const dot=tags.has("dot");
  const global=stats.damageMult??1;
  let factor=global+(dot?(stats.dotDmg??0):0),more=1;
  for(const mod of stats.noahModifiers??[]){
    if(!tags.has(mod.tag)||!Number.isFinite(mod.rate))continue;
    if(mod.kind==="more")more*=1+mod.rate;
    else if(mod.kind==="increased")factor+=mod.rate;
  }
  const value=raw*Math.max(0,factor)*more;
  return {raw,value,host:global>0?value/global:0,element};
}
export function shockEffect(damage,threshold,bonus=0){
  if(!(threshold>0&&damage>0))return 0;
  const amp=.5*(damage/threshold)**.4*(1+bonus);
  return amp<.05?0:Math.min(.5,amp);
}
export class FieldKit{
  constructor(controller,skills){
    this.c=controller;const g=this.g=controller.game;
    this.skills=skills;this.j=skills[0].n>>2;
    this.ranks=ranksFor(controller.config.pages[controller.config.active],this.j,g.loadout.noahSP??jobPoints(g.charExp??{}));
    this.flasks={hp:30,mp:30};this.paidKills=new WeakSet();
    this.ready=new Map();this.effects=[];this.casts=[];this.dots=new Map();this.burns=new Map();this.zones=[];this.slowed=new Map();
    // Shared with basic attacks. Use only the strongest shock.
    if(typeof g.damageEnemy==="function"){
      const original=g.damageEnemy,kit=this;
      const wrapped=function(m,amount,...args){
        const info=args[0];
        if(kit.j===1&&!g.pvp&&!info?.burnNoChain&&(info?.src===g.basicAttack||kit.skills.some(s=>s.id===info?.src))){
          const miss=(m.def?.evasion||0)+(g.stats.accuracyReduction||0)-(g.stats.extraAccuracy||0);
          if(miss>0&&(g.noahRandom??Math.random)()<Math.min(1,miss))return;
        }
        // Choose the panel value before applying shock. The host still resolves crit and defense.
        if(amount>0&&g.basicAttack&&info?.src===g.basicAttack&&!info.final){
          const element=info.noahElement??g.hitElem?.get(info.src)??"physical";
          const style=kit.j===1?"projectile":[0,3,5].includes(kit.j)?"melee":null;
          amount=basicParts(kit.panelAttack(),g.stats,element,style).host;
          if(!(amount>0))return;
        }
        const shock=kit.shocks.get(m);
        const bonus=Math.max(shock&&shock.until>g.time?shock.value:0,kit.onStorm(m)?.05:0);
        return original.call(this,m,amount*(1+bonus),...args);
      };
      g.damageEnemy=wrapped;
      this.detachDamage=()=>{if(g.damageEnemy===wrapped)g.damageEnemy=original};
    }
    this.fields=[];this.shocks=new Map();
    this.last=g.time;this.guard=this.ward=this.bless=this.rush=this.hide=0;
    this.message="";this.until=0;this.spin=false;
    const hurt=g.hurtPlayer;
    g.hurtPlayer=(amount,enemy,pierce,magic)=>{
      const hp=g.hp;

      const result=hurt.call(g,amount,enemy,pierce,magic);
      if(g.hp<hp){
        if(this.guard>g.time){this.fx(g.player,g.player,"#e8be87",0,3);this.effects.at(-1).react=true}
        this.reveal();
      }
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
    for(const s of skills)g.hitElem?.set(s.id,school[s.n]??"neutral");
  }
  tryStun(apply){
    if(avoidsStun(this.g.stats,this.g.noahRandom??Math.random))return false;
    apply();return true;
  }
  splitWardDamage(damage){
    if(this.j!==2||this.ward<=this.g.time||!(damage>0)||!(this.mp>0))return damage;
    const spent=Math.min(this.mp,damage*this.value(11)/100);
    this.mp-=spent;
    if(spent>0){this.fx(this.g.player,this.g.player,"#88deff",0,11);this.effects.at(-1).react=true}
    this.notice("魔力衣 −"+Number(spent.toFixed(2))+" MP");
    return damage-spent;
  }
  passives(){
    const s=this.g.stats,j=this.j;
    this.hpBonus=applyNoahPassives(s,j,this.ranks);
    const mana=manaStats(j,this.ranks,s.int);
    this.max=mana.maxMp;this.mpPerSec=mana.mpPerSec;
    this.mp=Math.min(this.mp??this.max,this.max);
    this.baseFlee=s.flee||0;this.baseDef=s.def??0;this.baseSpeed=s.speedMult;this.baseReduction=s.damageReduction;
    this.sync();
  }
  rank(n){return this.ranks[4+skillSlot(n)]}
  cost(n){return this.c.shrines?.active("魔力")?0:costAt(n,this.rank(n))}
  value(n){return amountAt(n,this.rank(n))}
  sync(){
    const g=this.g;
    g.stats.speedMult=this.baseSpeed*(this.c.shrines?.active("神速")?1+this.c.shrines.cfg.speed:1)*(this.spin?.8:this.hide>g.time?1+.03*this.ranks[3]:1);
    if(this.j===1){
      const swift=this.swift>g.time?this.rank(32):0;
      g.stats.flee=Math.min(.5,this.baseFlee+.02*swift);
      if(swift&&g.classDef?.speed>0)g.stats.speedMult*=1+4*swift/g.classDef.speed;
    }
    if(this.j===0)g.stats.def=this.baseDef+((this.guard>g.time?this.value(3):0)+(this.chargeUntil>g.time?4+this.rank(2):0))*(1+(g.stats.noahDefRate||0));
  }
  reveal(){
    if(this.hide&&this.g.hiddenUntil===this.hide)this.g.hiddenUntil=this.g.time;
    this.hide=0;
  }
  loadFlasks(data){
    for(const k of ["hp","mp"])if(Number.isInteger(data?.[k]))this.flasks[k]=clamp(data[k],0,30);
  }
  chargeKill(enemy){
    if(!enemy||enemy.trap||enemy.def?.flee||this.g.player.dead||this.paidKills.has(enemy))return;
    this.paidKills.add(enemy);
    this.addFlaskPoints(enemy.def?.boss?10:enemy.elite?3:1);
  }
  chargeMvp(enemy,before=enemy.noahLastHp??enemy.hp){
    if(enemy.def?.boss!=="mvp"||enemy.trap||!(enemy.maxHp>0)||!Number.isFinite(enemy.hp))return;
    const steps=hp=>clamp(Math.floor((enemy.maxHp-hp)*10/enemy.maxHp+1e-9),0,9);
    const previous=Math.max(steps(before),enemy.noahPaidSteps||0);
    const current=Math.max(previous,steps(enemy.hp));
    enemy.noahPaidSteps=current;enemy.noahLastHp=enemy.hp;
    if(current>previous&&!this.g.player.dead)this.addFlaskPoints(2*(current-previous));
  }
  addFlaskPoints(points){
    if(this.flasks.hp===30&&this.flasks.mp===30)return;
    for(const k of ["hp","mp"])this.flasks[k]=Math.min(30,this.flasks[k]+points);
    this.onFlasks?.({...this.flasks},false);
  }
  autoDrink(){
    const g=this.g,c=this.c,o=c.config.pages[c.config.active].automation;
    if(!o||!c.auto||g.noahManual||g.state!=="playing"||g.player.dead||g.hp<=0)return;
    for(const kind of ["hp","mp"]){
      const pct=kind==="hp"?100*g.hp/g.stats.maxHp:100*this.mp/this.max;
      if(!o[kind]||pct>o[kind+"At"]||this.flasks[kind]<10||g.time<(this.nextDrink?.[kind]??0))continue;
      this.drink(kind);
    }
  }
  drink(kind){
    const g=this.g;
    if(g.state!=="playing"||g.player.dead||g.hp<=0||!["hp","mp"].includes(kind))return false;
    if(this.flasks[kind]<10){this.notice("擊殺怪物補充藥水");return false}
    const hp=kind==="hp",max=hp?g.stats.maxHp:this.max;
    if((hp?g.hp:this.mp)>=max){this.notice(kind.toUpperCase()+" 已滿");return false}
    if(hp){const before=g.hp;g.healPlayer(max*.3);if(!(g.hp>before))return false}
    else this.mp=Math.min(max,this.mp+max*.3);
    this.nextDrink??={};this.nextDrink[kind]=g.time+1;
    this.flasks[kind]-=10;this.onFlasks?.({...this.flasks},true);
    this.notice(kind.toUpperCase()+" 藥水");return true
  }
  save(){
    return [{id:"noah_mp",timer:this.mp},...(this.swift>this.g.time?[{id:"noah_swift",timer:this.swift-this.g.time}]:[]),
      ...(this.calm?.left?[{id:"noah_calm",timer:Math.max(0,this.calm.next-this.g.time)+this.calm.left-1}]:[]),
      ...this.skills.map(s=>({id:s.id,timer:this.left(s.n)}))];
  }
  restore(rows){
    for(const r of rows??[]){
      if(!Number.isFinite(r?.timer))continue;
      if(r.id==="noah_swift"&&this.j===1&&this.rank(32)&&r.timer>0){this.swift=this.g.time+Math.min(20,r.timer);this.sync()}
      if(r.id==="noah_calm"&&this.j===0&&this.rank(31)&&r.timer>0){
        const remaining=Math.min(5,r.timer),left=Math.ceil(remaining);
        this.calm={left,next:this.g.time+remaining-left+1};
      }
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
  fx(a,b,color,r=0,n=this.fxSkill){
    this.effects.push({a:point(a),b:point(b),color,r,n,start:this.g.time});
    if(this.effects.length>32){const i=this.effects.findIndex(e=>!e.travel);this.effects.splice(Math.max(i,0),1)}
  }
  step(x,y){
    const g=this.g,p=g.player,from=point(p);
    const [a,b]=g.walk?.resolveSwept?.(p.x,p.y,x,y)??g.walk?.resolve?.(p.x,p.y,x,y)??[p.x,p.y];
    if(g.walk?.lineClear(p.x,p.y,a,b)){p.x=a;p.y=b;g.movePath=null;this.fx(from,p,"#fff5a2");this.effects.at(-1).travel=true}
  }
  panelAttack(){
    const s=this.g.stats;
    return this.j===1?s.atkRanged:[2,4].includes(this.j)?s.matk:s.atk;
  }
  strikePower(){
    return this.panelAttack()*(this.bless>this.g.time?1+this.value(19)/100:1);
  }
  // Each FieldKit belongs to a single character. Never attach a shared DoT timer to the monster.
  applyDot(m,n,kind,raw,at){
    const bleed=kind==="bleed",duration=bleed?5:3;
    const rate=raw*(bleed?.5:.6);
    const map=bleed?this.dots:this.burns,old=map.get(m);
    if(old&&old.until>at&&old.rate>rate)return;
    // Reapplying must not reset a pending tick indefinitely.
    const next=old&&old.until>at?old.next:at+1;
    map.set(m,{n,rate,next,until:at+duration,from:old?.from??at,x:m.x,y:m.y,moving:false});
  }
  rollIgnite(m,n,raw,at){
    if((this.g.noahRandom??Math.random)()<Math.min(1,.1+(this.g.stats.igniteChance??0)+(this.g.stats.noahElementChance||0)))this.applyDot(m,n,"ignite",raw,at);
  }
  deal(m,n,part,raw){
    const g=this.g,skill=this.skills[skillSlot(n)],before=m.hp;
    const result=damageParts(n,1,0,0,g.stats,part,raw);
    const amount=result.host;
    if(!(amount>0))return false;
    const label={ground:"落焰地面",ignite:"點燃",bleed:"流血"}[part];
    g.damageEnemy(m,amount,{noahElement:result.element,src:skill.id,part:label??skill.name,
      critBonus:label&&!g.stats.noahDotCrit?-Number.MAX_VALUE:0,burnNoChain:!!label,
      fromX:g.player.x,fromY:g.player.y});
    return m.hp<before||m.dead;
  }
  inside(z,m){
    return alive(m)&&m.hp>0&&distance(z,m)<=z.r+(m.def.radius||0)&&this.g.walk.lineClear(z.x,z.y,m.x,m.y);
  }
  onStorm(m){return this.zones.some(z=>z.n===26&&z.end>this.g.time&&this.inside(z,m))}
  placeZone(n,at,v){
    const start=this.g.time;
    this.zones.push({...point(at),n,r:this.areaRadius(n),start,end:start+3,
      next:start+(n===29?.75:1),left:n===29?4:n===28?3:0,raw:this.strikePower()*v/100});
    this.updateZones(start);
  }
  updateZones(now){
    if(!this.zones.length&&!this.slowed.size)return;
    const slowed=new Set(),targets=new Set(this.g.enemies??this.c.candidates());
    for(const z of this.zones){
      const pulses=z.left&&now+1e-8>=z.next;
      if(!pulses&&z.n!==28&&z.n!==24)continue;
      const inside=[];
      for(const m of targets)if(this.inside(z,m)){
        if(z.end>now&&(z.n===28||z.n===24))slowed.add(m);
        if(pulses)inside.push(m);
      }
      while(z.left&&now+1e-8>=z.next){
        for(const m of inside)if(alive(m)&&m.hp>0)this.deal(m,z.n,"hit",z.raw);
        z.next+=z.n===29?.75:1;z.left--;
      }
    }
    for(const [m,d] of this.slowed)if(!slowed.has(m)||!alive(m)||m.speedMult!==d.applied){
      if(m.speedMult===d.applied)m.speedMult=d.before;
      this.slowed.delete(m);
    }
    for(const m of slowed)if(alive(m)&&!this.slowed.has(m)&&Number.isFinite(m.speedMult)){
      const before=m.speedMult;m.speedMult=before*.9;this.slowed.set(m,{before,applied:m.speedMult});
    }
    this.zones=this.zones.filter(z=>z.end>now);
  }
  updateStatuses(now){
    this.updateZones(now);
    const g=this.g;
    // Process missed ground pulses in order, advancing existing dots first.
    while(this.fields.length){
      let due=Infinity;
      for(const f of this.fields)if(f.left)due=Math.min(due,f.next);
      if(due>now+1e-8)break;
      this.advanceDots(due);
      this.pulseFields(due);
    }
    this.advanceDots(now);
  }
  advanceDots(now){
    for(const [m,s] of this.shocks)if(!alive(m)||s.until<=now)this.shocks.delete(m);
    for(const [kind,map] of [["bleed",this.dots],["ignite",this.burns]]){
      for(const [m,d] of map){
        if(!alive(m)||m.hp<=0){map.delete(m);continue}
        if(kind==="bleed"){
          d.moving=distance(d,m)>.001;d.x=m.x;d.y=m.y;
        }
        while(d.next<=now+1e-8&&d.next<=d.until+1e-8&&alive(m)&&m.hp>0){
          this.deal(m,d.n,kind,d.rate*(d.moving?1.5:1));d.next++;
        }
        if(now>=d.until||!alive(m)||m.hp<=0)map.delete(m);
      }
    }
  }
  pulseFields(now){
    const g=this.g;
    for(const f of this.fields){
      while(f.left&&f.next<=now+1e-8){
        for(const m of new Set(this.c.candidates())){
          if(!alive(m)||m.hp<=0||distance(f,m)>f.r+(m.def.radius||0)||!g.walk.lineClear(f.x,f.y,m.x,m.y))continue;
          if(this.deal(m,10,"ground",f.raw)&&alive(m)&&m.hp>0)this.rollIgnite(m,10,f.raw,f.next);
        }
        f.next+=.5;f.left--;
      }
    }
    this.fields=this.fields.filter(f=>f.left);
  }
  hit(n,m,pct,count=1){
    const g=this.g;
    if(!alive(m))return;
    this.fxSkill=n;const strike=()=>this.fx(g.player,m,({8:"#ff9346",9:"#80e8ff",10:"#ff6638",24:"#80e8ff",25:"#b6baff",26:"#b6baff",16:"#fff4ae"})[n]??["#ffd082","#a5ffba","#68dcff","#de96ff","#fff7ac","#ffbd84"][this.j]);
    const hpBefore=m.hp,raw=damageParts(n,this.rank(n),this.strikePower()+(n===30?.1*g.loadout.shieldDef:0),pct).raw;
    for(let i=0;i<count&&alive(m);i++)this.deal(m,n,"hit",raw);
    if(!(m.hp<hpBefore||m.dead))return;
    if(alive(m)&&m.hp>0){
      if(n===5)this.applyDot(m,n,"bleed",raw,g.time);
      if(n===8||n===10)this.rollIgnite(m,n,raw,g.time);
      if(n===25&&(g.noahRandom??Math.random)()<.1+(g.stats.noahElementChance||0)){
        const value=shockEffect(hpBefore-m.hp,m.def.boss?m.def.shockThreshold:m.maxHp);
        if(value&&value>=(this.shocks.get(m)?.value??0))this.shocks.set(m,{value,until:g.time+2});
      }
    }
    strike();
    const sound=n===0?"ef_bash":n>=4&&n<=7?"hit_arrow":n===8||n===10?"ef_firehit":n===9||n===24?"ef_icearrow1":n>=25?"ef_hit2":n>=20?"hit_fist4":n===16?"ef_hit2":"hit_sword";
    if(g.time>=(this.audioAt??-1)+.08||this.lastSound!==sound){
      this.audioAt=g.time;this.lastSound=sound;this.c.hitAudio?.(sound);
    }
    if(g.time>=(this.lastImpact??-1)+.15){this.lastImpact=g.time;g.shake?.(.055,[0,10,20].includes(n)?2.2:1.2)}
  }
  areaFactor(){return (this.g.stats.areaMult||1)+(this.c.shrines?.active("擴張")?this.c.shrines.cfg.area:0)}
  areaRadius(n){return skillAreaRadius(n,this.c.size,this.rank(n),this.areaFactor())}
  thunderPulse(){
    const g=this.g,p=g.player,c=this.c,{radius,lightning}=c.shrines.cfg;
    const r=radius*c.size*Math.sqrt(this.areaFactor());
    const targets=new Set(g.enemies.filter(m=>alive(m)&&m.hp>0&&!(m.hiddenUntil>g.time)&&
      distance(p,m)<=r+(m.def?.radius||0)&&(!g.walk||g.walk.lineClear(p.x,p.y,m.x,m.y))));
    const {host}=damageParts(26,1,0,0,g.stats,"hit",lightning);
    this.fx(p,p,"#b6baff",r,26);
    for(const m of targets){
      if(!alive(m)||m.hp<=0)continue;
      g.damageEnemy(m,host,{src:"noah_shrine_lightning",part:"雷霆祭壇",noahElement:"lightning",fromX:p.x,fromY:p.y});
      this.fx(p,m,"#b6baff",0,25);
    }
  }
  area(o,r,fn,color="#ffce76"){
    const g=this.g; // r is already the final damage radius; no second scaling.
    if(this.fxSkill!==1&&this.fxSkill!==6&&this.fxSkill!==30)this.fx(o,o,color,r);
    const targets=this.c.candidates().filter(m=>distance(o,m)<=r+(m.def.radius||0)&&g.walk.lineClear(o.x,o.y,m.x,m.y));
    for(const m of new Set(targets))fn(m);
  }
  needsBow(){
    const loadout=this.g.loadout;
    return this.j===1&&(!!loadout.missingWeapon||loadout.weapon?.wtype!=="활");
  }
  moveRange(n){
    // Directional charge uses the new four-cell reach. Preserve live retreat distance.
    return this.c.size*(n===27?3+this.rank(n):n===2?4:n===7?4:0);
  }
  charge(from,to){
    const g=this.g,d=distance(from,to);
    if(!d)return;
    const dx=(to.x-from.x)/d,dy=(to.y-from.y)/d;
    this.chargeUntil=g.time+2;
    for(const m of new Set(this.c.candidates())){
      const x=m.x-from.x,y=m.y-from.y,r=m.def.radius||0,a=x*dx+y*dy;
      if(a>=-r&&a<=d+r&&Math.abs(x*dy-y*dx)<=.75*this.c.size+r&&g.walk.lineClear(from.x,from.y,m.x,m.y))this.hit(2,m,this.value(2));
    }
  }
  clearMove(n,dest){
    const {player:p,bounds:b,walk:w}=this.g;
    if(!Number.isFinite(dest?.x)||!Number.isFinite(dest?.y)||!w?.lineClear)return false;
    const d=distance(p,dest),{x,y}=dest;
    if(d<.001||d>this.moveRange(n)+1e-6)return false;
    if(b&&(x<b.x0||y<b.y0||x>b.x1||y>b.y1))return false;
    if(!w.lineClear(p.x,p.y,x,y)||w.walkable&&!w.walkable(x,y))return false;
    const end=w.resolveSwept?.(p.x,p.y,x,y)??w.resolve?.(p.x,p.y,x,y);
    return !end||Math.hypot(end[0]-x,end[1]-y)<.001;
  }
  cast(n,automatic=false,dest=null){
    const g=this.g,c=this.c,p=g.player,u=c.size,now=g.time;
    const fail=msg=>{if(!automatic)this.notice(msg);return false};
    if(!this.skills.some(s=>s.n===n)||g.state!=="playing"||p.dead||g.timeStopUntil>now)return false;
    if(!this.rank(n))return fail("尚未習得此技能");
    if([2,7,27].includes(n)&&g.canUseRunWeapon?.(this.skills[skillSlot(n)])===false)return fail("目前無法施放位移技能");
    if(this.spin){if(n===1&&!automatic){this.spin=false;this.sync();return true}return fail("先按旋風斬停轉")}
    if(n===30&&(!g.loadout.shield||!Number.isFinite(g.loadout.shieldDef)))return fail("盾擊需裝備盾牌");
    if(this.needsBow())return fail("請先裝備弓");
    if(g.loadout.missingWeapon)return fail("請先裝備武器");
    if(this.left(n)>0||this.casts.some(q=>q.n===n))return fail("冷卻中");
    if(this.mp<this.cost(n))return fail("MP 不足");
    if(n===27||dest){
      if(![2,7,27].includes(n)||g.hp<=0||automatic&&c.readyMovement()?.n!==n)return false;
      if(!this.clearMove(n,dest))return fail("請選擇範圍內且無障礙的地面");
      const from=point(p),dir=n===7?-1:1;
      p.facingX=dir*(dest.x-p.x);p.facingY=dir*(dest.y-p.y);
      this.mp-=this.cost(n);this.ready.set(n,now+cooldown[n]*Math.max(.2,1/(1+Math.max(0,g.stats.haste||0))));
      c.cancelMelee?.();c.manualMove=false;c.approach=c.escape=c.kitePath=g.movePath=null;
      if(n===7&&!automatic&&alive(c.target)&&distance(p,c.target)<=this.reach()+(c.target.def.radius||0)&&g.inView(c.target.x,c.target.y)&&g.walk.lineClear(p.x,p.y,c.target.x,c.target.y))this.hit(n,c.target,this.value(n));
      p.x=dest.x;p.y=dest.y;
      if(n===2)this.charge(from,p);
      this.fx(from,p,n===27?"#9af5ff":"#fff5a2",0,n);this.effects.at(-1).travel=true;
      this.notice(this.skills[skillSlot(n)].name);this.sync();return true;
    }
    const reach=this.reach();
    const range=[reach,0,u*4,0,reach,reach,6*u,reach,9*u,8*u,8*u,0,0,reach,reach,0,8*u,0,0,0,reach,4*u,0,0,8*u,9*u,8*u,0,6*u,8*u,n===30?this.areaRadius(30):0,0,0][n];
    if(range&&!alive(c.target))c.cycle();
    const t=c.target;
    if(range){
      if(!alive(t)||!g.inView(t.x,t.y))return fail("請先選敵");
      if(!automatic&&!c.auto&&[0,2,13,14,20,21,30].includes(n)&&(distance(p,t)>range+(t.def.radius||0)||!g.walk.lineClear(p.x,p.y,t.x,t.y)))return c.walkMelee(n,range+(t.def.radius||0));
      if(distance(p,t)>range+(t.def.radius||0))return fail("距離太遠，請靠近");
      if(!g.walk.lineClear(p.x,p.y,t.x,t.y))return fail("前方有障礙");
      if(n===2&&distance(p,t)<2*u)return fail("太近，改用重擊");
      p.facingX=t.x-p.x;p.facingY=t.y-p.y;
    }
    const ground=t&&point(t),hidden=this.hide>now;
    if(n!==12)this.reveal();
    this.mp-=this.cost(n);this.ready.set(n,now+cooldown[n]*Math.max(.2,1/(1+Math.max(0,g.stats.haste||0))));
    const delay=(castBase[n]||0)*(1-(g.stats.noahCastReduction||0))/(1+Math.max(0,g.stats.castHaste||0))/(c.shrines?.active("狂暴")?1+c.shrines.cfg.cast:1);
    if(this.j===2||this.j===4)p.cast();else p.attack();
    this.notice(this.skills[skillSlot(n)].name);
    const v=this.value(n);
    const fire=()=>{
      this.fxSkill=n;
      const hit=(m,v,k)=>this.hit(n,m,v,k),d=t?Math.max(1,distance(p,t)):1;
      switch(n){
        case 0:hit(t,v);break;
        case 30:{
          const radius=this.areaRadius(n),half=145*Math.PI/360;
          const angle=Math.atan2(t.y-p.y,t.x-p.x),dx=Math.cos(angle),dy=Math.sin(angle);
          this.fx(p,t,"#ffdb8a");Object.assign(this.effects.at(-1),{fan:radius,half});
          this.area(p,radius,m=>{
            const x=m.x-p.x,y=m.y-p.y,forward=x*dx+y*dy,side=Math.abs(x*dy-y*dx);
            const edge=forward*Math.cos(half)+side*Math.sin(half);
            const gap=edge<0?Math.hypot(x,y):side*Math.cos(half)-forward*Math.sin(half);
            if(gap<=(m.def.radius||0))hit(m,v);
          });break;
        }
        case 31:this.calm={next:now+1,left:5};this.fx(p,p,"#8bffbb",u);break;
        case 32:this.swift=now+20;this.fx(p,p,"#b4ffde",u);break;
        case 1:this.spinStart=now;this.spinVisualInterval=1;this.autoSpin=automatic;this.spin=true;this.paid=now+1;this.next=now;c.repeatBasic=false;c.queue.clear();break;
        case 2:case 21:{
          const from=point(p);
          const f=Math.max(0,1-u/d);this.step(p.x+(t.x-p.x)*f,p.y+(t.y-p.y)*f);
          if(n===2)this.charge(from,t);else if(distance(p,t)<=reach+t.def.radius)hit(t,v);break;
        }
        case 3:this.guard=now+5;this.fx(p,p,"#a3d9ff",u);break;
        case 4:hit(t,v,2);break;
        case 5:hit(t,v);break;
        case 6:{
          // Test a monster's entire collision disk against the 120-degree cone.
          const dx=(t.x-p.x)/d,dy=(t.y-p.y)/d;
          const r=this.areaRadius(n);
          this.fx(p,t,"#59ffc1");this.effects.at(-1).fan=r;
          this.area(p,r,m=>{
            const x=m.x-p.x,y=m.y-p.y,forward=x*dx+y*dy,side=Math.abs(x*dy-y*dx);
            if(m===t||forward>=0&&side*.5-forward*Math.sqrt(.75)<=(m.def.radius||0))hit(m,v);
          },"#a5ffba");break;
        }
        case 7:hit(t,v);this.step(p.x+4*u*(p.x-t.x)/d,p.y+4*u*(p.y-t.y)/d);break;
        case 25:case 8:if(alive(t))hit(t,v);break;
        case 9:hit(t,v);break;
        case 28:case 29:this.placeZone(n,ground,v);break;
        case 24:case 26:case 10:
          if(n===10)this.fields.push({...point(ground),r:this.areaRadius(n),raw:this.strikePower()*v/100*.3,next:g.time+.5,left:6});
          this.area(ground,this.areaRadius(n),m=>hit(m,v),runeStyle(school[n],n).tint);
          if(n!==10)this.placeZone(n,ground,v);break;
        case 11:this.wardStart=now;this.ward=now+interpolate(20,180,this.rank(11));this.fx(p,p,"#88deff",u);break;
        case 12:this.hide=now+v;g.hiddenUntil=Math.max(g.hiddenUntil||0,this.hide);c.repeatBasic=false;c.queue.clear();this.fx(p,p,"#ce86ff",u);break;
        case 13:hit(t,hidden?v*1.5:v);break;
        case 14:hit(t,v,2);break;
        case 15:this.area(p,this.areaRadius(n),m=>hit(m,v),"#ce86ff");break;
        case 16:this.area(ground,this.areaRadius(n),m=>hit(m,m===t?v:v/2),"#fff5aa");break;
        case 17:case 18:g.healPlayer(g.stats.healingPower*v/100*(1+g.stats.healBonus)*(this.bless>g.time?1+this.value(19)/100:1));this.fx(p,p,"#91ffb8",u*(n===17?1:4));break;
        case 19:this.bless=now+20;this.fx(p,p,"#fff8ab",u);break;
        case 20:hit(t,v,3);break;
        case 22:this.area(p,this.areaRadius(n),m=>hit(m,v));break;
        case 23:this.rush=now+5;this.fx(p,p,"#ff9466",u);break;
      }
      this.sync();
    };
    if(delay){const q={n,start:now,end:now+delay,fire,ground,target:t,progress:0,done:false};
      this.casts.push(q);
      if(c.castBar&&Array.isArray(g.casts)&&g.addFx){
        g.casts.push(q);
        g.addFx(c.castBar(g,q));q.native=true;
      }try{castColumn(g,u,n,delay)}catch(error){console.warn("cast column unavailable",error)}}else fire();
    return true;
  }

  tick(){
    const g=this.g,c=this.c,now=g.time,p=g.player,u=c.size;
    if(p.dead){this.zones=[];this.updateZones(now);return}
    if(now<=this.last||g.state!=="playing")return;
    const dt=Math.min(.25,now-this.last);this.last=now;
    while(this.calm?.left&&now>=this.calm.next){
      this.calm.next++;this.calm.left--;
      g.healPlayer(this.value(31));
    }
    this.autoDrink();
    this.mp=Math.min(this.max,this.mp+(this.spin?0:dt)*this.mpPerSec);
    this.updateStatuses(now);
    this.casts=this.casts.filter(q=>{
      q.progress=clamp((now-q.start)/(q.end-q.start),0,1);
      if(groundSpells.has(q.n)&&alive(q.target)&&distance(p,q.target)<=8*u+(q.target.def.radius||0)&&g.walk.lineClear(p.x,p.y,q.target.x,q.target.y))Object.assign(q.ground,point(q.target));
      if(q.end>now)return true;
      q.done=true;
      if(q.native){const at=g.casts.indexOf(q);if(at>=0)g.casts.splice(at,1)}
      q.fire();return false
    });
    if(this.spin&&this.autoSpin&&!c.enabled(this.skills[1].id))this.spin=false;
    if(this.spin){
      if(c.auto&&(!alive(c.target)||distance(p,c.target)>3*u))this.spin=false;
      if(now>=this.paid){if(this.mp<this.cost(1))this.spin=false;else{this.mp-=this.cost(1);this.paid+=1}}
      if(this.spin&&now>=this.next){
        const basic=g.weapons.find(w=>w.id===g.basicAttack);
        const interval=clamp((basic?.finalCooldown?.(g)||basic?.cdTotal||1)/(c.shrines?.active("狂暴")?1+c.shrines.cfg.attack:1),.12,2);
        this.next=now+interval;this.spinVisualInterval=interval;
        this.fxSkill=1;p.attack();this.area(p,this.areaRadius(1),m=>this.hit(1,m,this.value(1)));
      }
    }
    this.sync();
    if(!c.auto||c.aimMove!=null||c.manualMove||c.dodging||this.spin||!alive(c.target)||this.needsBow())return;
    const close=distance(p,c.target)<2.2*u;
    for(const i of [[5,3,4,2,0,1],[6,4,5,1,2,0,3],[2,4,6,0,1,5,3],[0,1,2,3],[3,1,2,0],[3,1,0,2]][this.j]){
      if(!this.skills[i])continue;
      const n=this.skills[i].n;
      if(!this.rank(n)||!c.enabled(this.skills[i].id))continue;
      const opts=c.config.pages[c.config.active].automation;
      if(opts?.movement===this.skills[i].id&&(opts.moveNear||opts.moveRed))continue;
      if((n===31&&g.hp>=g.stats.maxHp)||([1,15,22].includes(n)&&!close)||(n===7&&!close)||(n===12&&this.left(13))||
        (this.hide>now&&n!==13)||(n===19&&this.bless>now)||([17,18].includes(n)&&g.hp>=g.stats.maxHp*.75))continue;
      if(this.cast(n,true))break;
    }
  }
}

// A single original, transparent cylindrical band, shared across all casts.
let castingSilk;

// Only visual presentation; gameplay tags and time remain unchanged.
export function paintElement(ctx,n,a,b,scale,k,shape){
  if(k>=1)return;
  const ice=n===24,tint=ice?"#63deff":"#a69aff";
  ctx.save();ctx.globalCompositeOperation="lighter";ctx.globalAlpha=1-k;
  ctx.shadowColor=tint;ctx.shadowBlur=scale*.24;ctx.lineJoin="round";
  const line=points=>{
    ctx.beginPath();ctx.moveTo(points[0].x,points[0].y);
    for(const p of points.slice(1))ctx.lineTo(p.x,p.y);
    ctx.lineWidth=scale*.115;ctx.strokeStyle=tint;ctx.stroke();
    ctx.lineWidth=Math.max(1,scale*.04);ctx.strokeStyle="#f6ffff";ctx.stroke();
  };
  const count=shape?(ice?12:7):1;
  for(let i=0;i<count;i++){
    const edge=shape?.points[Math.floor(i*shape.points.length/count)];
    const spread=(.3+.55*(i%3)/2)*Math.min(1,.4+3*k);
    const end=edge?{x:b.x+(edge.x-b.x)*spread,y:b.y+(edge.y-b.y)*spread}:b;
    if(ice){
      const w=scale*(.1+.14*k),h=scale*(.35+.8*Math.sin(Math.PI*k));
      line([{x:end.x-w,y:end.y},{x:end.x+w,y:end.y-h},{x:end.x+w,y:end.y},{x:end.x-w,y:end.y}]);
    }else{
      const start=n===25?a:{x:end.x+scale*.5,y:end.y-scale*(2+i%3)};
      line(Array.from({length:10},(_,j)=>{
        const f=j/9,bend=j&&j<9?scale*.28*Math.sin(71*j+32*k+5*i):0;
        return {x:start.x+(end.x-start.x)*f+bend,y:start.y+(end.y-start.y)*f-bend*.6};
      }));
    }
  }
  ctx.restore();
}
export function runeStyle(element,n){
 element=school[n]??element;
 const dye=({fire:"amber",water:"frost",ice:"frost",wind:"mint",holy:"sun",light:"sun",earth:"sand",poison:"leaf",dark:"violet",lightning:"storm"})[element]??([17,18].includes(n)?"mint":"violet");
 const [tint,ink,color]={
  amber:["#ff8449","#a43225",[1,.32,.12]],frost:["#87dfff","#2356a9",[.27,.66,1]],
  mint:["#65ffc1","#106956",[.25,1,.68]],sun:["#ffdb76","#92610b",[1,.82,.32]],
  violet:["#dba4ff","#602698",[.67,.31,1]],sand:["#e6ae79","#7d4628",[.85,.53,.25]],
  leaf:["#a4ed4c","#47792a",[.58,.95,.19]],storm:["#b6baff","#4243ae",[.55,.56,1]]
 }[dye];return {dye,tint,ink,color}
}
function bladeTrail(ctx,center,radius,elapsed){
  // Sweep a tapered blade in a tilted 3D plane, then project to the HUD.
  const t=elapsed*13.2,tilt=.45*Math.sin(elapsed*4),ct=Math.cos(tilt),st=Math.sin(tilt);
  ctx.save();ctx.translate(center.x,center.y);ctx.scale(radius,radius);
  function point(a,r,h){
    const x=r*Math.cos(a),y=r*Math.sin(a),z=y*st+h*ct,d=y*ct-h*st;
    const w=1/(1-.15*(d*.83+z*.56));
    ctx.lineTo(x*w,(d*.56-z*.83-.13)*w);
  }
  function strip(inner,outer,arc,color,alpha){
    ctx.beginPath();
    for(let i=0;i<=32;i++){const u=i/32;point(t-u*arc,outer-.16*u,.035*Math.sin(5*u))}
    for(let i=32;i>=0;i--){const u=i/32;point(t-u*arc,outer-.16*u-(outer-inner)*(1-u)**1.6,-.03*(1-u))}
    ctx.closePath();ctx.globalAlpha=alpha;ctx.fillStyle=color;ctx.fill()
  }
  strip(.26,1,3.8,"#2765d6",.24);strip(.58,1,3.3,"#48bcff",.46);strip(.91,1,3,"#bafaff",.92);
  for(let i=7;i>=0;i--){
    const a=t-i*.21;
    ctx.globalAlpha=i?.38*(1-i/8):1;
    ctx.beginPath();point(a,.13,0);point(a-.09,.62,.06);point(a,1,.025);point(a+.095,.58,-.055);point(a,.13,0);
    ctx.fillStyle=i?"#89e7ff":"#ffffff";ctx.fill();
    if(!i){ctx.beginPath();point(a,.13,0);point(a,1,.025);point(a+.095,.58,-.055);ctx.fillStyle="#55acf8";ctx.fill();
      ctx.beginPath();point(a,.2,.15);point(a,.26,0);point(a,.2,-.15);point(a,.16,0);ctx.fillStyle="#ffd782";ctx.fill()}
  }
  ctx.restore()
}
function castColumn(g,unit,n,duration){
  if(!g.cylinder||typeof document==="undefined")return;
  if(!castingSilk){
    const canvas=document.createElement("canvas");canvas.width=512;canvas.height=256;
    const c=canvas.getContext("2d");
    const beam=c.createLinearGradient(0,256,0,0);
    beam.addColorStop(0,"#fff9");beam.addColorStop(.32,"#fff3");beam.addColorStop(1,"#fff0");
    c.fillStyle=beam;c.fillRect(0,0,512,256);
    for(let i=0;i<64;i++){
      const x=i*8,h=44+(i*53)%148;
      c.fillRect(x,256-h,i%4?1:3,h);
      if(i%4)continue;
      c.beginPath();c.moveTo(x,256-h-24);c.lineTo(x+4,256-h);c.lineTo(x,270-h);c.lineTo(x-4,256-h);c.closePath();c.fill();
    }
    c.strokeStyle="#fff";c.lineWidth=2;
    for(const k of [-1,1]){
      c.beginPath();for(let x=0;x<=512;x++)c.lineTo(x,218+k*12*Math.cos(x*Math.PI/32));c.stroke();
    }
    c.fillStyle="white";c.fillRect(0,246,512,3);c.fillRect(0,239,512,1);
    castingSilk={source:{resource:canvas}};
  }
  g.cylinder(g.player.x,g.player.y,{texture:castingSilk,bottom:1.32*unit,top:1.15*unit,height:3*unit,
    duration:duration*1000,alpha:.72,color:runeStyle(g.hitElem?.get("noah_lv1_"+n),n).color,rotate:true,follow:()=>g.player});
}


// PixelFX 0.3.1, MIT. Drawing is isolated from combat simulation and its RNG.
// Cache at most 8 live sequences; use game time, never advance on pause.
function pixelLayer(ctx){
 const bank=new Map();
 const ramps={
  blood:["#36081f","#941637","#ff2940","#ff9586","#fffadc"],
  sun:["#724911","#dfa425","#fff093","#fff"],
  sand:["#73391a","#c27333","#ffcc7a","#fff"],
  storm:["#333387","#7464ed","#adbaff","#fff"],
  leaf:["#234e25","#7bbc22","#bdfa59","#fff"],
  amber:["#551324","#ca431e","#ff922d","#ffe882","#ffffff"],
  mint:["#183058","#168779","#51ffa7","#fffade"],
  frost:["#18205b","#266ccc","#62daff","#ffffff"],
  violet:["#261046","#7644c0","#da93ff","#ffffff"]
 };
 return (id,anchor,phase,scale,mirror=false,dye="",alpha=1)=>{
   if(phase<0||phase>=1||scale<=0)return;
   const key=id+dye;
   let seq=bank.get(key);
   if(!seq){
     if(bank.size>=8)bank.delete(bank.keys().next().value);
     seq={fx:newPixelEffect(id,ramps[dye]),frames:new Map(),last:-1};bank.set(key,seq);
   }
   const n=id==="rune"?36:20, index=Math.floor(phase*n);
   const {w,h,x,y,duration}=seq.fx;
   let bitmap=seq.frames.get(index);
   if(!bitmap){
     if(index<seq.last)seq.fx=newPixelEffect(id,ramps[dye]);
     const bytes=seq.fx.render(duration*(index+.35)/n);
     bitmap=document.createElement("canvas");bitmap.width=w;bitmap.height=h;
     bitmap.getContext("2d").putImageData(new ImageData(bytes,w,h),0,0);
     seq.frames.set(index,bitmap);seq.last=index;
   }
   ctx.save();ctx.globalCompositeOperation="source-over";ctx.globalAlpha=alpha;
   ctx.imageSmoothingEnabled=false;ctx.translate(Math.round(anchor.x),Math.round(anchor.y));
   ctx.scale(mirror?-scale:scale,scale);ctx.drawImage(bitmap,-x,-y);ctx.restore();
 };
}

// VFX clocks use combat time. Draw once per live status, never one timer per particle.
export function paintNoahStatuses(ctx,kit,project,groundProject,scale,now){
  ctx.save();ctx.lineCap="round";
  function flame(x,y,r,phase){
    const sway=Math.sin(phase)*r*.38;
    ctx.beginPath();ctx.moveTo(x,y);
    ctx.bezierCurveTo(x-r,y-r*.35,x+sway,y-r,x+sway,y-1.8*r);
    ctx.bezierCurveTo(x+r*.7,y-r,x+r*.55,y,x,y);
    ctx.fill();
  }
  for(const z of kit.zones){
    const shape=projectSkillArea(groundProject,z,z.r);
    const tint=({24:"#85edff",26:"#c49aff",28:"#60f99e",29:"#ffe788"})[z.n];
    const t=now-z.start;
    ctx.save();paintSkillAreaOutline(ctx,shape,tint,.84);
    ctx.clip();ctx.fillStyle=tint+"36";ctx.fill();ctx.strokeStyle=tint;ctx.lineWidth=1.6;
    const pt=(x,y)=>groundProject({x:z.x+x*z.r,y:z.y+y*z.r});
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6,dx=Math.cos(a),dy=Math.sin(a);
      const at=(r,b=0)=>pt(r*dx-b*dy,r*dy+b*dx);
      const path=(...points)=>{ctx.beginPath();for(const q of points)ctx.lineTo(q.x,q.y);ctx.stroke()};
      ctx.globalAlpha=.74+.22*Math.cos(t*7+i);
      if(z.n===24){
        path(at(.06),at(.94));path(at(.47,-.14),at(.68),at(.47,.14));
      }else if(z.n===26){
        if(i%2)continue;
        const b=Math.sin(Math.floor(t*13)+i)*.19;
        path(at(.08),at(.32,b),at(.47,-b),at(.63,b),at(.94));
      }else if(z.n===28){
        path(at(.87,-.18),at(.58+.14*Math.cos(t*6)),at(.87,.18));
        path(at(.41),pt(.41*Math.cos(a+.524),.41*Math.sin(a+.524)));
      }else{
        const q=at(.25+(i*7%11)*.06),h=scale*Math.max(0,1-(t%.75)/.61);
        const x=q.x+h*.4,y=q.y-h;
        path({x,y},{x:x+scale*.2,y:y-scale*.5});
        path({x:x-3,y:y-6},{x,y},{x:x+6,y:y-3});
      }
    }
    ctx.restore();
  }
  for(const f of kit.fields){
    const shape=projectSkillArea(groundProject,f,f.r);
    paintSkillAreaOutline(ctx,shape,"#ffb545",.78);
    ctx.save();ctx.clip();
    ctx.fillStyle="rgba(255,90,10,.15)";ctx.fill();
    for(let i=0;i<18;i++){
      const a=i*2.4,r=f.r*Math.sqrt((i+.3)/18);
      const q=groundProject({x:f.x+r*Math.cos(a),y:f.y+r*Math.sin(a)});
      const z=(now*1.6+i*.317)%1;
      ctx.fillStyle=i%3?"#ff7622":"#ffe483";ctx.globalAlpha=.75*Math.sin(z*Math.PI);
      flame(q.x,q.y-z*scale*.2,scale*(.17+.17*z),now*7+i);
    }
    ctx.restore();
  }
  for(const [kind,map] of [["bleed",kit.dots],["ignite",kit.burns],["shock",kit.shocks]]){
    for(const [m,d] of map){
      if(!alive(m)||m.hp<=0||d.until<=now||m.hiddenUntil>now||!kit.g.inView(m.x,m.y))continue;
      const q=project(m),s=scale;
      ctx.save();ctx.translate(q.x,q.y);
      if(kind==="bleed"){
        const t=((now-d.from)/1.2)%1,beat=Math.exp(-80*(t-.12)**2)+.55*Math.exp(-140*(t-.34)**2);
        const foot=groundProject(m);
        ctx.scale(s,s);
        const y=(foot.y-q.y)/s;
        ctx.fillStyle="#a30a2360";ctx.beginPath();ctx.ellipse(0,y,.28+.17*t,.09,0,0,Math.PI*2);ctx.fill();
        ctx.strokeStyle="#da103d77";ctx.lineWidth=.035+.045*beat;
        ctx.beginPath();ctx.ellipse(0,0,.36+.08*beat,.6+.14*beat,0,0,Math.PI*2);ctx.stroke();
        for(let i=0;i<8;i++){
          const u=(t-i*.029)*1.65;
          if(u<0||u>1)continue;
          const x=(i%2?1:-1)*(.12+(.3+i*.046)*u);
          ctx.fillStyle=i%3?"#d61232":"#ff4850";
          ctx.beginPath();ctx.ellipse(x,-.14+(y+.14)*u-(1+i*.09)*u*(1-u),.042,.075,x,0,Math.PI*2);ctx.fill();
        }
        ctx.translate(0,-.95);ctx.scale(1+.22*beat,1+.22*beat);
        ctx.fillStyle="#fa2140";ctx.strokeStyle="#680921";ctx.lineWidth=.04;
        ctx.beginPath();ctx.moveTo(0,-.26);ctx.bezierCurveTo(.55,.35,-.55,.35,0,-.26);ctx.fill();ctx.stroke();
        ctx.fillStyle="#ffded1";ctx.beginPath();ctx.arc(-.065,.035,.04,0,Math.PI*2);ctx.fill();
      }else if(kind==="ignite"){
        for(let i=0;i<6;i++){
          const t=(now*1.75+i*.31)%1;
          ctx.globalAlpha=Math.sin(Math.PI*t);ctx.fillStyle=i%2?"#ff7821":"#ffdc50";
          flame(s*(.22+.27*Math.sin(i*3.7)),s*(.34-t*.6),s*(.19+.17*t),now*8+i);
        }
      }else{
        ctx.strokeStyle="#a9e9ff";ctx.lineWidth=2;ctx.beginPath();
        for(let i=0;i<8;i++)ctx.lineTo((i-4)*s*.14,-s*(.56+.18*Math.sin(i*4+now*29)));
        ctx.stroke();
      }
      ctx.restore();
    }
  }
  ctx.restore();
}
function mountFieldSkills(root,controller,pageOf){
  const kit=controller.kit,g=controller.game;
  if(!kit)return ()=>{};
  const potRow=line(root,"");potRow.className="noah-actions noah-pots";
  const pots=["hp","mp"].map(kind=>{
    const hp=kind==="hp",name=hp?"紅水":"藍水",b=combatButton(potRow,"",()=>kit.drink(kind));
    b.dataset.flask=kind;b.style.cssText="display:flex;align-items:center;gap:5px;min-height:42px;min-width:104px;padding:2px 7px;text-align:left;color:"+(hp?"#992e36":"#194789");
    const vial=document.createElement("span"),dim=new Image(),lit=new Image();
    vial.style.cssText="position:relative;display:inline-block;width:34px;height:34px;border-radius:50%;background:#23334d;box-shadow:inset 0 0 0 2px #71829a";
    for(const img of [dim,lit]){
      img.src=new URL("./assets/items/"+(hp?501:505)+".png",import.meta.url).href;
      img.alt="";img.draggable=false;img.style.cssText="position:absolute;inset:3px;width:28px;height:28px;image-rendering:pixelated;pointer-events:none";vial.append(img);
    }
    dim.style.filter="grayscale(1) brightness(.68)";
    lit.style.filter="brightness(1.26)";const ring=document.createElement("span");
    ring.style.cssText="position:absolute;inset:0;border:2px solid white;border-radius:50%;pointer-events:none";vial.append(ring);
    const caption=document.createElement("span"),label=document.createElement("b"),counter=document.createElement("small");
    counter.style.cssText="display:block;font-size:11px";caption.append(label,counter);b.append(vial,caption);
    let last=-1;
    return n=>{
      if(n===last)return;
      const count=Math.floor(n/10),progress=n===30?10:n%10;
      const mask="conic-gradient(#000 "+progress*10+"%,transparent 0)";
      for(const el of [lit,ring]){el.style.webkitMaskImage=mask;el.style.maskImage=mask}
      if(last>=0&&count>Math.floor(last/10))vial.animate?.([{filter:"brightness(2.4)"},{filter:"brightness(1)"}],{duration:430});
      last=n;b.dataset.count=String(count);label.textContent=name+" ×"+count;counter.textContent=n===30?"已充滿":progress+" / 10";
      b.title="回復上限 30% · 10 點一次 · 擊殺及 MVP 血線充能";b.setAttribute("aria-label",name+" 剩 "+count+" 次，"+counter.textContent);
    };
  });
  const meter=line(root,""),row=line(root,"");meter.className="noah-note pad-meter";row.className="noah-slots";
  if(kit.skills.length>4){row.style.overflowX="auto";row.style.maxWidth="90vw";row.style.touchAction="pan-x";row.style.justifyContent="flex-start"}
  const track=document.createElement("div");track.className="bar";track.id="noah-mp";
  const fill=line(track,""),mp=document.createElement("span");track.append(mp);
  document.querySelector("#basic-info .bar.hp").after(track);
  const buttons=kit.skills.map((s,i)=>{
    const b=combatButton(row,"",()=>controller.request(s.id));b.className="skill-slot";b.style.flexShrink="0";
    const label=document.createElement("span");label.textContent=s.name;
    b.append(icon(kit.j,i+4),label);
    const key=line(b,""),lvl=line(b,""+kit.rank(s.n)),shade=line(b,""),time=line(b,"");
    key.className="noah-key";lvl.className="lvl";shade.className="cd";time.className="cdt";
    b.setAttribute("aria-label",s.name);
    b.disabled=!kit.rank(s.n);
    b.title=b.disabled?s.name+" · 未習得":s.name+" · "+description(kit.j,i+4,kit.rank(s.n))+" · "+kit.cost(s.n)+" MP";
    return {b,key,shade,time}
  });
  const cv=document.createElement("canvas");
  cv.style.cssText="position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:4";
  cv.style.filter="saturate(1.28) contrast(1.09)";
  cv.className="noah-field-layer";document.body.append(cv);const ctx=cv.getContext("2d");
  const pixel=pixelLayer(ctx);
  const sprites=createParticleFX(kit.j);
  let frame;
  function draw(){
    frame=requestAnimationFrame(draw);
    if(cv.width!==innerWidth||cv.height!==innerHeight){cv.width=innerWidth;cv.height=innerHeight}
    ctx.clearRect(0,0,cv.width,cv.height);
    const now=g.time;
    kit.effects=kit.effects.filter(e=>now-e.start<sprites.duration(e));
    if(g.state!=="playing"||root.querySelector(".noah-loot:not([hidden]),.noah-tools:not([hidden])"))return;
    if(g.noahQuest===11&&!g.noahHerb||g.noahQuest===17&&!g.noahCrystal){
      const crystal=g.noahQuest===17;
      const wx=(crystal?278.5:87.5)*controller.size,wy=(crystal?60.5:112.5)*controller.size;
      if(g.inView(wx,wy)){
        const pt=g.screenPos(wx,wy,12);
        ctx.save();ctx.translate(pt.x*cv.width/g.app.screen.width,pt.y*cv.height/g.app.screen.height);
        ctx.fillStyle="#11372e";ctx.fillRect(-39,-39,78,22);
        ctx.font="bold 13px sans-serif";ctx.fillStyle="#ffe5a6";ctx.textAlign="center";ctx.fillText(crystal?"封印結晶":"任務藥草",0,-24);
        ctx.strokeStyle="#fff7ba";ctx.lineWidth=2;ctx.fillStyle="#8bed74";
        if(crystal){
          ctx.fillStyle="#b395ff";ctx.beginPath();ctx.moveTo(0,-18);ctx.lineTo(9,-9);ctx.lineTo(0,4);ctx.lineTo(-9,-9);ctx.closePath();ctx.fill();ctx.stroke();
        }else for(const a of [-.9,0,.9]){
          ctx.save();ctx.rotate(a);ctx.beginPath();ctx.ellipse(0,-6,3,7,0,0,2*Math.PI);ctx.fill();ctx.stroke();ctx.restore();
        }
        ctx.restore();
      }
    }
    if(!controller.shrines?.visible()&&controller.aimMove==null&&!kit.zones.length&&!kit.fields.length&&!kit.dots.size&&!kit.burns.size&&!kit.shocks.size&&!kit.effects.length&&!kit.casts.length&&!kit.spin&&kit.guard<=now&&kit.ward<=now&&kit.hide<=now&&kit.rush<=now&&kit.bless<=now)return;
    const project=(v,height=16)=>{const q=g.screenPos(v.x,v.y,height);return {x:q.x*cv.width/g.app.screen.width,y:q.y*cv.height/g.app.screen.height}};
    const groundProject=v=>project(v,0);
    controller.shrines?.draw(ctx,groundProject);
    const arc=(a,r,start,end,col,width=3,flat=.62)=>{
      ctx.beginPath();ctx.strokeStyle=col;ctx.lineWidth=width;ctx.ellipse(a.x,a.y,r,Math.max(1,r*flat),0,start,end);ctx.stroke()
    };
    const tau=Math.PI*2;
    const shard=(p,a,len,w,col)=>{
      ctx.save();ctx.translate(p.x,p.y);ctx.rotate(a);ctx.fillStyle=col;
      ctx.beginPath();ctx.moveTo(len,0);ctx.lineTo(0,w);ctx.lineTo(-len*.4,0);ctx.lineTo(0,-w);ctx.closePath();ctx.fill();ctx.restore()
    };
    function crescent(p,r,a,span,tint,flat,tilt=0){
      ctx.save();ctx.translate(p.x,p.y);ctx.rotate(tilt);ctx.scale(1,flat);ctx.rotate(a);
      for(const [width,col] of [[.24,tint+"66"],[.12,tint],[.045,"#fffdec"]]){
        ctx.fillStyle=col;ctx.beginPath();ctx.arc(0,0,r,0,span);
        for(let i=20;i>=0;i--){const v=i/20,rad=r*(1-width*Math.sin(v*Math.PI)*v*1.6);ctx.lineTo(rad*Math.cos(span*v),rad*Math.sin(span*v))}
        ctx.fill()
      }
      ctx.restore()
    }
    ctx.save();ctx.globalCompositeOperation="lighter";ctx.lineCap="round";
    const player=project(g.player);
    const pose=kit.spin||kit.guard>now||kit.ward>now?bodyPose(g.player,project):null;
    const scale=clamp(distance(player,project({x:g.player.x+controller.size,y:g.player.y})),13,50);
    paintNoahStatuses(ctx,kit,project,groundProject,scale,now);
    if(controller.aimMove!=null){
      const aim=projectSkillArea(groundProject,g.player,kit.moveRange(controller.aimMove));
      if(aim)paintSkillAreaOutline(ctx,aim,"#9af5ff",.7);
    }
    if(kit.spin){
      const worldRadius=kit.areaRadius(1),shape=projectSkillArea(groundProject,g.player,worldRadius);
      const radius=shape.radiusX;
      if(!sprites.draw(ctx,1,now-kit.spinStart,pose.waist,2*radius)){
        const shifted={...shape,center:pose.waist,points:shape.points.map(q=>({
          x:q.x+pose.waist.x-shape.center.x,y:q.y+pose.waist.y-shape.center.y}))};
        paintSkillChannel(ctx,shifted,now,{style:"original",start:kit.spinStart,interval:kit.spinVisualInterval});
      }
    }
    let guardPulse=0;
    for(const e of kit.effects){
      const a=project(e.a),b=project(e.b),n=e.n,k=clamp((now-e.start)/.56,0,1);
      const stateEnd=({3:kit.guard,11:kit.ward,12:kit.hide,19:kit.bless,23:kit.rush})[n];
      if(stateEnd!==undefined&&stateEnd<=now)continue;
      if(n===3){guardPulse=Math.max(guardPulse,(1-k)*(e.react?1:.6));continue}
      if(n===11&&sprites.has(11))continue;
      if(n===0&&sprites.draw(ctx,0,now-e.start,b,scale*3.75))continue;
      if(n===2&&(e.travel||sprites.has(2))){
        if(!e.travel)continue;
        if(paintCharge(ctx,sprites,a,b,scale,now-e.start))continue;
      }
      const fanAngle=e.fan?Math.atan2(e.b.y-e.a.y,e.b.x-e.a.x):null;
      const areaRadius=e.fan||([10,15,16,22,24,26].includes(n)?e.r:0);
      const shape=areaRadius?projectSkillArea(groundProject,e.a,areaRadius,fanAngle,e.half):null;
      if(shape)paintSkillAreaOutline(ctx,shape,e.color,.55*(1-k));
      const fanEnds=e.fan?Array.from({length:5},(_,i)=>{
        const a=fanAngle+(i-2)*(e.half??Math.PI/3)/2;
        return project({x:e.a.x+e.fan*Math.cos(a),y:e.a.y+e.fan*Math.sin(a)});
      }):[];
      if(n===27){
        ctx.save();ctx.globalAlpha=1-k;ctx.strokeStyle="#9af5ff";ctx.lineWidth=2;
        for(const [pos,t] of [[a,1-k],[b,k]]){
          ctx.beginPath();ctx.ellipse(pos.x,pos.y,scale*(.12+.38*t),scale*.8,0,0,Math.PI*2);ctx.stroke();
        }
        ctx.restore();
      }else if(n>=30){
        const fxId=n===30?6:n===31?17:23;
        paintSkillEffect(ctx,{...e,n:fxId},{a,b,player,scale,phase:k,shape,fanEnds,pixel});
      }else if(n>=24)paintElement(ctx,n,a,b,scale,k,shape);
      else paintSkillEffect(ctx,e,{a,b,player,scale,phase:k,shape,fanEnds,pixel});
    }
    for(const [n,end] of [[3,kit.guard],[11,kit.ward],[12,kit.hide],[19,kit.bless],[23,kit.rush]]){
      if(n===3&&end>now){paintSkillStatus(ctx,3,pose.center,pose.height*.5,now,{pulse:guardPulse});continue}
      if(n===11&&end>now&&sprites.draw(ctx,11,now-kit.wardStart,pose.center,pose.diameter,0,kit.mp<=0?.3:1))continue;
      if(end>now){
        const size=n===11?pose.height*.49:scale;
        const anchor=n===11?{x:pose.center.x,y:pose.center.y+size*.23}:player;
        paintSkillStatus(ctx,n,anchor,size,now,{opacity:n===11&&kit.mp<=0?.3:1});
      }
    }
    kit.casts.forEach((q,i)=>{
      const f=clamp((now-q.start)/(q.end-q.start),0,1),{tint,ink,dye}=runeStyle(g.hitElem?.get("noah_lv1_"+q.n),q.n);
      if(i===0){
        const center=g.screenPos(g.player.x,g.player.y,0),x=center.x*cv.width/g.app.screen.width,y=center.y*cv.height/g.app.screen.height;
        pixel("rune",{x,y},(now*.55)%1,scale/32*1.22,false,dye,.87);
        const r=scale*1.36,h=scale*2.75;
        ctx.save();ctx.globalCompositeOperation="source-over";
        const haze=ctx.createLinearGradient(0,y-h,0,y);
        haze.addColorStop(0,ink+"00");haze.addColorStop(1,ink+"55");
        ctx.fillStyle=haze;ctx.globalAlpha=.85;
        ctx.beginPath();ctx.ellipse(x,y,r,r*.49,0,0,tau);ctx.fill();
        arc({x,y},r,0,tau,ink,2.8,.49);arc({x,y},r,0,tau,tint,1.4,.49);
        for(let j=0;j<12;j++){
          const a=j*tau/12+now*2.4,c=Math.cos(a),s=Math.sin(a);
          const px=x+c*r,py=y+s*r*.49;
          ctx.globalAlpha=s>0?.86:.36;
          const t=(now*1.23+j*.38)%1,top={x:px,y:py-h*(.2+.8*t)};
          if(Math.abs(c)>.6){
            ctx.fillStyle=haze;ctx.fillRect(px-2,top.y,4,py-top.y);
            shard(top,Math.PI/2,7,2.6,ink);shard(top,Math.PI/2,5,1.7,tint);
          }
          shard({x:px,y:py},a,5,2,ink);shard({x:px,y:py},a,4,1,tint);
        }
        ctx.restore();
      }
      paintSkillCast(ctx,q.n,player,scale,f,now,tint);
      const loc=groundSpells.has(q.n)?project(q.ground):[8,25].includes(q.n)&&alive(q.target)?project(q.target):q.n===16?project(q.ground):null;
      if(loc){
        if(groundSpells.has(q.n)||q.n===16){
          const r=kit.areaRadius(q.n),shape=projectSkillArea(groundProject,q.ground,r);
          paintSkillAreaOutline(ctx,shape,tint,.85);
        }else{
          const r=scale*(1.45-.6*f);arc(loc,r,0,tau,tint,1);
          for(let j=0;j<4;j++)crescent(loc,r,now*3+j*tau/4,.84,tint,.62);
        }
      }
      if(q.native)return;
      const x=clamp(Math.round(player.x-49),3,cv.width-101),y=Math.max(3+19*(kit.casts.length-1),Math.round(player.y-79))-i*19;
      ctx.globalCompositeOperation="source-over";ctx.globalAlpha=.95;ctx.fillStyle="#14223be6";ctx.fillRect(x,y,98,17);
      ctx.fillStyle=tint;ctx.fillRect(x+2,y+13,94*f,3);
      ctx.font="bold 11px sans-serif";ctx.fillStyle="white";ctx.fillText(kit.skills[skillSlot(q.n)].name,x+5,y+11);ctx.fillText((q.end-now).toFixed(1)+"s",x+66,y+11);
      ctx.globalCompositeOperation="lighter";
    });
    ctx.restore();
  }
  draw();
  function refresh(){
    const now=g.time,page=pageOf();
    const buffs=[["防禦",kit.guard],["魔力衣",kit.ward],["祝禱",kit.bless],["疾拳",kit.rush],["潛行",kit.hide]].filter(([,end])=>end>now).map(([s,end])=>s+Math.ceil(end-now));
    fill.style.width=100*kit.mp/kit.max+"%";
    pots[0](kit.flasks.hp);pots[1](kit.flasks.mp);
    mp.textContent="MP "+Math.floor(kit.mp)+" / "+kit.max;
    if(controller.shrines)buffs.unshift(...controller.shrines.labels());
    meter.textContent=controller.aimMove!=null?"點選地面位移，再按技能取消":kit.needsBow()?"請先裝備弓":buffs.join(" ")+" "+(kit.until>now?kit.message:"");
    meter.hidden=!meter.textContent.trim();
    kit.skills.forEach((s,i)=>{
      const b=buttons[i],q=kit.casts.find(q=>q.n===s.n),left=kit.left(s.n);
      const key=Object.keys(page.bindings).find(k=>page.bindings[k]===s.id)??(!page.bindings["Digit"+(i+1)]?"Digit"+(i+1):"");
      if(!kit.rank(s.n)){b.b.style.opacity=".45";b.time.textContent="未學";return}
      b.key.textContent=key.replace(/^Digit|^Key/,"");
      b.time.textContent=s.n===1&&kit.spin?"停":q?q.end>now?(q.end-now).toFixed(1):"":left?left.toFixed(1):"";
      b.shade.style.setProperty("--p",String(left/(cooldown[s.n]||1)));
      b.b.classList.toggle("ready",!left&&!q&&!kit.needsBow());
      b.b.style.opacity=kit.needsBow()||kit.mp<kit.cost(s.n)?".58":"1";
    });
  }
  refresh();const timer=setInterval(refresh,100);
  return ()=>{clearInterval(timer);cancelAnimationFrame(frame);kit.detachDamage?.();kit.zones=[];kit.updateZones(g.time);track.remove();cv.remove()};
}

export function manaStats(j,r,int){
  const effective=Number.isFinite(int)?Math.max(0,int):0;
  if(j===2){
    const maxMp=Math.floor((300+15*effective+30*r[1])*(1+Math.floor(r[1]/2)/100));
    return {maxMp,mpPerSec:6+.5*effective+maxMp*.0015*r[2]};
  }
  return {maxMp:Math.floor(300+15*effective+(j===2?8*r[1]:j===4?6*r[3]:0)),
    mpPerSec:6+.5*effective+([2,4].includes(j)?r[2]:0)};
}
const castBase={24:2,25:1.5,9:.8,26:2,8:1,10:2,16:.8,17:1,18:1.5};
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

// SP belongs to one character and configuration. Never infer points from Base Lv.
export function jobPoints(ch){
  const level=v=>Number.isSafeInteger(v)&&v>0?v:0;
  // Promotion restarts at Job 1. Count that starting level only once.
  const total=level(ch.jobLevel)+Math.max(0,level(ch.standalonePromotion?.baseJobLevel)-1);
  return Number.isSafeInteger(total*3)?total*3:0;
}
const maxRanks=[10,10,5,20,20,20,10,10,20,10,5,10,20,20,20,10,20,10,5,10,20,20,20,10,20,10,10,5,10,20,20,20,20,10,5,10,20,20,20,10,20,10,10,5,20,10,20,10];
Object.assign(maxRanks,{6:20,7:20,14:20,15:20,18:10,19:15,23:20});
maxRanks.push(20,20,20,5,20,20,20,10,10,15,10,20,20,5);
mana.push(mana[10],mana[8],mana[10],20);
cooldown.push(cooldown[10],4,cooldown[10],15,4,8,2,20,30);
const rankKey=i=>"noah_rank_"+i;
// Existing free active ranks stay playable. New skills and passives cost SP from rank one.
const floorRank=(j,i)=>j===2||j<2&&i<4||rankId(j,i)>=54?0:1;
const spentRanks=(list,j)=>list.reduce((sum,r,i)=>sum+r-floorRank(j,i),0);
export function ranksFor(page,j,budget){
  const list=Array.from({length:rankCount(j)},(_,i)=>{
    const id=rankId(j,i),v=page?.levels?.[rankKey(id)];
    return Number.isSafeInteger(v)&&v>=1&&v<=maxRanks[id]?v:floorRank(j,i);
  });
  // Before v2 the first rank of these passives was free, including on serialized pages.
  if(j<2&&!page?.passiveV2){
    for(let i=0;i<(j===0?4:2);i++)list[i]=Math.max(0,list[i]-1);
  }
  // Old allocator serialized all eight free first ranks together.
  if(j===2&&!page?.paidRanks && list.slice(0,8).every(Boolean)) {
    for(let i=0;i<8;i++) list[i]--;
  }

  return spentRanks(list,j)<=budget?list:list.map((_,i)=>floorRank(j,i));
}
export function allocate(page,j,budget,i,delta){
  if(!Number.isSafeInteger(budget)||budget<1||!Number.isInteger(j)||j<0||j>5||![1,-1].includes(delta)||!Number.isInteger(i)||i<0||i>=rankCount(j))return null;
  const ranks=ranksFor(page,j,budget),k=rankId(j,i);
  if(delta===1&&spentRanks(ranks,j)>=budget)return null;
  if(ranks[i]+delta<floorRank(j,i)||ranks[i]+delta>maxRanks[k])return null;
  ranks[i]+=delta;
  return {...page,passiveV2:true,paidRanks:true,levels:{...page.levels,...Object.fromEntries(ranks.map((r,l)=>[rankKey(rankId(j,l)),r]))}};
}
const mpCurve={30:[15,65],31:[15,80],28:[15,65],29:[25,100],0:[15,65],1:[3,23],2:[15,65],3:[15,80],4:[15,65],5:[15,65],6:[20,80],7:[15,65],8:[20,80],9:[15,65],11:[10,80],25:[25,100]};
export const costAt=(n,l)=>baseCost(n,l)/2;
const baseCost=(n,l)=>n===32?Math.round(15+53*(l-1)/4):mpCurve[n]?interpolate(...mpCurve[n],l):n===27?15+5*l:mana[n]+(n===0?5:n===1?2:0)*Math.floor(l/2);
const amountAt=(n,l)=>n===30?105+10*(l-1):n===31?10+2*(l-1):n===32?4*l:n===28?55+5*(l-1):n===29?40+3*(l-1):spellCurve[n]?spellCurve[n][2]:n===11?interpolate(5,80,l):n===3?interpolate(15,100,l):n===27?0:n>=24?amountAt(n===25?8:10,l):[110,70,110,10,60,80,100,110,150,75,160,80,4,120,55,95,105,120,65,3,38,65,85,8][n]+(l-1)*[10,5,5,1,5,5,8,5,12,6,14,0,.5,10,5,7,9,10,5,.5,3,7,7,1][n];
export function description(j,i,l){
  if(fifth(j,i))return ["物防 +"+defFlat(l)+"、+"+Math.floor(l/4)+"%","迴避 +"+l+" 百分點","適用元素異常機率 +"+l+" 百分點"][j];
  if(i<4)return [
    "HP +"+hpFlat(l)+"、+"+Math.floor(l/2)+"%","避免暈眩 "+2*l+"%","每秒回復 "+2*l+" HP","物攻 +"+2*l,
    "物攻 +"+2*l,"攻速 +"+l+"%","額外命中 +"+l+" 百分點","暴擊 +"+l/2+" 百分點",
    "魔攻 +"+2*l,"MP 上限 +"+30*l+"、+"+Math.floor(l/2)+"%","每秒回復 "+(l*.15).toFixed(2)+"% 最大 MP","詠唱時間 −"+l+"%",
    "物攻 +"+2*l,"暴擊 +"+l/2+" 百分點","迴避 +"+l/2+" 百分點","潛行移速 +"+3*l+"%",
    "魔攻 +"+2*l,"治療效果 +"+l+"%","每秒回復 "+l+" MP","MP 上限 +"+6*l,
    "物攻 +"+2*l,"基礎 HP +"+8*l,"普攻速度 +"+l*1.5+"%","每秒回復 "+6*l+" HP"
  ][j*4+i];
  const n=activeId(j,i-4),v=amountAt(n,l);
  if(spellCurve[n])return ({8:"火",9:"冰",25:"雷"})[n]+"傷 "+(spellCurve[n][0]+(l-1)*spellCurve[n][1])+" + 魔攻 × "+v+"%"+(n===8?" · 10% 點燃，持續 3 秒":"");
  if(n===30)return "需盾牌 · 前方 145°、半徑 2.5 格 · (物攻 + 盾防 × 10%) × "+v+"%";
  if(n===31)return "每秒回復 "+v+" HP，共 5 秒";
  if(n===32)return "迴避 +"+2*l+" 百分點、移速 +"+v+"，持續 20 秒";
  if(n===28)return "投擲 6 格 · 半徑 2.5 格 · 每秒 "+v+"%，共 3 次，區內減速 10%";
  if(n===29)return "射程 8 格 · 半徑 3 格 · 3 秒內 4 次命中，每次 "+v+"%";
  if(n===24||n===26)return (n===24?"冰":"雷")+"傷 "+v+"% · 半徑 2.5 格 · 3 秒"+(n===24?"冰地減速 10%":"雷地承傷 +5%");
  if(n===27)return "方向輸入或點地瞬移 "+(3+l)+" 格內 · 不穿牆、不打斷詠唱";
  if(n>=24)return (n===24?"冰": "雷")+"屬性 "+v+"% · "+(n===25?"9 格":"半徑 2.5 格");
  return ["近戰重擊 "+v+"%","周身每段 "+v+"% · 範圍 "+Math.round(100+40*(l-1)/19)+"% · 移速 80%，再按停轉","突進最多 4 格 · 物防 +"+(4+l)+" 持續 2 秒 · "+v+"%","物防 +"+v+" · 5 秒",
    "雙箭各 "+v+"%","射擊 "+v+"% · 流血每秒 50%，持續 5 秒，移動中 ×1.5","前方扇形 "+v+"%","射擊 "+v+"% · 後撤 4 格",
    "火屬性 "+v+"% · 9 格","冰屬性 "+v+"% · 8 格","半徑 2.5 格 · 火 "+v+"% · 地面每半秒 30% 共 6 跳，初擊與每跳各 10% 點燃",interpolate(20,180,l)+" 秒內吸收 "+v+"%，每抵 1 點扣 1 MP",
    "潛行 "+v+" 秒，攻擊或受傷現形","斬擊 "+v+"% · 潛行 "+v*1.5+"%","雙擊各 "+v+"%","周身 2 格 · "+v+"%",
    "光 "+v+"% · 周圍減半","自身治療 "+v+"%（依治療力）","自身治療 "+v+"%（依治療力） · 隊友待接入","新技能攻擊與治療 +"+v+"% · 20 秒",
    "三拳各 "+v+"%","突進 4 格 · "+v+"%","周身 2 格 · "+v+"%","普攻速度 +"+v+"% · 5 秒"][n];
}
const colors=["#ff9947","#3dd7ae","#78b3ff","#cf89ff","#f7cb48","#ff7261"];
const marks=[
"M8 33L31 10L41 7L38 17L15 40ZM9 25L23 39M7 41L14 34",
"M6 20Q16 2 36 12Q49 19 33 29Q19 38 12 24Q10 16 28 17Q12 21 24 25Q38 21 31 16Q19 10 6 20ZM8 30Q25 46 42 24Q34 45 14 39Z",
"M4 19L24 19L24 10L44 24L24 38L24 29L4 29L13 24ZM6 10L19 14M6 38L19 34",
"M24 5L40 12L38 29L24 43L10 29L8 12ZM24 12V35M16 21H32",
"M6 29L21 14L17 10L33 6L29 22L25 18L10 33ZM15 39L30 24L26 20L42 16L38 32L34 28L19 43Z",
"M7 39L29 14L24 10L42 6L38 24L34 19L12 42ZM24 38Q24 33 30 27Q41 42 30 42Q24 42 24 38Z",
"M21 39L21 14H16L24 4L32 14H27V39ZM17 40L6 25L3 31L4 16L18 21L12 23L21 38ZM31 40L42 25L45 31L44 16L30 21L36 23L27 38Z",
"M4 24L18 10V19H32V29H18V38ZM30 9L43 24L30 39L36 24Z",
"M8 40Q3 29 18 20L38 7L30 19L44 15L31 32Q25 47 8 40ZM13 34L24 24L20 35Z",
"M24 3L33 21L24 45L15 21ZM24 3V45M5 24L16 21L8 13M43 24L32 21L40 13",
"M6 40L16 25L18 34L27 15L31 32L38 24L43 40ZM9 8L16 19M24 4V12M40 8L34 19",
"M24 4L42 16L37 35L24 43L10 35L6 16ZM24 10L33 22L24 35L15 22ZM6 16L15 22L10 35M42 16L33 22L37 35",
"M5 25Q24 7 43 25Q24 42 5 25ZM17 24Q24 11 31 24Q24 37 17 24ZM7 40L41 6",
"M5 33Q27 33 42 5Q37 30 12 41ZM26 9L28 16L36 18L28 20L26 27L24 20L16 18L24 16Z",
"M5 8L18 14L36 36L32 40L10 20ZM43 8L30 14L12 36L16 40L38 20ZM6 30L20 43M42 30L28 43",
"M25 6Q40 8 42 24L32 17L22 21ZM41 27Q36 43 20 42L29 33L27 22ZM17 41Q3 33 7 18L14 29L25 28ZM7 15Q16 2 30 7L19 13L20 24Z",
"M24 4L29 18L44 24L29 29L24 44L19 29L4 24L19 18ZM9 9L15 15M39 9L33 15M9 39L15 33M39 39L33 33",
"M18 6H30V18H42V30H30V42H18V30H6V18H18Z",
"M19 10H29V19H38V29H29V38H19V29H10V19H19ZM4 12L12 4M44 12L36 4M4 36L12 44M44 36L36 44",
"M8 20L16 30L24 14L32 30L40 20L36 37H12ZM15 8H33L39 12H9Z",
"M9 14L15 9L20 11L25 7L31 11L36 10L40 24L32 40H15L6 25L14 23ZM16 11L19 19M25 8L27 18M33 11L35 19",
"M6 12L28 12L40 21L36 34H18L10 26H23ZM4 20H13M6 36H26",
"M6 31Q20 42 42 14Q42 35 16 40ZM14 6L20 19L38 10L31 22L14 28L7 11Z",
"M24 4L10 25H22L15 44L40 17H27L35 4ZM4 14H12M34 33H44"
];
function icon(j,i){
 const n=activeId(j,i-4),color=n>=28?"#70edb2":n===27?"#94eaff":n>=24?runeStyle(school[n],n).tint:n===8?"#ff743d":n===9?"#53e7ff":n===10?"#ffb044":colors[j];
 const path=fifth(j,i)?"M24 3L44 12L39 34L24 45L9 34L4 12ZM22 12H26V22H35V26H26V36H22V26H13V22H22Z":i<4?["M24 41L7 23Q2 6 19 10L24 16L29 10Q46 6 41 23Z","M24 5L40 15L24 43L8 15ZM8 15H40M24 5V43","M24 5V42M6 24H42M11 11L37 37M37 11L11 37","M5 34L23 8L21 24L41 14L24 40L25 26Z"][i]:n===24?"M22 3H26V45H22ZM5 14L7 10L43 34L41 38ZM5 34L41 10L43 14L7 38Z":n===25?"M28 3L9 28H21L17 45L40 17H27Z":n===26?"M16 6L4 26H13L10 41L26 20H17ZM36 6L22 27H31L27 43L44 21H35Z":n===27?"M6 9H16L26 24L16 39H6L16 24ZM23 9H33L43 24L33 39H23L33 24Z":n===28?"M5 12L16 22L24 11L32 22L43 12L37 34H11ZM9 39H39V43H9Z":n===29?"M8 5H12V25H17L10 35L3 25H8ZM22 12H26V33H31L24 44L17 33H22ZM36 5H40V25H45L38 35L31 25H36Z":n===30?"M24 4L43 10L39 30L24 45L9 30L5 10ZM22 12H26V34H22ZM13 19H35V23H13Z":n===31?"M18 4H30V18H44V30H30V44H18V30H4V18H18Z":n===32?"M4 8L22 24L4 40H15L33 24L15 8ZM22 8L40 24L22 40H29L47 24L29 8Z":marks[n];
 const img=document.createElement("img");img.alt="";img.className="noah-glyph";
 img.src="data:image/svg+xml,"+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><defs><radialGradient id="a"><stop stop-color="'+color+'"/><stop offset="1" stop-color="#14254b"/></radialGradient><linearGradient id="b" x2="0" y2="1"><stop stop-color="white"/><stop offset="1" stop-color="'+color+'"/></linearGradient></defs><rect width="48" height="48" rx="9" fill="url(#a)"/><path d="'+path+'" fill="url(#b)" fill-rule="evenodd" stroke="#102147" stroke-width="3" stroke-linejoin="round"/><path d="'+path+'" fill="none" stroke="#fff" stroke-width="1.2" stroke-linejoin="round"/></svg>');
 return img;
}

export function bagStacks(hero){
 const q=quantities(hero.noahMaterials);
 return materials.filter(([id])=>q[id]).map(([id,name])=>({id,name,count:q[id]}));
}
export function stackCell({id,name,count}){
 const apple=id==="apple"?"#ed5548":"#93c82f";
 const shape=id==="jellopy"?'<path fill="#83ceff" d="M5 15 13 5 26 7 35 18 22 35 10 30Z"/><path fill="#e5faff" d="M5 15 20 12 26 7 13 5Z"/><path fill="#3892d8" d="M20 12 35 18 22 35Z"/>':
 id==="wing"?'<path fill="#fcfaff" d="M5 33Q3 9 34 4L29 12 35 10 24 20 31 18Q25 28 5 33Z"/><path fill="none" d="M5 33 26 12M12 26 24 22M16 22 18 13"/>':
 id==="mucus"?'<path fill="#7edeb1" d="M20 4Q24 15 32 22C39 39 2 39 7 23Q17 11 20 4Z"/><path fill="white" stroke="none" d="M12 25 18 17 16 26Z"/>':
 '<path fill="'+apple+'" d="M20 12C0 3 3 33 15 35L20 33 25 35C37 32 40 3 20 12Z"/><path fill="#81ba46" d="M20 12Q19 2 31 4Q30 10 20 10L17 4Z"/><circle cx="13" cy="17" r="3" fill="white" stroke="none"/>';
 return '<button type="button" class="item-cell" style="padding:1px;cursor:pointer" data-stack="'+id+'" title="'+name+' × '+count+'" aria-label="'+name+' × '+count+'"><svg width="88%" height="88%" viewBox="0 0 40 40" stroke="#294566" stroke-width="1.4" stroke-linejoin="round">'+shape+'</svg><span class="qty">'+count+'</span></button>';
}

export function noahOnlyConfig(saved,catalog){
 const config=normalizeSkills(saved),valid=new Set(catalog.map(s=>s.id));
 const ranks=new Set(catalog.length?Array.from({length:rankCount(catalog[0].n>>2)},(_,i)=>rankKey(rankId(catalog[0].n>>2,i))):[]);
 for(const p of config.pages){
   p.bindings=Object.fromEntries(Object.entries(p.bindings).filter(([,v])=>valid.has(v)));
   if(!valid.has(p.automation.movement))p.automation.movement=null;
   p.autoSkills=(p.autoSkills??[]).filter(id=>valid.has(id));
   p.bars=p.bars.map(b=>({...b,slots:b.slots.map(id=>valid.has(id)?id:null)}));
   p.levels=Object.fromEntries(Object.entries(p.levels).filter(([k])=>ranks.has(k)));
 }
 return config;
}

const systemDefaults={up:"",left:"",down:"",right:"",turnLeft:"",turnRight:"",target:"Tab",attack:"Space",stop:"KeyX"};
const systemLabels={up:"向上",left:"向左",down:"向下",right:"向右",turnLeft:"視角左轉",turnRight:"視角右轉",target:"選敵",attack:"普攻",stop:"脫戰"};
const inputKey="noah.controls.v1";
const optionsFor=(action)=>["",...Array.from("ADEFGHIJKLNOPQRSTUWYZ",c=>"Key"+c),"ArrowUp","ArrowLeft","ArrowDown","ArrowRight",...(systemDefaults[action]?[systemDefaults[action]]:[])];
const controls={...systemDefaults};
try{
 const saved=JSON.parse(localStorage.getItem(inputKey));
 for(const k in controls)if(optionsFor(k).includes(saved?.[k])&&(!saved[k]||!Object.values(controls).includes(saved[k])))controls[k]=saved[k];
}catch{}
const keyName=code=>({Space:"空白鍵",ArrowUp:"↑",ArrowDown:"↓",ArrowLeft:"←",ArrowRight:"→"}[code]||code.replace(/^Key/,"")||"未綁定");
export function held(keys,k){return !!controls[k]&&keys.has(controls[k].replace(/^Key/,"").toLowerCase())}
function persistControls(){
 try{localStorage.setItem(inputKey,JSON.stringify(controls));return true}catch{return false}
}
export function resetControls(){Object.assign(controls,systemDefaults);persistControls()}
export function showControls(host){
 const box=document.createElement("section");host.prepend(box);
 function draw(){
 box.replaceChildren();
 line(box,"系統快捷鍵　·　此瀏覽器").className="opt-keys-title";
 line(box,"預設用滑鼠移動與轉向。若與角色技能重複，戰鬥時優先施放技能。").className="muted";
 for(const k in controls){
 const row=document.createElement("label");row.className="opt-row";box.append(row);
 line(row,systemLabels[k]);const sel=document.createElement("select");sel.dataset.noahKey=k;sel.className="ro-btn small";row.append(sel);
 for(const code of optionsFor(k)){const opt=new Option(keyName(code),code);opt.disabled=!!code&&controls[k]!==code&&Object.values(controls).includes(code);sel.add(opt)}
 sel.value=controls[k];sel.onchange=()=>{controls[k]=sel.value;const ok=persistControls();draw();if(!ok)line(box,"瀏覽器無法儲存，僅本次有效。")};
 }
 }
 draw()
}

// Preserve the native stage table for previews, save compatibility and boss rewards.
// The training scheduler ignores boss slots and finishes on the original time limit.
export function timedScript(stage,mode){
  if(mode==="train")return {...stage,noahMode:mode,throne:false,gate:undefined,rare:undefined};
  if(mode==="boss")return {...stage,noahMode:mode,rare:undefined,gate:undefined,
    bosses:stage.bosses.map(slot=>({...slot,t:0,paired:false}))};
  return stage;
}

// The return transaction owns the final charge count. A suspended mission still
// uses the original snapshot, including its MP, HP, cooldowns and flask charges.
export function replenishTown(hero,kit){
  if(!hero)return;
  hero.noahFlasks={hp:30,mp:30};
  if(!kit)return;
  kit.cancelFlaskWrite?.();
  kit.onFlasks=null;
  kit.flasks={...hero.noahFlasks};
  kit.nextDrink={};
  kit.mp=kit.max;
  if(!kit.g.player.dead)kit.g.hp=kit.g.stats.maxHp;
}
export function progressLine(label,level,value,need,cap){
  const lv=Number.isSafeInteger(level)&&level>=0?level:1;
  const full=lv>=cap,goal=Math.max(1,Math.round(need)||1);
  const xp=Math.max(0,Math.min(goal,+(value||0).toPrecision(6)));
  const pct=full?100:100*xp/goal;
  const name=label==="Base"?"Base":"Job";
  return '<div class="nx-line nx-'+name+'" role="progressbar" aria-label="'+name+' Lv '+lv+'" aria-valuenow="'+(full?goal:xp)+'" aria-valuemax="'+goal+'" style="--nx:'+pct.toFixed(3)+'%"><b>'+name+' '+lv+'</b><span>'+(full?'MAX':xp+' / '+goal)+'</span></div>';
}

export function limitedGain(level,xp,amount,need,stop){
  if(!(level<stop&&amount>0&&Number.isFinite(amount)))return 0;
  let room=-xp;
  for(let lv=level;lv<stop&&room<amount;lv++)room+=need(lv);
  return Math.max(0,Math.min(amount,room));
}

// K inherits the existing test calibration, not a new balance decision.
export function noahFactor(target,attacker,element,extraArmor=0,K=1000){
 const groups=new Map(), physical=!element||element==="physical"||element==="neutral";
 for(const debuff of (physical?target.defBreaks:target.resistBreaks)??[]){
   if(debuff.element&&debuff.element!==element)continue;
   groups.set(debuff.group,Math.max(groups.get(debuff.group)||0,debuff.rate));
 }
 let keep=1;for(const rate of groups.values())keep*=Math.max(0,1-rate);
 if(physical){
   const raw=typeof target.def==="number"?target.def:target.physicalDef??0;
   const def=Math.max(0,raw+(target.armor??0)+extraArmor)*keep;
   return 1-Math.min(target.specialDefense?.8:.6,def/(def+K))+(attacker.physicalPen??0);
 }
 const res=(target.elementResist??0)+(target.resists?.[element]??0);
 return 1-Math.min(.75,res>=0?res*keep:res)+(attacker.elementPen??0)+(attacker.penByElement?.[element]??0)
}
