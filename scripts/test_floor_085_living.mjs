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

const { STREETS, CROWD, POOL, openRoutes, avoid } = await import('../docs/demos/floor-085/townsfolk.js');
const { SPELL, FADE, spellAt, createWeather } = await import('../docs/demos/floor-085/weather.js');
const { bake, coarse, mergeByNode } = await import('../docs/demos/floor-085/static-batch.js');
const { routeDist } = await import('../docs/demos/floor-085/data.js');

test('街上的人只走廣場石板與土路；路中間被擋住的整條不用', () => {
  const all = openRoutes(() => true); assert.equal(all.length, STREETS.length);
  for (const s of STREETS) for (const [x, y] of s.points) assert.ok(Math.hypot(x, y) < 24 || routeDist(x, y) < 3, `${s.id} ${x},${y}`);
  assert.deepEqual(openRoutes((x, y) => !(Math.hypot(x, y) > 40)).map((r) => r.id), STREETS.filter((s) => s.id !== 'north-street').map((s) => s.id));
  assert.ok(CROWD.phone < CROWD.laptop && CROWD.laptop <= POOL);
  const me = { x: 1, y: 2 }, npc = { x: 5, y: 5 }; assert.deepEqual(avoid(me, [npc]), [npc, me, me]);
});

test('天氣每段頭尾漸變，換段的那一刻強度是零', () => {
  for (let i = 0; i < 400; i++) { assert.ok(spellAt(i * SPELL).k === 0); const mid = spellAt((i + 0.5) * SPELL); assert.equal(mid.k, mid.type === 'clear' ? 0 : 1); }
  let last = spellAt(0).k; for (let ms = 0; ms < SPELL * 6; ms += 250) { const { k } = spellAt(ms); assert.ok(Math.abs(k - last) <= 250 / FADE + 1e-9); last = k; }
});

test('晴天不動原本的光與霧，也不建立雨層；頭上有岩頂時雨天也一樣', () => {
  const camera = new T.PerspectiveCamera(), light = () => ({ fog: { near: 10, far: 100 }, sun: { intensity: 2 }, hemi: { intensity: 1 }, sky: new T.Color(1, 1, 1), ridges: [{ material: { opacity: 0 } }] });
  for (const [want, covered] of [['clear', false], ['rain', true], ['fog', true]]) {
    const w = createWeather({ scene: new T.Scene(), camera, low: false, want }), l = light(); w.update(0.016, { hour: 12, covered, mist: 0, light: l });
    assert.equal(w.layer, null); assert.deepEqual([l.fog.near, l.fog.far, l.sun.intensity, l.sky.r, l.ridges[0].material.opacity], [10, 100, 2, 1, 1]);
  }
});

test('合併小道具：三角形數、位置與每個實例的顏色都不變', () => {
  const scene = new T.Scene(), mat = new T.MeshStandardMaterial(), box = new T.BoxGeometry(), a = new T.InstancedMesh(box, mat, 2), b = new T.Mesh(box, mat), nodes = [{ id: 'l', x: -50, y: 0 }, { id: 'r', x: 50, y: 0 }];
  a.name = 'p:a'; b.name = 'p:b'; b.position.set(40, 0, 3); a.setMatrixAt(0, new T.Matrix4().makeTranslation(-40, 0, 0)); a.setMatrixAt(1, new T.Matrix4().makeTranslation(45, 0, 0)); a.setColorAt(0, new T.Color(1, 0, 0)); a.setColorAt(1, new T.Color(0, 1, 0));
  scene.add(a, b); const list = [a, b]; mergeByNode(scene, [list], nodes, 'm', { tint: true });
  assert.equal(list.length, 2); assert.equal(list.reduce((s, m) => s + m.geometry.index.count / 3, 0), 36);
  const left = list.find((m) => m.name === 'm:l').geometry; assert.deepEqual([...left.attributes.color.array.slice(0, 3)], [1, 0, 0]); left.computeBoundingBox(); assert.equal(left.boundingBox.min.x, -40.5);
  const right = list.find((m) => m.name === 'm:r').geometry.attributes.color.array; assert.deepEqual([...right.slice(0, 3), ...right.slice(-3)], [0, 1, 0, 1, 1, 1]);
  const ball = new T.SphereGeometry(1, 48, 32), less = coarse(ball, 10); assert.ok(less.index.count < ball.index.count / 2 && less.attributes.position === ball.attributes.position); assert.ok(bake([{ geo: ball, matrix: new T.Matrix4() }], ['position']).index.count === ball.index.count);
});

const { PlayerCombat, PLAYER, STATUS } = await import('../docs/demos/floor-085/combat.js');

