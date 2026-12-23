/**
 * The steel of the castle at the edge of Floor 31 (lore/world-charter.md, lore/STRATA_BIBLE.md): riveted pillars round the rim that
 * carry the next floor, the underside of that floor high above the edge, and the truss that holds the rock of this one.
 * Between them the edge stays open to the sky. Towards the middle the underside fades into the artificial sky.
 * All of it is one mesh and one draw call; nothing here is solid or casts a shadow. Units: metres; the grass is at y = -0.1.
 */
import * as THREE from 'three';
import { YARDS } from '../materials/mud-ground.js';
import { move } from './stonework.js';

/** Height of the underside: sky_dome_ceiling_height_m in floors/floor-031/environment.yaml. */
export const CEILING = 400;
export const PILLARS = 10;
const FOOT = { r: 353, y: -95 };          // the pillars stand clear of the rock and rise out of the clouds
const HEAD = 326;                         // the next floor is a little smaller, so they lean inwards
const LOOKOUT = Math.atan2(YARDS.lookout.z, YARDS.lookout.x);
/** Directions of the pillars; the lookout faces the gap between two of them. */
export const pillarAngles = () => Array.from({ length: PILLARS }, (_, k) => LOOKOUT + ((k + 0.5) / PILLARS) * Math.PI * 2);

/** Steel plates with seams, rivets and streaks of rust; one tile is 8 m. */
function plates() {
  const size = 256; const canvas = document.createElement('canvas'); canvas.width = canvas.height = size; const c = canvas.getContext('2d');
  let seed = 31107; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  c.fillStyle = '#8d9499'; c.fillRect(0, 0, size, size);
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { const v = 128 + rnd() * 40; c.fillStyle = `rgba(${v},${v + 4},${v + 8},0.7)`; c.fillRect(i * 128, j * 128, 128, 128); }
  for (let i = 0; i < 70; i++) { const x = rnd() * size; const y = Math.floor(rnd() * 2) * 128 + 4; const long = 20 + rnd() * 90; const g = c.createLinearGradient(0, y, 0, y + long); g.addColorStop(0, `rgba(96,62,40,${0.12 + rnd() * 0.3})`); g.addColorStop(1, 'rgba(96,62,40,0)'); c.fillStyle = g; c.fillRect(x, y, 1 + rnd() * 5, long); }
  c.fillStyle = '#3a3f44'; for (const at of [0, 128]) { c.fillRect(at, 0, 3, size); c.fillRect(0, at, size, 3); }
  for (const at of [0, 128]) for (let k = 8; k < size; k += 16) for (const off of [10, 121]) for (const [x, y] of [[at + off, k], [k, at + off]]) { c.fillStyle = '#4b5157'; c.beginPath(); c.arc(x + 1, y + 1, 3.2, 0, 7); c.fill(); c.fillStyle = '#c3c9cd'; c.beginPath(); c.arc(x, y, 2.4, 0, 7); c.fill(); }
  const map = new THREE.CanvasTexture(canvas); map.wrapS = map.wrapT = THREE.RepeatWrapping; map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; return map;
}

/** Collects quads; `part`: 0 = truss, 1 = pillar, 2 = underside. */
function collector() {
  const position = []; const normal = []; const uv = []; const part = []; const index = []; const n = new THREE.Vector3(); const e = new THREE.Vector3();
  const quad = (a, b, c, d, kind, scale = 8) => { // counter-clockwise from the outside
    n.subVectors(b, a).cross(e.subVectors(d, a)).normalize(); const k = position.length / 3; const w = a.distanceTo(b) / scale; const h = a.distanceTo(d) / scale;
    for (const p of [a, b, c, d]) { position.push(p.x, p.y, p.z); normal.push(n.x, n.y, n.z); part.push(kind); }
    uv.push(0, 0, w, 0, w, h, 0, h); index.push(k, k + 1, k + 2, k, k + 2, k + 3);
  };
  const up = new THREE.Vector3(0, 1, 0);
  /** Bar from a to b: four sides, no ends. */
  const bar = (a, b, w, h, kind) => {
    const along = b.clone().sub(a).normalize(); const side = along.clone().cross(up).normalize().multiplyScalar(w / 2); const top = side.clone().cross(along).normalize().multiplyScalar(h / 2);
    const at = (p, s, t) => p.clone().addScaledVector(side, s).addScaledVector(top, t); const ring = [[1, -1], [1, 1], [-1, 1], [-1, -1]];
    ring.forEach(([s, t], i) => { const [s2, t2] = ring[(i + 1) % 4]; quad(at(a, s, t), at(b, s, t), at(b, s2, t2), at(a, s2, t2), kind); });
  };
  const geometry = () => {
    const g = new THREE.BufferGeometry(); const set = (name, list, size) => g.setAttribute(name, new THREE.Float32BufferAttribute(list, size));
    set('position', position, 3); set('normal', normal, 3); set('uv', uv, 2); set('part', part, 1); g.setIndex(index); return g;
  };
  return { quad, bar, geometry };
}

