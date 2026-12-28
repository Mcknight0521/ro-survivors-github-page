// Run against the actual existing client collision protocol, not a duplicate.
import {test} from "node:test";
import assert from "node:assert/strict";
import {createTownArea} from "../ro-survivors-frontend-2026-12-02/standalone-town-protocol.js";
import {geometry,entry,exits} from "../ro-survivors-frontend-2026-12-02/noah-route.js";
test("original native town collision: both gate and return have connected straight path",()=>{
 const area=createTownArea(geometry("town").walk,32), p=entry("town",32),g=exits.town.gate,target={x:(g[0]+.5)*32,y:(g[1]+.5)*32};
 assert.ok(area.contains(p.x,p.y));assert.ok(area.contains(target.x,target.y));assert.ok(area.lineClear(p,target));assert.ok(area.lineClear(target,p));
 assert.equal(area.speed,32*9); // unchanged original native town movement rule
});