test('異常狀態：總扣血量是每秒扣血 × 秒數，與畫面更新率無關；時間到就解除，再中一次重新計時', () => {
  for (const id of ['bleed', 'poison']) for (const fps of [20, 30, 60, 144]) {
    const p = new PlayerCombat(), S = STATUS[id]; let sum = 0; p.fx.apply(id);
    for (let i = 0; i < fps * (S.dur + 1); i++) sum += p.tick(1 / fps);
    assert.equal(sum, S.dps * S.dur, `${id} ${fps}`); assert.equal(p.hp, PLAYER.hp - sum); assert.deepEqual(p.status, {});
  }
  const p = new PlayerCombat(); p.fx.apply('slow'); for (let i = 0; i < 60; i++) p.tick(0.05); p.fx.apply('slow'); for (let i = 0; i < 60; i++) p.tick(0.05);
  assert.equal(p.speedMul(), STATUS.slow.mul); assert.ok(p.dodge(), '緩速時仍可翻滾');
  p.fx.apply('stun'); assert.ok(!p.canAct()); for (let i = 0; i < 21; i++) p.tick(0.05); assert.ok(p.canAct()); assert.ok(p.fx.apply('stun'));
  for (const v of p.fx.view()) assert.ok(v.name && v.glyph && v.text && v.share <= 1);
  p.hp = 5; p.fx.apply('bleed'); for (let i = 0; i < 30; i++) p.tick(0.05); assert.ok(p.dead); p.reset(); assert.deepEqual([p.status, p.hp], [{}, PLAYER.hp]);
});

test('每種魔物一個特色；格擋、彈開與翻滾都不會中', () => {
  assert.deepEqual(Object.fromEntries(Object.entries(FOE_STATS).map(([k, s]) => [k, s.status || []])), { treefolk: ['slow'], mushroom: ['poison', 'spore'], crab: ['poison'], freshcrab: [] });
  const p = new PlayerCombat(); p.tick(1); p.guard(true); p.tick(1); p.incoming({ dmg: 100, status: 'slow' }); p.guard(false); p.tick(1); p.dodge(); p.incoming({ dmg: 100, status: 'slow' });
  assert.deepEqual(p.status, {});
});

const { ELITE, statsOf, mayStand, createElites } = await import('../docs/demos/floor-085/elites.js');
const { DROPS, ITEMS, rollDrops } = await import('../docs/demos/floor-085/drops.js');
const { KEYS } = await import('../docs/demos/floor-085/save.js');
const { NODES } = await import('../docs/demos/floor-085/data.js');

test('菁英只是強一點：名字、體力、攻擊與大小；出招時間、追擊速度與特色不變，畫出來的範圍也跟著放大', () => {
  for (const [kind, S] of Object.entries(FOE_STATS)) {
    const E = statsOf({ kind, elite: true }); assert.equal(statsOf({ kind, elite: false }), S);
    assert.equal(E.name, `${S.name} [菁英]`); assert.ok(E.hp > S.hp && E.hp <= S.hp * 2 && E.atk > S.atk && E.atk <= S.atk * 1.25);
    for (const k of ['tele', 'chase', 'cd', 'aggro', 'status', 'aoe']) assert.equal(E[k], S[k]);
    assert.ok(E.atk < PLAYER.hp / 5, '五下打不死主角'); const a = foeArea(kind, 0, 0, 0, ELITE.size); assert.ok(Math.abs(a.radius - (E.reach + (S.aoe ? 0 : 0.4))) < 1e-9);
  }
});

test('菁英：一區一隻、擊倒後十分鐘不再出現且重開網頁照算、不站在傳送點旁', () => {
  const far = [5000, 5000], box = new Map(), store = { getItem: (k) => box.get(k) ?? null, setItem: (k, v) => box.set(k, v) };
  let t = 1e12, dice = 0; const make = (want) => createElites({ store, now: () => t, random: () => dice, want }), foe = (zone, x = far[0]) => ({ kind: 'crab', zone, hx: x, hy: far[1] });
  let e = make(); const a = foe('lake'), b = foe('lake'), c = foe('maze');
  assert.deepEqual([e.roll(a), e.roll(b), e.roll(c)], [true, false, true]); dice = ELITE.chance; assert.ok(!e.roll(foe('shroud'))); dice = 0;
  e.fell(b); assert.equal(box.has(KEYS.elites), false, '不是菁英的不算'); e.fell(a); assert.ok(!e.roll(a));
  e = make(); assert.ok(!e.roll(foe('lake'))); assert.ok(e.roll(foe('maze'))); t += ELITE.cooldown; assert.ok(e.roll(foe('lake')));
  box.set(KEYS.elites, JSON.stringify({ lake: t * 2 })); e = make(); assert.ok(!e.roll(foe('lake'))); t += ELITE.cooldown; assert.ok(e.roll(foe('lake')), '時鐘調回去也只等一輪');
  for (const bad of ['{', '[1]', 'null', '{"lake":"x"}']) { box.set(KEYS.elites, bad); assert.ok(make().roll(foe('lake')), bad); }
  assert.ok(!make('none').roll(foe('lake'))); dice = 0.99; assert.ok(make('all').roll(foe('lake')));
  for (const n of NODES) for (const kind of Object.keys(FOE_STATS)) assert.ok(!mayStand(kind, n.x + 17, n.y));
});

