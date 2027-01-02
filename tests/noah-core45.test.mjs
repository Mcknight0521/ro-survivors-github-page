import test from 'node:test';
import assert from 'node:assert/strict';
import {FieldKit,kitFor,normalizeSkills,damageParts,noahFactor} from '../ro-survivors-frontend-2026-12-02/noah-meadow-combat.js';
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,[a,b].join(' != '));
test('all six panel attacks preserve shock, ignore skill-only modifiers and use global increase once',()=>{
 for(const [j,id] of ['swordsman','archer','mage','thief','acolyte','fighter'].entries()){
 let out;
 const stats={atk:100,atkRanged:120,matk:160,damageMult:1.03,noahModifiers:[{kind:'increased',tag:'damage',rate:.03},{kind:'more',tag:'dot',rate:1}]};
 const game={basicAttack:'normal',time:0,stats,loadout:{noahSP:0},damageEnemy(m,v){out=v*stats.damageMult}};
 const kit=new FieldKit({game,config:normalizeSkills()},kitFor({id}));
 const enemy={def:{}};
 kit.shocks.set(enemy,{until:1,value:.05});
 game.damageEnemy(enemy,999,{src:'normal'});
 near(out,[stats.atk,stats.atkRanged,stats.matk,stats.atk,stats.matk,stats.atk][j]*1.06*1.05);
 game.time=2;game.damageEnemy(enemy,999,{src:'normal'});near(out,kit.panelAttack()*1.06);
 kit.detachDamage();
 }
});
test('fire ground and ignite only share applicable multipliers',()=>{
 const stats={noahModifiers:[['damage',.03],['dot',.03],['spell',.2]].map(([tag,rate])=>({tag,rate,kind:'increased'}))};
 for(const [part,n] of [['hit',123],['ground',126],['ignite',106]])near(damageParts(10,1,0,0,stats,part,100).value,n);
});
test('defense before cap and penetration, strongest per group, no lower bound',()=>{
 near(noahFactor({def:3000,defBreaks:[{group:1,rate:.5},{group:1,rate:.2},{group:2,rate:.5}]},{physicalPen:.7},'physical',0,1000),1.7-750/1750);
 near(noahFactor({def:99999},{physicalPen:1},'physical'),1.4);
 near(noahFactor({elementResist:.6,resists:{fire:.4},resistBreaks:[{group:1,rate:.1}]},{elementPen:.9},'fire'),1.15);
});
