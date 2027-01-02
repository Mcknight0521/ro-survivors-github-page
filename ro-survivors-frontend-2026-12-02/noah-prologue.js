import {quests} from "./noah-atlas.js";
// State is per character. The completed prefix is the entitlement ledger;
// no currency, items or XP are credited by these transitions.
const states=[
 ["艾琳","登記","我是公會接待艾琳。先在旅人名冊上簽名吧。"],
 ["艾琳","領取委託簿","名冊上已經有你的名字了。這本委託簿請收好。"],
 ["艾琳","接受訓練","沿廣場往東走，找教官雷恩報到。"],
 ["雷恩","普攻練習","訓練示範 1/3 · 瞄準木樁，先以普攻試探。"],
 ["雷恩","技能練習","訓練示範 2/3 · 技能可獨立詠唱，移動時也能繼續出招。"],
 ["雷恩","試用藍水","訓練示範 3/3 · 藍水恢復 MP。示範不消耗你的藥水。"],
 ["雷恩","結束訓練","準備好了。接下來去翠野看看。"],
 ["雷恩","接取委託","穿過南門，擊退波利和瘋兔各一隻，從翠野北門安全回城。"],
 ["艾琳","出城討伐","從南門前往翠野。擊退波利與瘋兔，再從北門回來。"],
 ["艾琳","交付委託","我收到了你的巡查報告。藥師米菈也需要幫忙。"],
 ["米菈","接受採集","往翠野東南方走，找受污染的藥草。避開曼陀羅花，採集後從北門回來。"],
 ["米菈","出城採集","藥草生長在翠野 (87, 112)。採集後請安全回城。"],
 ["米菈","交付藥草","這些黑色斑點不太尋常。下一站是翠野深處。"],
 ["米菈","待開放","翠野深處尚未開放，委託進度已保留。"]
];
export const stations=[["艾琳","npc_kafra",164,55,"冒險者公會"],["雷恩","npc_knight",190,55,"訓練場"],["米菈","npc_petkeeper",164,66,"藥草工坊"]];
export function journal(hero){
 const data=hero.noahPrologue;
 const step=data==null?0:data.version===1&&Number.isInteger(data.step)&&states[data.step]?data.step:-1;
 if(step<0)return null;
 const done=[2,7,10,13].filter(n=>step>=n).length;
 const [npc,action,text]=states[step];
 return {step,done,npc,action,text,title:quests[done][0],inField:step===8||step===11,
 pending:Array.from({length:done},(_,i)=>i+1).filter(id=>!data?.claimed?.includes(id))};
}
function change(hero,j){
 return {...hero.noahPrologue,version:1,step:j.step+1};
}
export function talk(hero,npc,expected){
 const j=journal(hero);
 if(!j||j.step!==expected||j.npc!==npc||j.inField||j.done===4)return null;
 return change(hero,j);
}
export function retreat(hero,g,win,quit){
 if(win||!quit||!g.noahRoute||!g.noahGateReturn||g.noahTraining||g.player.dead)return false;
 const j=journal(hero);
 if(!j?.inField)return false;
 if(j.step===8?!(g.killsBy.get("poring")>0&&g.killsBy.get("lunatic")>0):!g.noahHerb)return false;
 hero.noahPrologue=change(hero,j);
 return true;
}
export function gather(g,size){
 if(!g.noahRoute||g.noahTraining||g.noahQuest!==11||g.state!=="playing"||g.player.dead||g.noahHerb)return false;
 if(!(Math.hypot(g.player.x/size-87.5,g.player.y/size-112.5)<=2))return false;
 g.noahHerb=true;g.noahMeadow.lastCheckpoint="";return true;
}
export function fieldPrompt(g,size){
 if(g.noahQuest===8){
  const list=["poring","lunatic"].map((id,i)=>["波利","瘋兔"][i]+(g.killsBy.get(id)>0?" ✓":" 0/1"));
  return list.join("　")+" · 北門回城";
 }
 if(g.noahQuest===11){
  if(g.noahHerb)return "藥草已採集 · 從北門安全回城";
  const x=87-Math.floor(g.player.x/size),y=112-Math.floor(g.player.y/size);
  return "藥草 (87,112) · "+(y>0?"南":y<0?"北":"")+(x>0?"東":x<0?"西":"")+" "+Math.round(Math.hypot(x,y))+" 格 · 靠近自動採集";
 }
 return "";
}
export function mountStory(lobby,size,read,write,dialog,valid){
 let busy=false;
 const npcs=new Map();
 function refresh(){
   const j=journal(read()??{});
   for(const [name,npc] of npcs)lobby.setNpcAlert(npc.id,name===j?.npc&&!j.inField&&j.done<4);
   if(lobby.storyButton)lobby.storyButton.textContent=j?"主線 "+(j.inField?"南門":j.npc):"主線";
 }
 function speak(name){
   if(busy||!valid())return;
   const hero=read(),j=hero&&journal(hero);
   if(!j)return dialog("主線","進度版本無法辨識，已保留原始資料。",[{label:"關閉"}]);
   const target=j.inField?"南門":j.npc;
   const body='<p>序章 00'+(j.done+1)+' · '+j.title+'</p><p>'+(name===j.npc?j.text:"下一站 · "+target)+'</p><small>已完成 '+j.done+' 件 · 待補領 '+j.pending.length+' 件</small>';
   const options=[{label:"關閉"}];
   if(talk(hero,name,j.step))options.push({label:j.action,primary:true,run:async()=>{
     if(busy||!valid())return;
     const current=read(),next=current&&talk(current,name,j.step);
     if(!next)return;
     busy=true;
     let ok=false;
     try{ok=await write(next)}catch{}finally{busy=false}
     if(!valid())return;
     refresh();
     if(!ok)return dialog("主線","未確認存檔，請先確認沒有暫存戰局及儲存空間足夠，再重新查看。",[{label:"確定"}]);
     if(next.step===2||next.step===7||next.step===10||next.step===13){
       const d=journal(read());
       dialog("委託完成",j.title+" · 已保留補領資格。<br>下一件："+d.title+" · "+d.npc+(d.done===4?"（待開放）":""),[{label:"確定"}]);
     }else speak(name);
   }});
   dialog(name,body,options);
 }
 for(const [name,sheet,x,y,place] of stations){
   const id="noah-story-"+x+"-"+y;
   lobby.addNpc(id,sheet,name+" · "+place,"交談",(x+.5)*size-lobby.center.x,(y+.5)*size-lobby.center.y,0,()=>{
     lobby.keys.clear();lobby.movePath=null;speak(name);
   });
   const npc=lobby.npcs.find(n=>n.id===id);
   if(!npc)continue;
   npcs.set(name,npc);
   npc.label.classList.add("town-service-name");
   npc.label.onclick=e=>{e.stopPropagation();if(valid())lobby.moveTo(npc.x,npc.y)};
 }
 return {refresh,go(){
   const hero=read(),j=hero&&journal(hero);
   if(!j)return speak("");
   if(j.inField)return speak(j.npc);
   const npc=npcs.get(j.npc);
   if(npc)lobby.moveTo(npc.x,npc.y);
 }};
}
