// Outdoor rooms reuse authenticated party membership and the combat relay.
// A fresh run token isolates packets on each map, including on a return trip.
export function outdoorCommand(room,member,p,{live,opaque,broadcast,view,announce,reject}){
 if(p.t==="outdoor"){
  if(room.mode!=="coop"||room.phase!=="lobby"||room.quickQueue||room.warWaiting)return reject("bad_trip");
  if(member.mid!==room.leader)return reject("leader_only");
  if(room.members.size<2||[...room.members.values()].some(m=>!m.ready||m.hunting||!live(m)))return reject("not_ready");
  if([...room.members.values()].some(m=>!m.capabilities?.includes("noah-outdoor-v1")))return reject("upgrade_required");
  room.host=room.leader;room.phase="running";room.outdoor={zone:1};
 }else{
  if(room.phase!=="running"||!room.outdoor||p.run!==room.run||!member.running)return reject("not_running");
  if(member.mid!==room.host)return reject("host_only");
  if(p.zone===0){
   room.phase="lobby";room.outdoor=null;room.run=null;room.loot.clear();
   for(const m of room.members.values())m.running=m.ready=false;
   broadcast(room,{t:"outdoorHome",room:view(room),gate:!!p.gate});return;
  }
  if(![1,2,3].includes(p.zone)||Math.abs(room.outdoor.zone-p.zone)!==1)return reject("bad_trip");
  room.outdoor={zone:p.zone,from:room.outdoor.zone};
 }
 room.run=opaque();room.loot.clear();
 for(const m of room.members.values())m.running=false;
 broadcast(room,{t:p.t==="outdoor"?"outdoorStart":"outdoorMove",room:view(room)});
}