test('菁英掉落：最常見的那樣必得，稀有的機率 2.5 倍；一般魔物的掉落不變', () => {
  for (const kind of Object.keys(FOE_STATS)) {
    assert.deepEqual(rollDrops(kind, () => 0.99), []); assert.deepEqual(rollDrops(kind, () => 0.99, ELITE).map((d) => d.item), [DROPS[kind][0][0]]);
    const r = rng(9); let rare = 0; const N = 40000, row = DROPS[kind].find((d) => ITEMS[d[0]].rarity === 'rare'); for (let i = 0; i < N; i++) rare += rollDrops(kind, r, ELITE).some((d) => d.item === row[0]);
    assert.ok(Math.abs(rare / N / row[1] - ELITE.rare) < 0.25, `${kind} ${rare / N}`);
  }
});

const { createBladeLight, cutAt } = await import('../docs/demos/floor-085/blade-light.js');

test('劍光只在出招的那幾步出現，揮完就收起來；突刺畫直光，手機少一次繪製', () => {
  const move = { hits: [[7, 13]] }, stab = { hits: [[7, 13], [20, 24]], thrust: [false, true] };
  assert.deepEqual([4, 5, 13, 14].map((s) => cutAt(move, s)), [-1, 0, 0, -1]); assert.equal(cutAt(stab, 19), 1); assert.equal(cutAt({}, 5), -1);
  for (const low of [false, true]) {
    const scene = new T.Scene(), camera = new T.PerspectiveCamera(), b = createBladeLight({ scene, camera, low }); assert.equal(b.g.children.length, low ? 2 : 3);
    const swing = (m, step) => (h, t) => { h.set(0, 1, 0); t.set(Math.sin(step / 5), 1.5, Math.cos(step / 5)); return { move: m, step }; }, rest = () => null;
    for (let i = 0; i < 30; i++) b.update(1 / 60, 'kirito', rest); assert.ok(!b.g.visible);
    for (let s = 0; s < 14; s++) b.update(1 / 60, 'asuna', swing(move, s)); assert.ok(b.g.visible && b.g.children[0].geometry.drawRange.count > 0);
    b.hit(new T.Vector3(1, 1, 1), 1, 0, 'yuuki', true); b.update(1 / 60, 'yuuki', rest); assert.equal(b.g.children[1].count, 1);
    for (let i = 0; i < 40; i++) b.update(1 / 60, 'kirito', rest); assert.ok(!b.g.visible && b.cut === -1);
    for (let s = 18; s < 22; s++) b.update(1 / 60, 'asuna', swing(stab, s)); assert.ok(b.g.children[1].count >= 1 && b.g.children[0].geometry.drawRange.count === 0);
  }
});

test('腳步聲看腳下是什麼：廣場與橋面是石面、土路與湖岸是泥沙、其餘草地、水裡是水聲', async () => {
  const { stepAt } = await import('../docs/demos/floor-085/sfx.js'), { ROUTE, LAKE, signedDist, heightAt, WATER_LEVEL, walkable } = await import('../docs/demos/floor-085/data.js');
  assert.equal(stepAt(0, -12, 'nidrat'), 'step-stone'); assert.equal(stepAt(40, -40, 'nidrat'), 'step-grass');
  const p = ROUTE[5]; assert.equal(stepAt(p.x, p.y, 'nidrat'), 'step-mud'); assert.equal(stepAt(p.x + 12, p.y + 12, 'shroud'), 'step-grass');
  for (const id of ['grotto', 'sluice', 'hall']) { const n = NODES.find((m) => m.id === id); if (heightAt(n.x, n.y) > WATER_LEVEL) assert.equal(stepAt(n.x, n.y, id), 'step-stone', id); }
  const seen = new Set(); const n = NODES.find((m) => m.id === 'lake'), r = rng(3);
  for (let i = 0; i < 4000; i++) { const x = n.x + r() * 160 - 80, y = n.y + r() * 160 - 80; if (!walkable(x, y)) continue; const k = stepAt(x, y, 'lake'); seen.add(k); if (signedDist(x, y, LAKE) > 7 && k === 'step-water') assert.ok(heightAt(x, y) < WATER_LEVEL); }
  assert.deepEqual([...seen].sort(), ['step-grass', 'step-mud', 'step-water']);
});

test('街坊的作息：商販不動，換過的地方離傳送門、旅店與整備鋪都有距離', async () => {
  const { FOLK, placeOf, SPOTS } = await import('../docs/demos/floor-085/quest.js');
  for (const def of FOLK) for (const hour of [6, 12, 21]) {
    const p = placeOf(def, hour); if (def.id === 'vendor') assert.deepEqual([p.x, p.y], [def.x, def.y]);
    assert.ok(Math.hypot(p.x, p.y) > 8 + (p.r || 0)); for (const id of ['inn', 'cobbler', 'heqing', 'barrel']) assert.ok(Math.hypot(p.x - SPOTS[id].x, p.y - SPOTS[id].y) > 5, `${def.id} ${hour} ${id}`);
  }
  assert.equal(new Set([6, 12, 21].map((h) => JSON.stringify(placeOf(FOLK.find((f) => f.id === 'fisher'), h)))).size, 3);
});
