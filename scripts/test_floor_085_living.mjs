// 第 85 層從第 24 層共用過來的項目：地面預兆、街上的人、近景天氣、異常狀態、[菁英]。
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import test from 'node:test';
import * as T from '../docs/demos/floor-041/three.module.min.js';
import { covers } from '../docs/shared/ground-warn/ground-warn-core.js';
import { FOE_STATS, angDiff } from '../docs/demos/floor-085/combat.js';
import { rng } from '../docs/demos/floor-085/data.js';

// 頁面的 importmap 把 'three' 指到第 41 層那一份，這裡照做
const at = (path) => new URL('../docs/demos/' + path, import.meta.url).href;
registerHooks({ resolve: (name, ctx, next) => (name === 'three' ? { url: at('floor-041/three.module.min.js'), shortCircuit: true } : name.startsWith('three/addons/') ? { url: at('floor-010/vendor/' + name.slice(13)), shortCircuit: true } : next(name, ctx)) });
const { createMark, foeArea } = await import('../docs/demos/floor-085/ground-mark.js');

test('預兆的範圍就是原本會受傷的範圍：蕈菇是圓，其他是正面的扇形', () => {
  const r = rng(43);
  for (const [kind, S] of Object.entries(FOE_STATS)) for (let i = 0; i < 4000; i++) {
    const x = r() * 200 - 100, y = r() * 200 - 100, yaw = r() * 12 - 6, px = x + r() * 10 - 5, py = y + r() * 10 - 5, d = Math.hypot(px - x, py - y);
    const hurt = S.aoe ? d < S.reach : d < S.reach + 0.4 && angDiff(Math.PI - yaw, Math.atan2(px - x, py - y)) < 1.1;
    assert.equal(covers(foeArea(kind, x, y, yaw), px, -py), hurt, kind);
  }
});

test('預兆貼著高低不平的地面、在鞋底下，水平方向的形狀不變；被擊退時跟著走', () => {
  const scene = new T.Scene(), hill = (x, y) => Math.sin(x * 0.3) * 0.8 + y * 0.2, mark = createMark({ scene, ground: hill }), v = new T.Vector3();
  const check = (area) => {
    mark.g.updateMatrixWorld(true); const p = mark.g.geometry.attributes.position; let wide = 0;
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(mark.g.matrixWorld); const up = v.y - hill(v.x, -v.z); assert.ok(up > 0 && up < 0.05, `離地 ${up}`); wide = Math.max(wide, Math.hypot(v.x - area.x, v.z - area.z)); }
    assert.ok(Math.abs(wide - area.radius * 1.02 * Math.SQRT2) < 1e-4);
    // 著色器在網格自己的平面上畫：朝自己的 +x 張開 halfAngle、半徑 1
    const r = rng(7), inv = mark.g.matrixWorld.clone().invert(), half = mark.g.material.uniforms.uHalfAngle.value;
    for (let i = 0; i < 2000; i++) { const x = area.x + r() * 9 - 4.5, z = area.z + r() * 9 - 4.5; v.set(x, 0, z).applyMatrix4(inv); assert.equal(Math.hypot(v.x, v.z) < 1 && Math.abs(Math.atan2(v.z, v.x)) < half, mark.covers(x, -z)); }
  };
  const a = foeArea('treefolk', 12, -7, 2.1); mark.show(a); check(a); mark.progress(0.5);
  const b = foeArea('treefolk', 12.5, -7.4, 2.1); mark.follow(b); check(b);
  assert.equal(mark.g.material.uniforms.uProgress.value, 0.5, '進度不重來');
  assert.ok(mark.g.material.depthTest && !mark.g.material.depthWrite);
  mark.land(); for (let i = 0; i < 20; i++) mark.update(1 / 60); assert.ok(!mark.g.visible && !mark.area);
});

test('預兆跨在圓廳那種台階上時沿著邊緣摺下去，高的那一側不會被切成鋸齒', () => {
  const step = (x, y) => (Math.hypot(x, y) < 14 ? 0.65 : 0.42), mark = createMark({ scene: new T.Scene(), ground: step }), v = new T.Vector3();
  mark.show({ x: 13.2, z: 1.7, radius: 3.5 }); mark.g.updateMatrixWorld(true);
  const p = mark.g.geometry.attributes.position, ix = mark.g.geometry.index, at = (i) => v.fromBufferAttribute(p, i).applyMatrix4(mark.g.matrixWorld).clone(), r = rng(5); let under = 0, n = 0;
  for (let t = 0; t < ix.count; t += 3) for (let k = 0; k < 6; k++) {
    let [a, b] = [r(), r()]; if (a + b > 1) [a, b] = [1 - a, 1 - b];
    const q = at(ix.getX(t)).multiplyScalar(1 - a - b).addScaledVector(at(ix.getX(t + 1)), a).addScaledVector(at(ix.getX(t + 2)), b), up = q.y - step(q.x, -q.z);
    n++; if (up < 0) under++; assert.ok(up < 0.27);
  }
  assert.ok(under / n < 0.01, `${under}/${n} 個取樣點在地面下`);
});
