import { test } from 'node:test';
import assert from 'node:assert/strict';
import { facing, patches, shaded, turnedAway } from '../docs/demos/floor-024/only-seen.js';

// Simplified: a plain stand-in for a Three.js geometry; what the renderer does with the list is checked in browser_floor_024_sunken.py.
const boxes = [[0,0,0],[9,0,3],[-14,2,20]], position = [], index = [];
for (const [x,y,z] of boxes) {
  const n = position.length/3;
  for (const h of [-1,1]) for (const d of [-1,1]) for (const w of [-1,1]) position.push(x+w,y+h,z+d);
  for (const [a,b,c,d] of [[0,1,5,4],[3,2,6,7],[2,0,4,6],[1,3,7,5],[4,5,7,6],[2,3,1,0]]) index.push(...[a,c,b,a,d,c].map(k => k+n));
}
const geometry = {attributes:{position:{getX:i => position[i*3],getY:i => position[i*3+1],getZ:i => position[i*3+2]}},index:{array:index}};
const at = i => position.slice(i*3,i*3+3), names = list => list.map(String).sort();
const triangles = list => names(Array.from({length:list.length/3},(_,t) => [...list.slice(t*3,t*3+3)]));
const normal = ([a,b,c]) => { const [p,q,r] = [at(a),at(b),at(c)], u = q.map((v,k) => v-p[k]), w = r.map((v,k) => v-p[k]); return [u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]]; };
const whole = triangles(index), range = {from:0,to:index.length,hub:[0,0,0]};

test('every triangle lies in exactly one patch',() => {
  const {patches:all} = patches(geometry,[range]);
  assert.deepEqual(triangles(all.flatMap(p => [...p.list])),whole);
  for (const {list,middle,radius} of all) for (const i of list) assert.ok(Math.hypot(...at(i).map((v,k) => v-middle[k])) <= radius+1e-6);
});

test('nothing that turns its front to the camera is left out, wherever the camera goes within the slack',() => {
  const {patches:all} = patches(geometry,[range]);
  let left = 0;
  for (let k=0;k<400;k++) {
    const eye = {x:30*Math.sin(k*1.7),y:8*Math.sin(k*.9),z:30*Math.cos(k*2.3)}, list = [];
    let n = 0;
    for (const p of all) if (!turnedAway(p,eye)) n = facing(p,eye,list,n);
    const kept = new Set(triangles(list)), near = [eye.x+.22*Math.sin(k),eye.y+.22,eye.z+.22*Math.cos(k)];
    for (const name of whole) {
      const t = name.split(',').map(Number), m = normal(t), a = at(t[0]);
      if (m.reduce((sum,v,i) => sum+v*(near[i]-a[i]),0) > 1e-6) assert.ok(kept.has(name),`${name} from ${near}`);
    }
    left += whole.length-kept.size;
  }
  assert.ok(left/400 > whole.length*.4,'about half of a closed thing shows its back');
});

test('the shadow keeps every side turned away from the sun',() => {
  const {patches:all} = patches(geometry,[{...range,shade:true}]), to = {x:.6,y:.8,z:0}, list = [];
  let n = 0;
  for (const p of all) { assert.ok(p.shade); n = shaded(p,to,list,n); }
  const kept = new Set(triangles(list));
  for (const name of whole) if (normal(name.split(',').map(Number))[0]*.6+normal(name.split(',').map(Number))[1]*.8 <= 0) assert.ok(kept.has(name));
  assert.ok(n < index.length);
});

test('copies for near and far share their hub, and the faces of paving fade by how far they face up',() => {
  const {tiers,patches:all} = patches(geometry,[{...range,furthest:16},{...range,nearest:16}]);
  assert.deepEqual(tiers.map(t => [t.nearest,t.furthest]),[[0,16],[16,Infinity]]);
  assert.equal(all.reduce((sum,p) => sum+p.list.length,0),2*index.length);
  const paved = patches(geometry,[{...range,fades:[[.3,11],[.9,18]]}]).patches;
  for (const p of paved) assert.equal(p.limit,p.axis[1] > .9 ? Infinity : 11);
});
