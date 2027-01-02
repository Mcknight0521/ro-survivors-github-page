import {test} from 'node:test';
import assert from 'node:assert/strict';
import {outdoorCommand} from '../server/noah-outdoor.mjs';
function team(){
 const members=new Map([1,2,3].map(mid=>[mid,{mid,ready:true,online:true,capabilities:["noah-outdoor-v1"]}]));
 const room={members,leader:1,phase:'lobby',mode:'coop',loot:new Map(),trip:{stage:'untouched'}};
 let n=0;
 const cmd=(id,t='outdoor',zone,run=room.run)=>outdoorCommand(room,members.get(id),{t,zone,run},{
 live:m=>m.online,opaque:()=>String(++n),reject:r=>r,broadcast:(r,m)=>m.t,view:r=>({...r})});
 return {room,cmd,members};
}
test('three members ready, leader only, no trip checks or cross-room state',()=>{
 const {cmd,room,members}=team(),other=team();
 assert.equal(cmd(2),'leader_only');
 for(const key of ['ready','online']){
  members.get(3)[key]=false;assert.equal(cmd(1),'not_ready');members.get(3)[key]=true;
 }
 cmd(1);assert.equal(room.outdoor.zone,1);assert.equal(other.room.phase,'lobby');
 assert.equal(room.trip.stage,'untouched');assert.equal(cmd(1),'bad_trip');
});
test('only host moves the team, clear stale packets and return without settlement',()=>{
 const {cmd,room,members}=team();cmd(1);
 for(const m of members.values())m.running=true;
 assert.equal(cmd(2,'outdoorMove',2),'host_only');
 assert.equal(cmd(1,'outdoorMove',3),'bad_trip');
 for(const z of [2,3,2,1,0]){
  const run=room.run;room.loot.set(1,{});cmd(1,'outdoorMove',z);
  assert.equal(room.loot.size,0);assert.notEqual(room.run,run);
  for(const m of members.values()){assert.equal(m.running,false);m.running=true}
  assert.equal(cmd(1,'outdoorMove',2,run),'not_running');
  assert.equal(room.outdoor?.zone??0,z);
 }
 assert.equal(room.phase,'lobby');assert.equal(room.final,undefined);assert.equal(cmd(1),'not_ready');
});
test('no PvP, queue or active hunt can be hijacked',()=>{
 for(const options of [{mode:'pvp'},{warWaiting:true},{quickQueue:true}]){
  const {room,cmd}=team();Object.assign(room,options);assert.equal(cmd(1),'bad_trip');
 }
 const {cmd,members}=team();members.get(2).hunting=true;assert.equal(cmd(1),'not_ready');
});
test('older client cannot enter a field as a dungeon',()=>{
 const {cmd,members,room}=team();members.get(2).capabilities=[];
 assert.equal(cmd(1),'upgrade_required');assert.equal(room.phase,'lobby');
});
