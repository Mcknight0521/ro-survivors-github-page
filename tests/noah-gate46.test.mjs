import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../ro-survivors-frontend-2026-12-02/'+p,import.meta.url),'utf8');
const src=read('build/main-B5fPZH1M.js');
const install=Function('noah','document','ta',src.slice(src.indexOf('function installNoahReturn('),src.indexOf('let southGateOpening'))+';return installNoahReturn');
for(const mode of ['old','new','throw']){
 test('field quest hint cleanup '+mode,()=>{
 let gone=false,tracked=false;
 const hint={destroy(){gone=true}};
 if(mode!=='old')hint.track=()=>{tracked=true;if(mode==='throw')throw Error('failed')};
 const game={cleanup:[],tick(){},noahJournal:{inField:true}};
 const run=()=>install({gateLatch(){},showRouteHint(){return hint}},{},1)(game);
 if(mode==='throw')assert.throws(run,/failed/);else run();
 assert.equal(tracked,mode!=='old');assert.equal(game.cleanup.length,1);
 game.cleanup[0]();assert.ok(gone);
 });
}
test('one revision across town, field and atlas imports',()=>{
 const entry=read('index.html').match(/noah-route\.js(\?v=[^"]+)"/)[1];
 for(const f of ['index.html','build/main-B5fPZH1M.js','noah-atlas.js','noah-prologue.js','noah-meadow-combat.js']){
 const paths=read(f).match(/noah-(route|prologue|meadow-combat|atlas)\.js[^"]*/g);
 assert.ok(paths?.length);for(const p of paths)assert.ok(p.endsWith(entry));
 }
});
