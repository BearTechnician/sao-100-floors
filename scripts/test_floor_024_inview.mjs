// The parts of the far shore, the ceiling and the causeway that are drawn (in-view.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../docs/demos/floor-041/three.module.min.js';
import { onlyInView, runOf } from '../docs/demos/floor-024/in-view.js';

test('the run holds every part in sight, across the end of a ring too', () => {
  const y = true, n = false;
  assert.deepEqual(runOf([n,y,y,n],false),[1,2]);
  assert.deepEqual(runOf([y,n,n,y],false),[0,4]);
  assert.deepEqual(runOf([y,n,n,y],true),[3,2]);
  assert.deepEqual(runOf([y,y,y],true),[0,3]);
  assert.deepEqual(runOf([n,n],true),[0,0]);
  assert.deepEqual(runOf([n,y,n,n,n],true),[1,1]);
});

test('every triangle in the picture is drawn, from anywhere and in every direction, and most others are not', () => {
  const mesh = new T.Mesh(new T.CylinderGeometry(3000,3000,300,192,1,true),new T.MeshBasicMaterial({side:T.DoubleSide}));
  const before = mesh.geometry.index.count;
  onlyInView(T,mesh,{ring:true});
  const at = mesh.geometry.attributes.position, camera = new T.PerspectiveCamera(48,1.8,.1,9000), p = new T.Vector3();
  let most = 0;
  for (const [x,z] of [[0,0],[1000,-1900],[-430,0]]) for (let a=0;a<24;a++) {
    camera.position.set(x,3,z); camera.lookAt(x+Math.cos(a*Math.PI/12),3,z+Math.sin(a*Math.PI/12)); camera.updateMatrixWorld();
    mesh.onBeforeRender(null,null,camera);
    const {start,count} = mesh.geometry.drawRange, drawn = new Set(mesh.geometry.index.array.slice(start,start+count));
    for (let i=0;i<at.count;i++) {
      p.fromBufferAttribute(at,i).project(camera);
      if (Math.abs(p.x) < 1 && Math.abs(p.y) < 1 && p.z < 1) assert.ok(drawn.has(i),`corner ${i} at ${a}`);
    }
    most = Math.max(most,count/before);
  }
  assert.ok(most < .6,String(most));
});
