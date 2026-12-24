// 尼德拉特街上走動的人：走路、讓路、換裝都在共用 docs/shared/town-life，這裡只有本層的路線、人數與模型。
// 路線只在石板廣場與往霧林道的土路上；模型沿用第 24 層的四位路人（同一份檔案），手機由程式減面。
import * as T from '../floor-041/three.module.min.js';
import { createTownCrowd, fit, routeFrom } from '../../shared/town-life/index.js';
import { compile as peopleShader } from '../../shared/anime/people-light.js';
import { ROUTE } from './data.js';
import { blobMaterial } from './kit.js';
import { coarse } from './static-batch.js';

const ring = (r, n) => Array.from({ length: n }, (_, i) => [Math.cos(i / n * Math.PI * 2) * r, Math.sin(i / n * Math.PI * 2) * r]);
// 樓層平面座標（x 東, y 北），weight 是走這條路的人的比重
export const STREETS = [
  { id: 'ring', points: ring(14, 16), loop: true, weight: 60, dense: true },            // 繞轉移門一圈
  { id: 'gate-north', points: [[-20, 9], [0, 11.5], [20, 9]], weight: 30, dense: true },   // 門前、石碑南側
  { id: 'gate-south', points: [[-21, -7], [0, -10], [21, -7]], weight: 25, dense: true },  // 花圃前
  { id: 'north-street', points: [[-28.5, 26.5], [-35, 33.5], [-41, 38.4], ...ROUTE.slice(3, 7).map((p) => [p.x, p.y])], weight: 90, dense: true }, // 往霧林道的街，從攤位後面起（街口只容一人寬，不排人）
];
export const CROWD = { laptop: 12, phone: 4 }, POOL = 24, TOWN = 190; // 同時畫幾人、全鎮幾人、離廣場多遠以內才更新
const BODIES = ['f1', 'm1', 'f2', 'm2'].map((n) => ({ name: `crowd_${n}`, url: `../floor-024/crowd_${n}.glb` }));
// 手機兩種身形：近處全身 1/44 的小格、7 公尺外 1/24，各約 1,200 與 600 個三角形
const PHONE = BODIES.slice(0, 2).map((b) => ({ ...b, url: `${b.url}#44`, low: `${b.url}#24` }));
// 水鄉的亞麻、靛藍與苔綠，彩度低
const OUTFITS = [['E4DCC8', '45566B'], ['CFD6D4', '3A4A50'], ['D8CDB4', '5C6440'], ['DDD3C2', '6A4636'], ['C6CFC4', '4A5A4C'], ['E6D8BC', '37506A'], ['CDC4B8', '574A5E']];
const HAIR = ['1E1814', '3B2A1E', '5E3A22', '7A4A2C', '8E877C'];

/** 路線兩側各能走多寬；中間被擋住的路線不用 */
export function openRoutes(free) {
  const routes = STREETS.map((s) => routeFrom([], s));
  for (const r of routes) fit(r, free, 1.8);
  return routes.filter((r) => r.limit > 0);
}

// 街只有兩公尺寬：主角多算兩次，路人才會靠到最邊，不從身上穿過去
export const avoid = (me, others) => [...others, me, me];

export function createTownsfolk({ scene, camera, glb, collider, ground, low, shown = () => true }) {
  const me = { x: 0, y: 0 }, free = (x, y) => !collider.blocked(x, y, 0.4), routes = openRoutes(free);
  const frustum = new T.Frustum(), pv = new T.Matrix4(), body = new T.Sphere(new T.Vector3(), 1.1), dir = new T.Vector3();
  const load = async (url) => {
    const [file, cells] = url.split('#'), gltf = await glb.loadAsync(file);
    if (cells) gltf.scene.traverse((o) => { if (o.isSkinnedMesh) o.geometry = coarse(o.geometry, +cells); });
    return gltf;
  };
  const town = createTownCrowd({
    scene, routes, load, models: { laptop: low ? PHONE : BODIES, phone: PHONE }, caps: { laptop: low ? CROWD.phone : CROWD.laptop, phone: CROWD.phone },
    pool: POOL, reach: { laptop: 48, phone: 30 }, detail: 7, outfits: OUTFITS, hair: HAIR, shader: peopleShader, shown,
    ground: (x, z) => ground(x, -z), look: () => dir, quality: () => (low ? 'phone' : 'laptop'),
    seen: (x, y, z) => { body.center.set(x, y + 0.9, z); return frustum.intersectsSphere(body); },
  });
  // 腳下的接觸影：全部一次畫完
  const warm = new Set(); // 已經把貼圖與著色器準備好的身形
  const feet = new T.InstancedMesh(new T.PlaneGeometry(0.95, 0.95).rotateX(-Math.PI / 2), blobMaterial(), CROWD.laptop), at = new T.Object3D();
  feet.name = 'crowd-feet'; feet.frustumCulled = false; feet.count = 0; scene.add(feet);
  function shade(player) {
    const near = shown() ? town.crowd.members.filter((m) => m.fade > 0.1 && m.h !== undefined).map((m) => [Math.hypot(m.x - player.x, m.y + player.z), m]).sort((a, b) => a[0] - b[0]).slice(0, low ? CROWD.phone : CROWD.laptop)
      .filter(([d, m]) => { body.center.set(m.x, m.h, -m.y); return d < (low ? 27 : 45) && frustum.intersectsSphere(body); }) : [];
    near.forEach(([, m], i) => { at.position.set(m.x, m.h + 0.03, -m.y); at.scale.setScalar(m.fade); at.updateMatrix(); feet.setMatrixAt(i, at.matrix); });
    feet.count = near.length; feet.visible = near.length > 0; feet.instanceMatrix.needsUpdate = true;
  }
  return {
    ...town, routes, feet,
    /** player：主角的三維位置；hour：遊戲時刻；others：其他鎮民 [{x, y}] */
    update(player, hour, dt, others) {
      if (Math.hypot(player.x, player.z) > TOWN) { for (const m of town.meshes.values()) m.visible = false; feet.visible = false; return; }
      camera.updateMatrixWorld(); frustum.setFromProjectionMatrix(pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); camera.getWorldDirection(dir);
      town.update(player, hour, dt, low ? 'phone' : 'laptop', avoid(Object.assign(me, { x: player.x, y: -player.z }), others)); shade(player);
      // 模型一到就空畫一幀，之後第一次有人這種身形走進畫面才不會頓
      for (const m of town.meshes.values()) if (!warm.has(m) && shown()) { warm.add(m); m.visible = true; }
    },
  };
}
