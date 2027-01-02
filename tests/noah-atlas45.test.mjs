import {atlas,position,route,quests} from '../ro-survivors-frontend-2026-12-02/noah-atlas.js';
import test from 'node:test';
import assert from 'node:assert/strict';
test('portal coordinates and reversible route',()=>{
 assert.deepEqual(position(0,{x:1745,y:885},10),[174,88,'南']);
 assert.deepEqual(position(1,{x:805,y:315},10),[80,31,'北']);
 assert.equal(route(3,0),'蟻穴 → 翠野深處 → 翠野 → 晨港城');
});
test('21 preview states, backtracking, marker and live position separated',()=>{
 const fields={},buttons=[{},{},{}],el=k=>fields[k]??={setAttribute(a,v){this[a]=v}};
 const dialog={querySelector:el,querySelectorAll:()=>buttons,addEventListener(){},showModal(){},close(){this.onclose()},remove(){}};
 globalThis.document={createElement:()=>dialog,body:{append(){}}};
 try{
 atlas();assert.ok(buttons[1].disabled);
 for(let i=0;i<21;i++){
 assert.equal(el('select').value,Math.floor(i/3));
 assert.equal(el('[data-pin]').transform,el('[data-goal]').transform);
 if(i<20)buttons[2].onclick();
 }
 assert.ok(buttons[2].disabled);buttons[1].onclick();assert.match(el('footer b').textContent,/圖書館/);buttons[0].onclick();
 atlas(1,()=>({x:805,y:315}),10,{isConnected:true});
 el('select').onchange({target:{value:'5'}});
 assert.notEqual(el('[data-pin]').transform,el('[data-goal]').transform);
 assert.match(el('[data-pos]').textContent,/翠野.*80, 31.*北/);
 assert.equal(quests.length,7);
 }finally{buttons[0].onclick();delete globalThis.document}
});
