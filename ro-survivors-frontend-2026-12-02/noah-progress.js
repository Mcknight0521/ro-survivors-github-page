// V1.0 trial curve. Caps come from the character's actual class and rules.
const table=[];
export function curve(level){
  if(!Number.isSafeInteger(level)||level<1)throw RangeError("Missing level");
  if(table[level])return table[level];
  const x=level-1,base=Math.round(15+6*x+.55*x*x),job=Math.round(base*.65);
  const k=Math.round(12+1.5*x+.12*x*x+.0015*x*x*x);
  const row=Object.freeze({base,job,baseNext:base*k,jobNext:job*Math.max(1,Math.round(k*.85))});
  if(level<=100)table[level]=row;
  return row;
}
export const baseNext=l=>curve(l).baseNext, jobNext=l=>curve(l).jobNext;
export function reward(m,script){
  const d=m?.def,level=script?.mobLevels?.[d?.id]??d?.level;
  if(!Number.isSafeInteger(level)||level<1||m.trap||d.exp===0||m.noExp||d.noExp||m.dummy||d.dummy)return null;
  const r=curve(level),k=d.boss==="mvp"?40:d.boss?12:m.elite?3:1;
  return {base:r.base*k,job:r.job*k};
}
// Keep the fraction of each pre-existing bar. Never grant a level on migration.
export function migrate(c,oldBase,oldJob,maxBase,maxJob){
  if(c.noahCurve===1)return c;
  function convert(l,x,max,from,to){
    if(l>=max||!(x>0))return 0;
    return Math.min(to(l)-1,Math.floor(x*to(l)/from(l,c)));
  }
  c.exp=convert(c.level,c.exp,maxBase,oldBase,baseNext);
  c.jobExp=convert(c.jobLevel,c.jobExp,maxJob,oldJob,jobNext);
  c.noahCurve=1;return c;
}
function add(c,l,x,cap,next,left){
  if(!Number.isSafeInteger(left)||left<=0)return 0;
  const initial=left;
  while(left>0&&c[l]<cap){
    const need=next(c[l]),give=Math.min(need-c[x],left);
    if(!(give>0))break;
    c[x]+=give;left-=give;
    if(c[x]===need){c[l]++;c[x]=0}
  }
  return initial-left;
}
export function award(c,amount,maxBase,maxJob){
  return {base:add(c,"level","exp",maxBase,baseNext,amount.base),
          job:add(c,"jobLevel","jobExp",maxJob,jobNext,amount.job)};
}
// Only authoritative death sequence numbers can debit a character.
export function confirmedLoss(c,event,maxBase){
  if(!event?.confirmed||event.characterId!==c.id||!Number.isSafeInteger(event.sequence)||
    event.sequence<=(c.noahDeathSeq??0)||!["field","training","normalDungeon"].includes(event.mode)||
    event.highDifficulty||event.collection||event.pvp||c.level>=maxBase)return 0;
  c.noahDeathSeq=event.sequence;
  const pct=c.level<30?0:c.level<50?3:c.level<70?5:10;
  const loss=Math.min(c.exp,Math.round(baseNext(c.level)*pct/100));
  c.exp-=loss;return loss;
}
export const progress=c=>({level:c.level,exp:c.exp,jobLevel:c.jobLevel,jobExp:c.jobExp,noahCurve:1});
export function snapshot(t){
  return {...progress(t),base:t.base,job:t.job,credited:true,initial:t.initial};
}
export function resume(t,s,cap){
  // Current saves have already credited their kills. Old run levels never migrate.
  if(s?.credited){
    t.base=s.base;t.job=s.job;t.initial=s.initial??t.initial;
  }else if(s){
    const a=award(t,{base:Math.round(s.base||0),job:Math.round(s.job||0)},cap,t.jobMax);
    t.base=a.base;t.job=a.job;
  }
}
