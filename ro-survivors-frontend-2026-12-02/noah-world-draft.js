// Isolated draft V0.4. Does not grant rewards or alter live character saves.
export const quests = [
  ["001","旅人的起點","艾琳","公會","艾琳"],
  ["002","冒險的準備","艾琳","訓練場","雷恩"],
  ["003","翠野的委託","雷恩","翠野","艾琳"],
  ["004","藥師的請求","米菈","翠野","米菈"],
  ["005","異常的魔物","米菈","翠野深處","格蘭"],
  ["006","地底的騷動","格蘭","蟻穴","格蘭"],
  ["007","不祥的結晶","格蘭","圖書館","奧文"],
  ["008","遲來的商隊","格蘭","河谷商道","托恩"],
  ["009","無人的村落","托恩","河谷村","托恩"],
  ["010","倖存者","托恩","森林避難所","莉亞"],
  ["011","被污染的水源","莉亞","河流上游","莉亞"],
  ["012","黑色根鬚","莉亞","異變森林","米菈"],
  ["013","河谷的災獸","格蘭","河谷深處","莉亞"],
  ["014","最後一封信","莉亞","晨港城","村民家屬"],
  ["015","學者的發現","奧文","圖書館","奧文"],
  ["016","被掩埋的道路","奧文","遺跡外圍","賽拉"],
  ["017","沉默的石碑","賽拉","古代遺跡","賽拉"],
  ["018","七座雕像","賽拉","地下神殿","賽拉"],
  ["019","遺跡的防衛者","賽拉","神殿深處","賽拉"],
  ["020","封印的碎片","賽拉","封印密室","奧文"],
  ["021","被抹去的歷史","奧文","晨港城","格蘭"],
  ["022","大地的震動","格蘭","邊境裂谷","凱爾"],
  ["023","魔物的遷徙","凱爾","深林","凱爾"],
  ["024","緊急撤離","凱爾","邊境村落","凱爾"],
  ["025","遠古的咆哮","凱爾","古代封印地","伊芙"],
  ["026","災厄降臨","伊芙","污染區","凱爾"],
  ["027","破碎的封印","凱爾","封印遺跡","伊芙"],
  ["028","守護者的記憶","伊芙","記憶之境","奧文"],
  ["029","五國的使者","格蘭","會議廳","格蘭"],
  ["030","不同的信念","格蘭","使館","各國使者"],
  ["031","邊境危機","凱爾","戰場","凱爾"],
  ["032","失敗的討伐","凱爾","討伐隊營地","伊芙"],
  ["033","守護者的悲鳴","伊芙","封印地","奧文"],
  ["034","旅人的選擇","格蘭","使館","所選使者"],
  ["035","新的旅程","使者","王國主城","接待員"]
].map(([id,title,giver,area,recipient],index,rows)=>({
  id,title,giver,area,recipient,requires:rows[index-1]?.[0]??null,chapter:Math.floor(index/7)
}));

// One cursor per character. Objective events come from validated game events.
// A turn-in receipt is a deduplication key, never a client-side payout.
export function step(state,event){
  const {character,index,phase}=state;
  const q=quests[index];
  if(!character||!Number.isInteger(index)||!q||event.character!==character||event.id!==q.id)return null;
  if(phase==='available'&&event.kind==='accept'&&event.npc===q.giver)
    return {state:{character,index,phase:'active'}};
  if(phase==='active'&&event.kind==='objective'&&event.area===q.area)
    return {state:{character,index,phase:'ready'}};
  if(phase==='ready'&&event.kind==='deliver'&&event.npc===q.recipient)
    return {state:{character,index:index+1,phase:index+1===quests.length?'done':'available'},receipt:[character,q.id]};
  return null;
}

export const harborNPCs=[
  ['艾琳','冒險者公會',166,54],['雷恩','訓練場',157,63],
  ['米菈','藥草工坊',186,58],['格蘭','冒險者公會',164,51],
  ['奧文','圖書館',191,45]
];

// Native IDs, levels, HP, damage and speed. Last four columns are trial values:
// EXP percent, patrol radius in cells, detection radius and respawn seconds.
export const species=[
  ['poring',1,30,3,70,100,1,0,12],
  ['lunatic',1,25,3,85,107,2,0,14],
  ['fabre',2,35,4,60,100,1,0,15],
  ['drops',2,45,5,72,118,2,3,18],
  ['picky',3,40,4,90,100,3,3,16],
  ['roda_frog',3,55,5,78,115,2,4,19],
  ['condor',4,65,6,108,108,4,5,21],
  ['savage_babe',4,75,7,80,120,2,4,23],
  ['creamy',5,80,7,100,110,3,4,22],
  ['hornet',5,70,7,120,118,4,6,25]
].map(([id,level,hp,damage,speed,percent,patrol,aggro,respawn])=>{
  const x=level-1,base=Math.round(15+6*x+.55*x*x);
  return {id,level,hp,damage,speed,percent,patrol,aggro,respawn,
    baseXP:Math.round(base*percent/100),jobXP:Math.round(Math.round(base*.65)*percent/100)};
});
export function meadowPlan(homes){
  const slots=[0,1,0,1,2,3,2,3,4,5,4,5,6,7,8,9];
  if(homes.length!==slots.length)throw Error('Review changed meadow geometry');
  return homes.map(([x,y],slot)=>{
    const monster=species[slots[slot]],r=monster.patrol;
    return {...monster,slot,x,y,limit:1,path:[[x,y],[x+r,y],[x,y],[x-r,y]]};
  });
}
