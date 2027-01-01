import test from 'node:test'; import assert from 'node:assert';
import { readOldKeys, initS06Save } from '../s06-save.js';
const store=(o)=>({getItem:k=>o[k]??null});
test('readOldKeys parses',()=>{assert.deepEqual(readOldKeys(store({'f007_bag_v1':'["a"]'})),{bag:['a']});});
test('migrates once via once',async()=>{
 let world={},once=false,boss=false;
 const save={load:async()=>({status:'ok'}),enterFloor:async()=>{},patch:async(fn)=>{fn({once:(n,f)=>{if(!once){once=true;f();}},world:()=>world,setWorld:v=>world=v,clearBoss:()=>boss=true});}};
 const r=await initS06Save({storage:store({'f007_life_v1':'{"cook":3}','f007_bag_v1':'["la_wyrm_reverse_scale"]'}),openSaveFn:()=>save});
 assert.equal(world.life.cook,3); assert.equal(boss,true); assert.deepEqual(r.migrated,['bag','life']);
});
