import {quests} from "./noah-atlas.js?v=2.7.47";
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
 ["米菈","追查足跡","沿翠野 (80,80) 的道路向東走。幼狼毛髮上也發現了黑色斑點，請取回附著的碎片。"],
 ["格蘭","前往翠野深處","擊退翠野深處的沙漠幼狼，帶回黑色碎片。"],
 ["格蘭","交付碎片","這不是普通的石頭。碎片上還沾著蟻穴的紅土。"],
 ["格蘭","調查蟻穴","從翠野深處的岔道 (202,80) 向北，轉東進蟻穴。調查 (278,60) 的結晶。"],
 ["格蘭","前往蟻穴","調查蟻穴內的結晶，穿過翠野北門回城。"],
 ["格蘭","交付調查紀錄","紅土底下的結晶刻著七道紋路。去圖書館找奧文，他讀得懂古代文字。"],
 ["格蘭","接受委託","把這張拓印交給奧文，請他查閱守護者的記錄。"],
 ["奧文","核對拓印","封印曾經隔絕污染，如今黑色紋路卻朝外蔓延。上次發現這種痕跡的地方，是河谷商道。"],
 ["奧文","完成序章","先去通知格蘭。走河谷商道的商隊已經遲了三天。"],
 ["格蘭","序章完成","下一站 · 河谷商道。商隊委託尚未開放。"]
];
export const stations=[["艾琳","npc_kafra",164,55,"冒險者公會"],["雷恩","npc_knight",190,55,"訓練場"],["米菈","npc_petkeeper",164,66,"藥草工坊"],["格蘭","npc_minister",184,66,"公會會長"],["奧文","npc_librarian",199,55,"圖書館"]];
export function journal(hero){
 const data=hero.noahPrologue;
 const step=data==null?0:data.version===1&&Number.isInteger(data.step)&&states[data.step]?data.step:-1;
 if(step<0)return null;
 const done=[2,7,10,13,16,19,22].filter(n=>step>=n).length;
 const [npc,action,text]=states[step];
 return {step,done,npc,action,text,returning:[1,6,9,12,15,18,20,21,22].includes(step),title:quests[done]?.[0]??"序章完成",inField:[8,11,14,17].includes(step),
 pending:Array.from({length:done},(_,i)=>i+1).filter(id=>!data?.claimed?.includes(id))};
}
function change(hero,j){
 return {...hero.noahPrologue,version:1,step:j.step+1};
}
export function talk(hero,npc,expected){
 const j=journal(hero);
 if(!j||j.step!==expected||j.npc!==npc||j.inField||j.done===7)return null;
 return change(hero,j);
}
export function objectiveMet(g,step){
 switch(step){
 case 8:return g.killsBy.get("poring")>0&&g.killsBy.get("lunatic")>0;
 case 11:return !!g.noahHerb;
 case 14:return g.killsBy.get("baby_desert_wolf")>0;
 case 17:return !!g.noahCrystal;
 default:return false;
 }
}
export function retreat(hero,g,win,quit){
 if(win||!quit||!g.noahRoute||!g.noahGateReturn||g.noahTraining||g.player.dead)return false;
 return arriveHome(hero,g);
}
export function arriveHome(hero,g){
 if(!g.noahGateReturn||g.noahTraining||g.player.dead)return false;
 const j=journal(hero);
 if(!j?.inField)return false;
 if(!objectiveMet(g,j.step))return false;
 hero.noahPrologue=change(hero,j);
 return true;
}
export function gather(g,size){
 if(g.noahQuest===17&&g.noahRoute&&!g.noahTraining&&g.state==="playing"&&!g.player.dead&&!g.noahCrystal){
   if(!(Math.hypot(g.player.x/size-278.5,g.player.y/size-60.5)<=2))return false;
   g.noahCrystal=true;g.noahMeadow.lastCheckpoint="";return true;
 }
 if(!g.noahRoute||g.noahTraining||g.noahQuest!==11||g.state!=="playing"||g.player.dead||g.noahHerb)return false;
 if(!(Math.hypot(g.player.x/size-87.5,g.player.y/size-112.5)<=2))return false;
 g.noahHerb=true;g.noahMeadow.lastCheckpoint="";return true;
}
export function fieldPrompt(g,size){
 const x=g.player.x/size,y=g.player.y/size;
 const back=x>=236?"西行至 (238,60) 返回深處":x>=158?"西行至 (160,80) 返回翠野":"北門 (80,25) 回城";
 if(g.noahQuest===14||g.noahQuest===17){
   const wolf=g.noahQuest===14;
   if(wolf?g.killsBy.get("baby_desert_wolf")>0:g.noahCrystal)return (wolf?"已取得碎片":"已調查結晶")+" · "+back;
   if(x<158)return "沿 (80,80) 東行至 (156,80) 前往翠野深處";
   if(wolf)return x>=236?back:"擊退沙漠幼狼 · (175,78) 或 (202,69)";
   if(x<236)return y>64?"前往 (202,80) 再向北至 (202,60)":"沿道路向東穿過 (234,60) 進入蟻穴";
   return "靠近 (278,60) 調查結晶";
 }
 if(x>=158)return back;
 if(g.noahQuest===8){
  const list=["poring","lunatic"].map((id,i)=>["波利","瘋兔"][i]+(g.killsBy.get(id)>0?" ✓":" 0/1"));
  return list.join("　")+" · 北門回城";
 }
 if(g.noahQuest===11){
  if(g.noahHerb)return "藥草已採集 · 從北門安全回城";
  const x=87-Math.floor(g.player.x/size),y=112-Math.floor(g.player.y/size);
  return "藥草 (87,112) · "+(x>0?"東":x<0?"西":"")+(y>0?"南":y<0?"北":"")+" "+Math.round(Math.hypot(x,y))+" 格 · 靠近自動採集";
 }
 return "北門 (80,25) 回城 · 從 (80,80) 往東到翠野深處";
}
export function mountStory(lobby,size,read,write,dialog,valid){
 let busy=false;
 const npcs=new Map();
 function refresh(){
   const j=journal(read()??{});
   for(const [name,npc] of npcs)lobby.setNpcAlert(npc.id,name===j?.npc&&!j.inField&&j.done<7);
   lobby.refreshJourney?.();
   if(lobby.storyButton)lobby.storyButton.textContent=j?"主線 "+(j.inField?"南門":j.npc):"主線";
 }
 function speak(name){
   if(busy||!valid())return;
   const hero=read(),j=hero&&journal(hero);
   if(!j)return dialog("主線","進度版本無法辨識，已保留原始資料。",[{label:"關閉"}]);
   const target=j.inField?"南門":j.npc;
   const body='<p>'+(j.done===7?'旅人日誌':'序章 00'+(j.done+1))+' · '+j.title+'</p><p>'+(j.inField||name===j.npc?j.text:"下一站 · "+target)+'</p><small>已完成 '+j.done+' 件 · 待補領 '+j.pending.length+' 件</small>';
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
     if([2,7,10,13,16,19,22].includes(next.step)){
       const d=journal(read());
       dialog("委託完成",j.title+" · 已保留補領資格。<br>下一件："+d.title+" · "+d.npc+(d.done===7?"（第一章待開放）":""),[{label:"確定"}]);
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