const at = (a, r, y) => new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);

function pillar({ quad, bar }, angle) {
  const sides = 10; const spot = (y) => at(angle, FOOT.r + (HEAD - FOOT.r) * ((y - FOOT.y) / (CEILING - FOOT.y)), y);
  const ring = (y, r) => { const c = spot(y); return Array.from({ length: sides }, (_, k) => { const a = (k / sides) * Math.PI * 2; return new THREE.Vector3(c.x + Math.cos(a) * r, y, c.z + Math.sin(a) * r); }); };
  const skin = (low, high) => low.forEach((p, k) => { const q = (k + 1) % sides; quad(low[q], p, high[k], high[q], 1); });
  const steps = [[FOOT.y, 8.2], [34, 7], [150, 6], [CEILING, 5.4]];                                                                           // thinner at every step
  for (let i = 1; i < steps.length; i++) skin(ring(steps[i - 1][0], steps[i - 1][1]), ring(steps[i][0], steps[i - 1][1]));
  for (const [y, r] of [[-14, 8.2], [30, 8.2], [92, 7], [146, 7], [270, 6]]) { const [a, b] = [ring(y, r + 1.2), ring(y + 5, r + 1.2)]; skin(ring(y - 1.4, r), a); skin(a, b); skin(b, ring(y + 6.4, r - 1.4)); }   // collars
  for (let k = 0; k < 4; k++) { const a = angle + Math.PI / 4 + (k * Math.PI) / 2; const rib = (y, r) => spot(y).add(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r)); bar(rib(FOOT.y, 8.4), rib(32, 8.4), 1.5, 1.5, 1); bar(rib(32, 7.3), rib(CEILING - 6, 6.1), 1.4, 1.4, 1); }   // ribs
  skin(ring(CEILING - 34, 5.4), ring(CEILING, 17));                                                                                        // head
  for (const y of [-12, -31]) bar(spot(y), at(angle, 334, y), 3, 3.4, 1);                                                                    // held by the rock
}

/** Two rings with struts between them, half sunk in the cliff, so that the steel shows where the rock has broken away. */
function truss({ bar }) {
  const n = 80; const [high, low] = [[345.5, -14], [344, -31]]; const p = ([r, y], k) => at((k / n) * Math.PI * 2, r, y);
  for (let k = 0; k < n; k++) { bar(p(high, k), p(high, k + 1), 1.5, 2.4, 0); bar(p(low, k), p(low, k + 1), 1.5, 2, 0); bar(k % 2 ? p(high, k) : p(low, k), k % 2 ? p(low, k + 1) : p(high, k + 1), 0.9, 1, 0); }
}

function underside({ quad, bar }) {
  const n = 40; const rings = [205, 250, 296, 346]; const dir = (k) => (k / n) * Math.PI * 2;
  for (let k = 0; k < n; k++) {
    for (let i = 0; i < 3; i++) quad(at(dir(k + 1), rings[i], CEILING), at(dir(k), rings[i], CEILING), at(dir(k), rings[i + 1], CEILING), at(dir(k + 1), rings[i + 1], CEILING), 2, 32);
    quad(at(dir(k + 1), 346, CEILING), at(dir(k), 346, CEILING), at(dir(k), 346, CEILING + 26), at(dir(k + 1), 346, CEILING + 26), 2, 32);   // the edge of the next floor
    if (k % 2 === 0) bar(at(dir(k), 344, CEILING - 4), at(dir(k), 215, CEILING - 4), 4, 9, 2);
    for (const r of [262, 318]) bar(at(dir(k), r, CEILING - 3), at(dir(k + 1), r, CEILING - 3), 3.4, 7, 2);
  }
}

