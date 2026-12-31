// 聚落裡的庭樹與果樹：花台沿用零件庫的模型，樹幹、枝條與葉子在載入時長出來——主枝分成側枝、側枝再分小枝，葉枝貼圖只長在小枝上。
// 葉枝貼圖（顏色、法線、遮蔽）由 Blender 逐片葉子建模後正面拍下，原始腳本見素材清單。
// ai_assisted: true · human_reviewed: false
import * as THREE from 'three';
import { KIT_INDEX as K } from './kit-layers.js';
import { readBitmap } from './files.js';
import { LITE, shrinkBitmap } from '../phone-lite.js';
const BLOCK = 130, FAR = 52;
/** 樹形：limbs 主枝數、subs 側枝數、twigs 小枝數；leaf 為葉枝長度（公尺） */
const HABIT = {
  s_plaza_tree: { trunk: [[0, 0.45, 0], [0.05, 1.5, 0.03], [-0.05, 2.7, 0.04], [0.09, 4.3, -0.05], [0.02, 6.1, 0.06], [0.1, 7.6, 0]], r: [0.27, 0.035], from: 0.33, mid: [0.05, 5.35, 0], rad: [2.75, 3.15, 2.75], limbs: 15, subs: 6, twigs: 4, leaf: 0.92, cells: [0, 1, 3], rise: 0.62 },
  s_appletree: { trunk: [[0, -0.2, 0], [0.1, 0.7, 0.05], [0.35, 1.35, 0], [0.7, 1.95, -0.05], [0.95, 2.7, 0.05], [0.9, 3.5, 0]], r: [0.27, 0.05], from: 0.36, mid: [0.9, 3.0, 0], rad: [2.35, 1.5, 2.15], limbs: 9, subs: 5, twigs: 4, leaf: 0.72, cells: [2, 2, 3], rise: 0.34, fruit: 46 },
  s_appletree_b: { trunk: [[0, -0.2, 0], [-0.1, 0.7, 0.1], [-0.2, 1.3, -0.1], [-0.35, 1.95, -0.35], [-0.4, 2.6, -0.5], [-0.35, 3.3, -0.45]], r: [0.28, 0.05], from: 0.36, mid: [-0.35, 2.85, -0.45], rad: [2.1, 1.4, 2.1], limbs: 9, subs: 5, twigs: 4, leaf: 0.72, cells: [2, 2, 3], rise: 0.34 },
};
/** 拿掉零件庫裡整片不透明的樹冠和細直的樹幹，只留花台 */
export function stripCrown(m, crowns, P, layers, I, from, to) {
  if (!HABIT[m.label] || m.cls !== 'kit') return;
  for (let k = from; k < to; k += 3) { const l = layers[I[k] * 4]; if (l === K.moss || l === K.bark || l === K.plain) I[k + 1] = I[k + 2] = I[k]; }
  crowns.set(m.label, HABIT[m.label]);
}
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
function grow(h, seed, far) {
  let sd = seed; const R = () => (sd = (sd * 48271) % 2147483647) / 2147483647, J = (k) => (R() - 0.5) * 2 * k;
  const pos = [], nor = [], uv = [], av = [], idx = [], mid = V(...h.mid), rad = V(...h.rad);
  const lump = (d) => 0.86 + 0.13 * Math.sin(d.x * 3.7 + seed) * Math.cos(d.z * 3.1 + seed * 1.7) + 0.13 * Math.sin(d.y * 4.4 + d.x * 2.3 + seed) + 0.09 * Math.sin(d.z * 7.1 - d.y * 5.2);
  const deep = (p) => { const q = p.clone().sub(mid).divide(rad), l = Math.max(1e-3, q.length()); return l / lump(q.multiplyScalar(1 / l)); };
  // 圓管枝幹；樹幹基部外擴並帶縱向稜起
  const tube = (pts, r0, r1, seg, flare = 0, sway = 0) => {
    const n = pts.length; let ax = V(1, 0, 0), run = 0; const b = pos.length / 3;
    for (let i = 0; i < n; i++) {
      const t = pts[Math.min(n - 1, i + 1)].clone().sub(pts[Math.max(0, i - 1)]).normalize(); ax = ax.addScaledVector(t, -ax.dot(t)).normalize(); const bi = V().crossVectors(t, ax), f = i / (n - 1), r = r0 + (r1 - r0) * f ** 0.8; if (i) run += pts[i].distanceTo(pts[i - 1]);
      for (let k = 0; k <= seg; k++) { const a = k / seg * Math.PI * 2, rib = flare ? 1 + 0.10 * Math.sin(a * 5 + f * 3) + 0.05 * Math.sin(a * 9 + f * 14) + flare * Math.exp(-run * 3.2) * (1 + 0.55 * Math.sin(a * 5 + 1)) : 1, d = ax.clone().multiplyScalar(Math.cos(a)).addScaledVector(bi, Math.sin(a)), p = pts[i].clone().addScaledVector(d, r * rib); pos.push(p.x, p.y, p.z); nor.push(d.x, d.y, d.z); uv.push(Math.round(Math.max(1, r0 * 6.28 / 0.8)) * k / seg, run / 0.8); av.push(-1, Math.min(1, 0.42 + 0.6 * Math.max(flare ? 0.8 : 0, deep(p) - 0.15)), sway * f); }
    }
    for (let i = 0; i < n - 1; i++) for (let k = 0; k < seg; k++) { const a = b + i * (seg + 1) + k, c = a + seg + 1; idx.push(a, c, a + 1, a + 1, c, c + 1); }
  };
  const bough = (o, d, len, up, n) => { const p = [o.clone()], e = d.clone().normalize(); for (let i = 1; i < n; i++) { e.x += J(0.16); e.y += up / n + J(0.10); e.z += J(0.16); e.normalize(); p.push(p[i - 1].clone().addScaledVector(e, len / (n - 1))); } return p; };
  const spray = (o, d, s) => {
    const q = deep(o); if (q > 1.16) return; const along = d.clone().add(V(J(0.55), J(0.5) + 0.12, J(0.55))).normalize(), out = o.clone().sub(mid).divide(rad), face = out.clone().multiplyScalar(0.7).add(V(J(1), 0.55 + J(0.9), J(1))), side = V().crossVectors(along, face).normalize(), nrm = V().crossVectors(side, along), b = pos.length / 3, cell = h.cells[Math.floor(R() * h.cells.length)], hue = J(0.42), rows = far ? 1 : 2, droop = 0.10 + 0.22 * R(), flip = R() < 0.5 ? -1 : 1;
    const dark = Math.min(1, Math.max(0, q - 0.18) / 0.72), ao = (0.40 + 0.60 * dark ** 1.4) * (0.74 + 0.26 * Math.min(1, Math.max(0, out.y * 0.8 + 0.7)));
    for (let j = 0; j <= rows; j++) for (const i of [-0.5, 0.5]) {
      const t = j / rows, p = o.clone().addScaledVector(along, s * t * 0.95).addScaledVector(side, i * s * 0.78).addScaledVector(nrm, s * 0.10 * Math.abs(i) * 2); p.y -= droop * s * t * t; const o2 = p.clone().sub(mid).divide(rad); o2.y += 0.22; o2.normalize();
      pos.push(p.x, p.y, p.z); nor.push(o2.x, o2.y, o2.z); uv.push(0.5 + i * 0.78 * flip, 0.965 - 0.95 * t); av.push(cell + hue, ao * (0.86 + 0.14 * t), 0.35 + 0.5 * t);
    }
    for (let j = 0; j < rows; j++) { const a = b + j * 2; idx.push(a, a + 1, a + 3, a, a + 3, a + 2); }
  };
  const trunk = new THREE.CatmullRomCurve3(h.trunk.map((p) => V(...p))), T = trunk.getPoints(far ? 6 : 16); tube(T, h.r[0], h.r[1], far ? 6 : 12, 0.55);
  { const f = T[0], k = trunk.getPoint(0.13); tube([f, f.clone().lerp(k, 0.35), f.clone().lerp(k, 0.65), k], h.r[0] * 1.75, h.r[0] * 0.9, far ? 6 : 12, 0.5); } // the foot of the trunk spreads into its roots
 
  const ends = []; const a0 = R() * 6.28;
  for (let k = 0; k < h.limbs; k++) {
    const f = h.from + (0.97 - h.from) * ((k + 0.4 * R()) / h.limbs) ** 0.9, o = trunk.getPointAt(f), a = a0 + k * 2.399 + J(0.3), g = (f - h.from) / (1 - h.from), d = V(Math.cos(a), h.rise * (0.35 + 1.5 * g) + J(0.12), Math.sin(a)).normalize();
    let len = 0.4; while (len < 6 && deep(o.clone().addScaledVector(d, len)) < 0.80) len += 0.12;
    const r = Math.max(0.028, h.r[0] * 0.44 * (1 - 0.62 * g)), P = bough(o, d, len * (0.82 + 0.3 * R()), 0.32, 7); tube(P, r, r * 0.28, far ? 3 : 7, 0, 0.2);
    for (let s = 0; s < h.subs; s++) {
      const t = 0.24 + 0.72 * (s + 0.6 * R()) / h.subs, at = P[Math.min(5, Math.floor(t * 6))].clone().lerp(P[Math.min(6, Math.floor(t * 6) + 1)], t * 6 % 1), ld = P[Math.min(6, Math.floor(t * 6) + 1)].clone().sub(P[Math.min(5, Math.floor(t * 6))]).normalize(), sg = s % 2 ? 1 : -1, tilt = ld.clone().applyAxisAngle(V(0, 1, 0), sg * (0.6 + 0.5 * R())); tilt.y += J(0.55) + 0.08;
      const L2 = (0.44 - 0.22 * Math.abs(t - 0.45)) * len * (0.8 + 0.5 * R()) + 0.16, Q = bough(at, tilt, L2, 0.22, 5); if (!far) tube(Q, r * 0.42, r * 0.14, 5, 0, 0.4);
      for (let w = 0; w < h.twigs; w++) { const u = 0.3 + 0.7 * (w + 0.7 * R()) / h.twigs, i = Math.min(3, Math.floor(u * 4)), c = Q[i].clone().lerp(Q[i + 1], u * 4 - i > 1 ? 1 : u * 4 - i), qd = Q[i + 1].clone().sub(Q[i]).normalize(), wd = qd.clone().applyAxisAngle(V(0, 1, 0), (w % 2 ? 1 : -1) * (0.45 + 0.7 * R())); wd.y += J(0.5); ends.push([c, wd]); }
      ends.push([Q[4], Q[4].clone().sub(Q[3]).normalize()]);
    }
    ends.push([P[6], P[6].clone().sub(P[5]).normalize()]);
  }
  for (const [o, d] of ends) { const n = far ? (R() < 0.62 ? 1 : 0) : 2 + (R() < 0.7 ? 1 : 0); for (let k = 0; k < n; k++) spray(o.clone().addScaledVector(d, (k - 0.6) * h.leaf * 0.26), d.clone().applyAxisAngle(V(0, 1, 0), J(0.9)), h.leaf * (0.72 + 0.5 * R()) * (far ? 1.75 : 1)); }
  if (h.under !== 0 && h.mid[1] > 5) for (let k = 0; k < (far ? 26 : 90); k++) { // low planting in the stone planter
    const a = R() * 6.28, q = Math.sqrt(R()) * 0.98, s = (far ? 0.6 : 0.34) * (0.8 + 0.5 * R()), o = V(Math.cos(a) * q, 0.60, Math.sin(a) * q), al = V(J(0.7), 0.75, J(0.7)).normalize(), side = V().crossVectors(al, V(J(1), 0.1, J(1))).normalize(), b = pos.length / 3, hue = J(0.4);
    for (let j = 0; j < 2; j++) for (const i of [-0.5, 0.5]) { const p = o.clone().addScaledVector(al, s * j).addScaledVector(side, i * s * 0.78); pos.push(p.x, p.y, p.z); nor.push(al.x * 0.5, 0.85, al.z * 0.5); uv.push(0.5 + i * 0.78, 0.90 - 0.88 * j); av.push(3 + hue, 0.42 + 0.5 * j, 0.06); }
    idx.push(b, b + 1, b + 3, b, b + 3, b + 2);
  }
  if (h.fruit && !far) for (let k = 0; k < h.fruit; k++) { const [e] = ends[Math.floor(R() * ends.length)]; if (deep(e) < 0.6) continue; const s = 0.042 + 0.012 * R(), g = new THREE.IcosahedronGeometry(s, 1), p = g.attributes.position, b = pos.length / 3; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); pos.push(e.x + x, e.y - 0.07 + y, e.z + z); nor.push(x / s, y / s, z / s); uv.push(0.5, 0.5); av.push(-2, 0.8, 0.3); idx.push(b + i); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aV', new THREE.Float32BufferAttribute(av, 3)); g.setIndex(idx); return g;
}
const tex = async (name, srgb, r) => { const t = new THREE.Texture(await shrinkBitmap(await readBitmap(new URL(`../textures/disc/${name}.webp`, import.meta.url), { premultiplyAlpha: 'none', colorSpaceConversion: 'none', imageOrientation: 'none' }), 1024)); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 8; t.needsUpdate = true; return t; };
/** 葉枝材質：葉片各自的法線混入樹冠的圓弧法線，背光偏黃綠，蠟質微光，內層較暗 */
export function crownMaterial(shared, { air, light, depth = false }) {
  const m = depth ? new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }) : new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }); m.name = depth ? 'town-tree-depth' : 'town-tree';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared); if (!depth) { air(s, 'vP'); light(s, 3.9, 0.30); }
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aV; attribute vec4 iT; varying vec3 vP, vV; varying vec2 vU, vT; uniform float uTime, uWind;')
      .replace('#include <begin_vertex>', 'vec3 transformed = position; { float ph = instanceMatrix[3].x * 0.21 + instanceMatrix[3].z * 0.17; transformed.x += (sin(uTime * 1.1 + ph) + 0.4 * sin(uTime * 2.7 + ph + position.y)) * aV.z * uWind * 0.045; transformed.z += sin(uTime * 1.4 + ph * 1.3 + position.x) * aV.z * uWind * 0.03; transformed.y += sin(uTime * 3.1 + position.x * 5.0 + position.z * 4.0 + ph) * aV.z * uWind * 0.012; } vU = uv; vV = aV; vT = iT.xy; vP = (instanceMatrix * vec4(transformed, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      precision highp sampler2DArray; uniform sampler2DArray uKitA, uKitN; uniform sampler2D uTwA, uTwN; varying vec3 vP, vV; varying vec2 vU, vT; vec3 twN = vec3(0., 0., 1.); float twAo = 1.;
      vec2 twUv() { float c = floor(vV.x + .5); return (vec2(mod(c, 2.), floor(c * .5)) + clamp(vU, .004, .996)) * .5; }
      float twCut(float a) { vec2 d = fwidth(vU) * 512.; return a * (1. + .13 * max(0., log2(max(d.x, d.y)))); }`)
      .replace('#include <map_fragment>', `{
        if (vV.x < -1.5) diffuseColor.rgb = mix(vec3(.42, .05, .03), vec3(.45, .28, .06), smoothstep(-.2, .9, vT.x - .3)) * vV.y;
        else if (vV.x < -.5) { vec3 b = texture(uKitA, vec3(vU, ${K.bark}.0)).rgb; diffuseColor.rgb = b * mix(vec3(.80, .78, .74), vec3(.62, .68, .50), smoothstep(.2, .9, sin(vP.x * 2.3 + vP.y * 1.1) * .5 + .5) * .5) * vV.y; }
        else { vec4 a = texture2D(uTwA, twUv()); if (twCut(a.a) < .45) discard; vec3 n = texture2D(uTwN, twUv()).xyz; twN = vec3(n.xy * 2. - 1., 0.); twN.z = sqrt(max(.05, 1. - dot(twN.xy, twN.xy))); twAo = n.z;
          float age = (vV.x - floor(vV.x + .5)) * 1.1 + .5 + (vT.x - .5) * .5, l = dot(a.rgb, vec3(.3, .59, .11));
          diffuseColor.rgb = mix(vec3(l), a.rgb, .76) * mix(vec3(.60, .80, .72), vec3(1.0, .93, .66), smoothstep(.1, 1., age)) * vT.y * 1.12 * vV.y * (.45 + .55 * twAo); }
      }`);
    if (!depth) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', `
        vec3 normal = normalize(vNormal), nonPerturbedNormal = normal;
        { vec3 px = dFdx(vViewPosition), py = dFdy(vViewPosition); vec2 ux = dFdx(vU), uy = dFdy(vU); float det = ux.x * uy.y - ux.y * uy.x;
          if (abs(det) > 1e-12) { vec3 T = -normalize((px * uy.y - py * ux.y) * sign(det)), B = -normalize((py * ux.x - px * uy.x) * sign(det)), F = normalize(cross(px, py)); if (dot(F, vViewPosition) < 0.) F = -F;
            if (vV.x > -.5) { float up = dot(cross(T, -B), F) < 0. ? -1. : 1.; vec3 leaf = normalize(T * twN.x * up - B * twN.y * up + F * twN.z); normal = normalize(normal * .95 + leaf * .75); }
            else if (vV.x > -1.5) { vec3 b = texture(uKitN, vec3(vU, ${K.bark}.0)).xyz * 2. - 1.; float k = 2.0 * (1. - smoothstep(9., 40., length(vViewPosition))); normal = normalize(normal + k * (b.x * T + b.y * B)); } } }`)
      .replace('vec3 irradiance = ( saturate( fr', `if (vV.x > -.5 || vV.x < -1.5) { vec3 hv = normalize(directLight.direction + geometryViewDir); reflectedLight.directDiffuse += directLight.color * saturate(fr) * (.030 * pow(saturate(dot(geometryNormal, hv)), 22.) + .012 * pow(1. - saturate(dot(geometryNormal, geometryViewDir)), 4.)) * vV.y; }
        vec3 irradiance = ( saturate( fr`);
  };
  m.customProgramCacheKey = () => `f015-town-tree-${depth ? 1 : 0}-3`; m.visible = false; return m;
}
export async function loadTwigs(renderer, shared, mats) { const [a, n] = await Promise.all([tex('twigs_a', true, renderer), tex('twigs_n', false, renderer)]); shared.uTwA.value = a; shared.uTwN.value = n; for (const m of mats) m.visible = true; }
/** 依區塊分組，畫面外的整塊略過；遠處的樹換成片數較少的版本 */
export function plantCrowns(crowns, items, material, depth, group) {
  const made = [], by = new Map(); for (const i of items) if (crowns.has(i.n)) { const v = Math.abs(Math.sin(i.m[12] * 12.99 + i.m[14] * 78.2) * 437.5) % 1, kind = v < 0.5 ? 0 : 1, k = `${i.n}|${kind}|${Math.floor(i.m[12] / BLOCK)}|${Math.floor(i.m[14] / BLOCK)}`; (by.get(k) ?? by.set(k, []).get(k)).push({ i, v }); }
  const shapes = new Map(), M = new THREE.Matrix4(), shape = (n, kind, far) => { const k = `${n}|${kind}|${far}`; if (!shapes.has(k)) shapes.set(k, grow(crowns.get(n), 4177 + 911 * kind + n.length * 37, far)); return shapes.get(k); };
  for (const [k, list] of by) {
    const [n, kind] = k.split('|'), N = list.length, pair = [0, 1].map((far) => {
      const base = shape(n, +kind, far), g = new THREE.BufferGeometry(); g.index = base.index; for (const a in base.attributes) g.setAttribute(a, base.attributes[a]);
      const tint = new Float32Array(N * 4), me = new THREE.InstancedMesh(g, material, N);
      list.forEach(({ i, v }, q) => { me.setMatrixAt(q, M.fromArray(i.m)); tint.set([v * 7.3 % 1, 0.86 + 0.24 * (v * 3.1 % 1), i.m[12], i.m[14]], q * 4); });
      g.setAttribute('iT', new THREE.InstancedBufferAttribute(tint, 4)); me.name = `disc-crown-${n}-${far}`; me.customDepthMaterial = depth; me.castShadow = me.receiveShadow = true; me.computeBoundingSphere(); return me;
    }), lod = Object.assign(new THREE.Group(), { isLOD: true, autoUpdate: true }); lod.name = `disc-crowns-${n}`; lod.add(...pair); pair[0].visible = !LITE; pair[1].visible = LITE;
    // 每棵樹各自依距離換版本：同一區塊裡只有走近的那幾棵用細緻的樹冠
    const mats = pair[0].instanceMatrix.array.slice(), tints = pair[0].geometry.attributes.iT.array.slice(), fine = new Uint8Array(N).fill(2), at = V(1e9);
    if (!LITE) lod.update = (camera) => {
      const e = camera.matrixWorld.elements; if ((e[12] - at.x) ** 2 + (e[13] - at.y) ** 2 + (e[14] - at.z) ** 2 < 2.25) return; at.set(e[12], e[13], e[14]);
      let changed = false; for (let q = 0; q < N; q++) { const o = q * 16, f = Math.hypot(e[12] - mats[o + 12], e[13] - mats[o + 13] - 3, e[14] - mats[o + 14]) < FAR + (fine[q] === 1 ? 5 : 0) ? 1 : 0; if (f !== fine[q]) { fine[q] = f; changed = true; } }
      if (!changed) return; const c = [0, 0];
      for (let q = 0; q < N; q++) { const w = fine[q] ? 0 : 1, p = pair[w], t = c[w]++; p.instanceMatrix.array.set(mats.subarray(q * 16, q * 16 + 16), t * 16); p.geometry.attributes.iT.array.set(tints.subarray(q * 4, q * 4 + 4), t * 4); }
      pair.forEach((p, w) => { p.count = c[w]; p.visible = c[w] > 0; p.instanceMatrix.needsUpdate = p.geometry.attributes.iT.needsUpdate = true; });
    };
    group.add(lod); made.push(lod);
  }
  return () => { for (const l of made.splice(0)) { l.removeFromParent(); for (const p of l.children) { p.geometry.dispose(); p.dispose(); } } };
}
