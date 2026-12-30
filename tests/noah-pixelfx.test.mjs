import test from "node:test";
import assert from "node:assert/strict";
import {effect} from "../ro-survivors-frontend-2026-12-02/noah-pixelfx.js";
for(const name of ["slash","spin","double","spark","punch","flame","blast","snow","heal","shield","bless","rune","smoke","holy"])test("PixelFX transparent frames: "+name,()=>{
 const fx=effect(name);let prev,changes=0;
 for(const phase of [.04,.14,.24,.34,.55,.85]){
 const rgba=fx.render(phase*fx.duration);
 assert.equal(rgba.length,4*fx.w*fx.h);
 const count=rgba.filter((a,i)=>i%4===3&&a>64).length;
 if(count>0&&prev!==count)changes++;
 assert.ok(count<fx.w*fx.h);prev=count;
 }
 assert.ok(changes>=2);
});