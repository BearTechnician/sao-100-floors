// 攻擊預兆：範圍、畫法與命中判定都用共用的 ground-warn（docs/shared/ground-warn），畫出來的就是會打到的。
// 共用的預警是一片水平面，本層地面高低不平，所以這裡把平面切細、每個頂點貼著地面，永遠在鞋底下；水平方向的形狀不變。
import * as T from '../floor-041/three.module.min.js';
import { createGroundWarn } from '../../shared/ground-warn/ground-warn.js';
import { LIFT, onFloor } from './kit.js';
import { FOE_STATS } from './combat.js';

const CELLS = 16, SIDE = CELLS + 1; // 半徑 3.8 公尺時每格約 0.5 公尺，512 個三角形、一次繪製
const EDGE = 0.1; // 相鄰兩點之間高度突然差超過這麼多公尺，就是台階的邊

/** 魔物這一擊會打到的範圍（共用 ground-warn 的 area）。(x, y) 是樓層平面，yaw 是模型朝向，size 是體型倍率 */
export function foeArea(kind, x, y, yaw, size = 1) {
  const S = FOE_STATS[kind];
  return S.aoe ? { x, z: -y, radius: S.reach * size } : { x, z: -y, radius: S.reach * size + 0.4, facing: yaw, halfAngle: 1.1 };
}

/** ground(x, y)：標示鋪在哪個高度。g 是畫面上的網格，沒有預兆時不顯示 */
export function createMark({ scene, ground, color, calm = false }) {
  const warn = createGroundWarn({ THREE: T, scene, color, calm, lift: LIFT }), g = warn.mesh;
  g.geometry.dispose();
  g.geometry = new T.PlaneGeometry(2.04, 2.04, CELLS, CELLS).rotateX(-Math.PI / 2);
  g.geometry.boundingSphere = new T.Sphere(new T.Vector3(), 2.2); // 高度寫在頂點裡，外接球放寬
  onFloor(g.material); g.renderOrder = 4;
  const p = g.geometry.attributes.position, flat = p.array.slice(), v = new T.Vector3(), high = new Float32Array(p.count), move = new Float32Array(p.count);
  const at = (x, z) => { v.set(x, 0, z).applyMatrix4(g.matrix); return ground(v.x, -v.z); };
  // 台階的邊落在 i、j 兩點之間：把較近的那個頂點移到邊上（高的那一側），標示才會沿著邊緣摺下去，不會切成鋸齒
  function snap(i, j) {
    if (Math.abs(high[i] - high[j]) < EDGE) return;
    let a = 0, b = 1, ha = high[i], hb = high[j]; const ax = flat[i * 3], az = flat[i * 3 + 2], dx = flat[j * 3] - ax, dz = flat[j * 3 + 2] - az;
    for (let n = 0; n < 7; n++) {
      const m = (a + b) / 2, h = at(ax + dx * m, az + dz * m);
      if (Math.abs(h - ha) > Math.abs(hb - h)) { b = m; hb = h; } else { a = m; ha = h; }
      if (Math.abs(ha - hb) < EDGE) return; // 只是斜坡
    }
    const t = ha > hb ? a : b, k = t < 0.5 ? i : j, far = Math.min(t, 1 - t);
    if (far >= move[k]) return;
    move[k] = far; p.setXYZ(k, ax + dx * t, Math.max(ha, hb), az + dz * t);
  }
  function drape() {
    g.updateMatrix(); move.fill(1);
    for (let i = 0; i < p.count; i++) p.setXYZ(i, flat[i * 3], high[i] = at(flat[i * 3], flat[i * 3 + 2]), flat[i * 3 + 2]);
    for (let i = 0; i < p.count; i++) { if ((i + 1) % SIDE) snap(i, i + 1); if (i + SIDE < p.count) snap(i, i + SIDE); }
    for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + LIFT - g.position.y);
    p.needsUpdate = true;
  }
  return {
    g,
    get area() { return warn.area; },
    get active() { return warn.active; },
    show(area) { warn.show({ ...area, y: ground(area.x, -area.z) }); drape(); },
    // 蓄力中被擊退：標示跟著魔物走
    follow(area) { const a = warn.area; if (!a || (a.x === area.x && a.z === area.z)) return; warn.follow({ x: area.x, z: area.z, y: ground(area.x, -area.z) }); drape(); },
    covers: (x, y) => warn.covers(x, -y),
    progress: warn.progress, land: warn.land, cancel: warn.cancel, update: warn.update,
  };
}
