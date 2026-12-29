import test from 'node:test';
import assert from 'node:assert/strict';
import {allocate,jobPoints,ranksFor,normalizeSkills,FieldKit,nativeCatalog} from '../ro-survivors-frontend-2026-12-02/noah-meadow-combat.js';
test('SP earned once per JOB level, including completed pre-promotion levels',()=>{
 assert.equal(jobPoints({jobLevel:1}),0);
 assert.equal(jobPoints({jobLevel:5,standalonePromotion:{baseJobLevel:10}}),13);
 const conf=normalizeSkills(null);
 let p=conf.pages[0];assert.equal(allocate(p,0,0,4,1),null);
 p=allocate(p,0,1,4,1);assert.equal(allocate(p,0,1,5,1),null);
 conf.pages[0]=p;const fresh=normalizeSkills(JSON.parse(JSON.stringify(conf)));
 assert.equal(ranksFor(fresh.pages[0],0,1)[4],2);
 assert.equal(ranksFor(fresh.pages[1],0,1)[4],1);
 assert.equal(ranksFor(fresh.pages[0],0,0)[4],1);
 p=allocate(p,0,1,4,-1);assert.equal(allocate(p,0,1,4,-1),null);
 assert.ok(allocate(p,0,1,5,1));
});
test('preserve existing hotkeys and native ranks; passives and active costs scale in field',()=>{
 const config=normalizeSkills(null);let p=config.pages[0];
 p.bindings.Digit1="bash";p.levels.bash=3;
 for(let i=0;i<19;i++)p=allocate(p,0,100,4,1);
 assert.equal(allocate(p,0,100,4,1),null);
 p=allocate(p,0,100,0,1);config.pages[0]=p;
 const g={loadout:{noahSP:20},stats:{maxHp:130,def:0,regen:0,atk:10,atkRanged:10,speedMult:1,damageReduction:0},hp:130,time:0};
 const k=new FieldKit({game:g,config},nativeCatalog({id:"swordsman"},{starts:[]},[],{}));
 assert.equal(k.value(0),300);assert.equal(k.cost(0),65);assert.equal(g.hp,140);assert.equal(p.levels.bash,3);assert.equal(p.bindings.Digit1,"bash");
});

import {description} from '../ro-survivors-frontend-2026-12-02/noah-meadow-combat.js';
test('active descriptions match each family and slot at both levels',()=>{
 const prefixes=['近戰重擊','周身每段','突進 2','減傷','雙箭','射擊','前方扇形','射擊','火屬性','冰屬性','半徑','4 秒','潛行','斬擊','雙擊','周身 2','光','自身治療','自身治療','新技能','三拳','突進 4','周身 2','普攻速度'];
 for(const l of [1,2])prefixes.forEach((p,n)=>assert.ok(description(Math.floor(n/4),4+n%4,l).startsWith(p)));
 assert.equal(description(0,4,1),'近戰重擊 110%');
 assert.equal(description(0,4,2),'近戰重擊 120%');
 assert.match(description(0,5,1),/^周身每段 70%/);
 assert.match(description(0,5,2),/^周身每段 75%/);
});