/** The mesh; the scene owns it. */
export function createSteelRim() {
  const parts = collector(); pillarAngles().forEach((a) => pillar(parts, a)); truss(parts); underside(parts);
  const material = new THREE.MeshStandardMaterial({ map: plates(), color: 0x7f8890, roughness: 0.62, metalness: 0.35, transparent: true, alphaTest: 0.02 });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = `attribute float part;\nvarying vec4 vRim;\n${shader.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\nvRim = vec4(position, part);');
    // The underside dissolves into the sky inwards. Seen from outside the floor (the overview), the pillars in front step aside.
    shader.fragmentShader = `varying vec4 vRim;\n${shader.fragmentShader}`.replace('#include <map_fragment>', `#include <map_fragment>
      if (vRim.w > 1.5) diffuseColor.a *= smoothstep(212.0, 305.0, length(vRim.xz)) * 0.94;
      if (vRim.w > 0.5) { float away = length(cameraPosition.xz); diffuseColor.a *= 1.0 - smoothstep(350.0, 400.0, away) * smoothstep(-60.0, 60.0, dot(vRim.xz, cameraPosition.xz) / max(away, 1.0)); }`);
  };
  material.customProgramCacheKey = () => 'floor31-steel-rim';
  const mesh = new THREE.Mesh(parts.geometry(), material); mesh.name = 'steel_rim'; mesh.castShadow = mesh.receiveShadow = false; mesh.renderOrder = 1;
  return mesh;
}

// ---------- railings, drawn with the builder of building-kit.js ----------

/** Riveted steel railing from a to b ([x, y, z]). */
export function steelRail(kit, a, b, { height = 1.15, gap = 1.9, posts = true } = {}) {
  const A = new THREE.Vector3(...a); const B = new THREE.Vector3(...b); const n = Math.max(1, Math.round(A.distanceTo(B) / gap)); const up = (p, y) => [p.x, p.y + y, p.z]; const yaw = Math.atan2(B.x - A.x, B.z - A.z);
  kit.beam(up(A, height), up(B, height), 0.13, 0.15, 'steel'); for (const y of kit.detail ? [0.3, 0.58, 0.86] : [0.45, 0.8]) kit.beam(up(A, y), up(B, y), 0.05, 0.07, 'iron');
  if (!posts) return;
  for (let i = 0; i <= n; i++) {
    const p = A.clone().lerp(B, i / n); kit.box('iron', [0.16, height, 0.22], up(p, height / 2), [0, yaw, 0]); kit.box('iron', [0.34, 0.07, 0.42], up(p, 0.035), [0, yaw, 0]);
    if (kit.detail) for (const y of [0.3, 0.58, 0.86]) for (const s of [-1, 1]) kit.box('steel', [0.05, 0.05, 0.05], [p.x + Math.cos(yaw) * s * 0.1, p.y + y, p.z - Math.sin(yaw) * s * 0.1], [0, yaw, 0]);
  }
}

/** What is left of the old railing at the edge of the wood: x along the edge, +z over the drop. */
function brokenRail(kit) {
  steelRail(kit, [-5, 0, 0], [-1.2, 0, 0]); kit.beam([-1.2, 1.15, 0], [0.7, 0.35, 0.5], 0.13, 0.15, 'steel'); kit.beam([-1.2, 0.58, 0], [0.2, 0.2, 0.25], 0.05, 0.07, 'iron');
  kit.box('iron', [0.16, 1.1, 0.22], [1.5, 0.42, 0.25], [0.5, 0, 0.35]); steelRail(kit, [3, 0, 0], [5, 0, 0], { gap: 2 });
}

/** [name, draw(kit), matrix, centre, distance of the detailed version], as outskirtWorks(). `rim(a)` = distance of the edge in that direction. */
export function rimRailings(rim) {
  return [0.18, 0.31, 0.44, 0.54, 0.77, -0.1, -0.34].map((off) => {
    const a = off; const r = rim(a) - 2.4; const p = at(a, r, -0.12);
    return ['edge-rail', brokenRail, move(p.x, p.y, p.z, Math.PI / 2 - a), p.clone().setY(1), 40, 'field'];
  });
}
