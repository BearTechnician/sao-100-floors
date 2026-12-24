/**
 * Trap Corridor (雙徽要塞：機關走廊): the gate passage from the middle ward to the Twin-Crest Sanctum. A room of interiors.js.
 * Nine vaulted bays with winches in the niches and arrow slits in the walls. README of the floor, act 3: hidden crossbows and mixed poison
 * smoke (route 1), the barricade of the frenzied guard (route 2).
 * One stretch, one lesson, a safe bay after each: a pressure plate that makes the walls shoot; three swinging axes; falling blades with a
 * plate between them; then all of it, with crow heads that breathe poison. Every machine is big, moves where one can see it and leaves
 * traces, and only the plate waits for a mistake. The rest runs on a fixed clock. Whoever is hit goes back to the last safe bay; there is
 * no damage here, because the page has no hit points yet. The red marks on the floor are Shen Shuang's intelligence: the walking player
 * sees them only on the side of Order.
 * Units: metres. One walks from z = +28 to z = -34.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mulberry32 } from '../assets/architecture/building-kit.js';
import { armourStand, hangBanner, sheet, shieldPart } from './interiors.js';
import { archDoor, archPanel, bars, brazier, chain, drum, move, torch, voussoirs, weaponRack } from '../assets/architecture/stonework.js';

const HALF = 3.9; const BAY = 7; const BAYS = 9; const FROM = 28; const TO = FROM - BAY * BAYS;
const PIER = 0.7; const SPRING = 4.3; const WALL = 6.6; const RISE = 2.2;       // depth of the pillars; feet of arches and vault
const SLIT = 2.15;                                                               // arrow slits, metres from the middle of a bay
const RAISED = 4.95;                                                             // point of a raised blade
const middle = (bay) => FROM - BAY * (bay + 0.5);

/** `at`: seconds this trap is ahead of the first of its kind. A volley has no clock: it answers to its plate. */
const TRAPS = [
  { kind: 'volley', z: middle(1) },
  { kind: 'swing', z: middle(3) + 2.1, at: 0 }, { kind: 'swing', z: middle(3), at: 1.05 }, { kind: 'swing', z: middle(3) - 2.1, at: 2.1 },
  { kind: 'blade', z: -7, at: 0 }, { kind: 'volley', z: middle(5) }, { kind: 'blade', z: -14, at: 2.2 },
  { kind: 'blade', z: -21, at: 0.9 }, { kind: 'gas', x: 2.5, z: middle(7) + SLIT, at: 1.3 }, { kind: 'swing', z: middle(7), at: 0.5 }, { kind: 'gas', x: -2.5, z: middle(7) - SLIT, at: 3.9 }, { kind: 'blade', z: -28, at: 3.2 },
];
const CLOCK = { volley: { warn: 0.55, hit: 0.45, rest: 1.2 }, gas: { period: 5.2, warn: 1, hit: 2.1 }, blade: { period: 5.2, warn: 1.1, hit: 1.5 }, swing: { period: 3.2 } };
const SLAM = 0.1;                                                                // share of `hit` in which a blade falls; afterwards it only bars the way
const BAND = 0.55; const CLOUD = 1.75; const PLATE = { x: 1.15, z: 0.85 }; const SPREAD = 2.3;
const SWING = { pivot: 8.2, arm: 6.95, reach: 2.8, half: 0.85, thick: 0.42 };    // arm: from the axle to the middle of the blade
const BOLT_HEIGHTS = [1.35, 1.75, 2.15, 2.55];
/** Bays where nothing can hit; `z` of the spot to go back to. */
const SAFE = [0, 2, 4, 6, 8].map((bay) => ({ from: middle(bay) + 2.6 + (bay ? 0 : 9), to: middle(bay) - 2.6 - (bay === 8 ? 9 : 0), z: middle(bay) }));
const LEVER = { x: HALF - 1, z: middle(8) };

/** What a trap does at time t: warn 0..1 before it goes off, hit 0..1 while it is dangerous (otherwise 0). `pressed`: when its plate went down. */
export function trapPhase({ kind, at }, t, pressed = -99) {
  if (kind === 'swing') return { warn: 1, hit: 1 };
  const { period, warn, hit } = CLOCK[kind];
  if (kind === 'volley') { const since = t - pressed; return since < warn ? { warn: since / warn, hit: 0 } : since < warn + hit ? { warn: 1, hit: (since - warn) / hit || 1e-6 } : { warn: 0, hit: 0 }; }
  const left = period - ((t + at) % period);
  if (left <= hit) return { warn: 1, hit: 1 - left / hit || 1e-6 };
  return { warn: left <= hit + warn ? 1 - (left - hit) / warn : 0, hit: 0 };
}
/** Angle of a swinging axe; its blade is over x = arm * sin(angle). */
const swingAngle = ({ at }, t) => Math.asin(SWING.reach / SWING.arm) * Math.sin(((t + at) / CLOCK.swing.period) * Math.PI * 2);
const swingX = (trap, t) => SWING.arm * Math.sin(swingAngle(trap, t));
export const onPlate = (trap, { x, z }) => trap.kind === 'volley' && Math.abs(x) < PLATE.x && Math.abs(z - trap.z) < PLATE.z;
export function caught(trap, { x, z }, t) {
  if (trap.kind === 'gas') return Math.hypot(x - trap.x, z - trap.z) < CLOUD;
  if (trap.kind === 'swing') return Math.abs(z - trap.z) < SWING.thick && Math.abs(x - swingX(trap, t)) < SWING.half;
  return Math.abs(z - trap.z) < (trap.kind === 'volley' ? SPREAD : BAND);
}
const plateIn = (bay) => TRAPS.some((trap) => trap.kind === 'volley' && trap.z === middle(bay));

function stakes(kit, x0, x1, z, seed) {   // cheval de frise with shields tied to it
  const y = 0; const rng = mulberry32(seed);
  kit.beam([x0, y + 0.75, z], [x1, y + 0.75, z], 0.2, 0.2);
  for (let x = x0 + 0.2; x < x1; x += 0.42) for (const s of [-1, 1]) kit.beam([x, y - 0.02, z - s * 0.55], [x + (rng() - 0.5) * 0.2, y + 1.55 + rng() * 0.25, z + s * 0.6], 0.09, 0.09);
  for (let x = x0 + 0.6; x < x1 - 0.3; x += 1.15) shieldPart(kit, [x, y + 0.75, z + 0.62], [-0.15, 0, (rng() - 0.5) * 0.3], 1.05);
}

/** Hand winch for a grille, in a niche: seen from +z, standing at y = 0. */
function winch(kit) {
  for (const s of [-1, 1]) { kit.box('iron', [0.1, 0.95, 0.5], [s * 0.56, 0.47, 0]); kit.push('iron', new THREE.CylinderGeometry(0.4, 0.4, 0.07, 16).rotateZ(Math.PI / 2), [s * 0.44, 0.62, 0.02]); }
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; kit.box('iron', [0.08, 0.1, 0.09], [0.44, 0.62 + Math.cos(a) * 0.43, 0.02 + Math.sin(a) * 0.43], [a, 0, 0]); }
  kit.push('timber', new THREE.CylinderGeometry(0.2, 0.2, 0.8, 12).rotateZ(Math.PI / 2), [0, 0.62, 0.02]);
  for (let i = 0; i < 5; i++) kit.push('iron', new THREE.TorusGeometry(0.215, 0.03, 4, 12).rotateY(Math.PI / 2), [-0.2 + i * 0.1, 0.62, 0.02]);
  chain(kit, [0.05, 0.8, 0.05], [0.05, 2.1, -0.12], 0.02, 0.12); chain(kit, [-0.42, 0.95, -0.2], [-0.42, 2.1, -0.2], 0.02, 0.1);
}

/** Bronze head of a crow on a wall, its beak open: Nightcrow's work. The wall is at z = 0, the mouth at (0, 1.55, 0.75). */
function crowHead(kit) {
  const feather = (a, r, long, wide, z, lift) => kit.push(z < 0.2 ? 'iron' : 'copper', new THREE.ConeGeometry(wide, long, 4).scale(1, 1, 0.32).translate(0, long / 2, 0).rotateX(lift), [Math.cos(a) * r, 1.8 + Math.sin(a) * r, z], [0, 0, a - Math.PI / 2]);
  kit.push('iron', new THREE.CylinderGeometry(0.62, 0.7, 0.1, 18).rotateX(Math.PI / 2), [0, 1.8, 0.1]);
  for (let i = 0; i < 14; i++) feather((i / 14) * Math.PI * 2, 0.22, 0.56, 0.21, 0.16, 0.04); for (let i = 0; i < 11; i++) feather((i / 11) * Math.PI * 2 + 0.2, 0.12, 0.46, 0.2, 0.26, 0.2);   // two rows lying back on the wall
  kit.push('copper', new THREE.SphereGeometry(0.4, 14, 10).scale(0.82, 0.9, 1.15), [0, 1.88, 0.42], [0.25, 0, 0]);
  kit.push('soot', new THREE.SphereGeometry(0.2, 9, 6).scale(0.8, 0.8, 1.2), [0, 1.62, 0.66]);
  const jaw = (r, long, drop, at) => kit.push('copper', new THREE.CylinderGeometry(0.012, r, long, 6).translate(0, long / 2, 0).scale(0.72, 1, 1).rotateX(Math.PI / 2 + drop), at);
  jaw(0.24, 0.62, 0.12, [0, 1.8, 0.66]); jaw(0.13, 0.4, 0.55, [0, 1.79, 1.06]); jaw(0.17, 0.55, 0.85, [0, 1.5, 0.58]);      // upper beak with its hook, lower beak
  for (const s of [-1, 1]) kit.push('copper', new THREE.ConeGeometry(0.09, 0.46, 4).scale(1, 1, 0.5).rotateX(-1.75), [s * 0.22, 2.1, 0.6], [0, s * -0.3, 0]);   // brows
}

function draw(kit) {
  sheet(kit, 'paving', 1, 1, (u, v) => [(u - 0.5) * 2 * HALF, 0, FROM + (TO - FROM) * v], (u, v) => [(u * 2 * HALF) / 4, ((TO - FROM) * v) / 4]);
  sheet(kit, 'vault', 18, 1, (u, v) => { const x = u * 2 - 1; return [x * (HALF + 0.1), WALL - 0.05 + RISE * Math.sqrt(Math.max(0, 1 - x * x)), FROM + (TO - FROM) * v]; }, (u, v) => [((TO - FROM) * v) / 2.6, (u * 10.4) / 2.6]);
  const dark = (w, h, x, y, z) => kit.box('soot', [w, h, 0.06], [x, y, z]);
  for (let bay = 0; bay < BAYS; bay++) for (const side of [-1, 1]) kit.within(move(side * HALF, 0, middle(bay), (-side * Math.PI) / 2), () => {
    // the wall: a window high up, a niche with a winch, an arrow slit on either side of it
    kit.within(move(0, 0, -0.4), () => archPanel(kit, 'stone', BAY, WALL, 0.8, [{ x: 0, y: 4.45, w: 1.15, h: 1.95 }, { x: 0, y: 0.85, w: 1.7, h: 2.25 }, { x: -SLIT, y: 1.15, w: 0.34, h: 1.75 }, { x: SLIT, y: 1.15, w: 0.34, h: 1.75 }]));
    kit.box('daylight', [1.3, 2.1, 0.04], [0, 5.45, -0.42]); for (const x of [-0.19, 0.19]) kit.box('iron', [0.045, 1.9, 0.045], [x, 5.4, -0.3]);
    kit.box('stone', [1.75, 0.18, 0.34], [0, 4.4, 0.05]);
    // niche
    dark(2, 2.6, 0, 1.95, -1.3); for (const s of [-1, 1]) kit.box('stone', [0.2, 2.6, 0.6], [s * 0.95, 1.95, -1.05]); kit.box('stone', [2, 0.2, 1.3], [0, 0.76, -0.66]); kit.box('stone', [2, 0.2, 0.6], [0, 3.15, -1.05]);
    kit.box('stone', [2.15, 0.5, 0.14], [0, 3.22, 0.05]); kit.box('stone', [2.1, 0.22, 0.3], [0, 0.82, 0.1]); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) kit.box('stone', [0.2 + (i % 2) * 0.1, 0.5, 0.1], [s * 0.98, 1.2 + i * 0.52, 0.03]);
    kit.within(move(0.05 * side, 0.86, -0.62), () => winch(kit));
    // slits between iron plates
    for (const s of [-1, 1]) {
      dark(0.5, 1.9, s * SLIT, 2, -0.55);
      for (const y of [1.0, 3.0]) { kit.box('copper', [0.92, 0.26, 0.07], [s * SLIT, y, 0.04]); for (const x of [-0.36, 0.36]) kit.push('iron', new THREE.IcosahedronGeometry(0.035, 0), [s * SLIT + x, y, 0.09]); }
      for (const x of [-0.32, 0.32]) kit.box('stone', [0.26, 1.75, 0.09], [s * SLIT + x, 2, 0.03]);
      kit.beam([s * 2.75, 4.55, 0], [s * 2.75, 4.6, 0.5], 0.07, 0.07, 'iron'); kit.beam([s * 2.75, 4.2, 0.02], [s * 2.75, 4.58, 0.42], 0.05, 0.05, 'iron'); kit.push('iron', new THREE.TorusGeometry(0.09, 0.02, 5, 10), [s * 2.75, 4.48, 0.48]);
    }
    // battered foot, mouldings
    for (let i = 0; i < 5; i++) kit.box('stone', [BAY / 5 - 0.015, 0.62, 0.42], [-BAY / 2 + ((i + 0.5) * BAY) / 5, 0.3, 0.13 + (kit.rng() - 0.5) * 0.03]);
    kit.box('stone', [BAY, 0.14, 0.26], [0, 0.66, 0.09], [0.25, 0, 0]);
    kit.box('stone', [BAY, 0.2, 0.24], [0, 3.98, 0.1]); kit.box('stone', [BAY, 0.1, 0.16], [0, 3.84, 0.06]); kit.box('stone', [BAY, 0.2, 0.3], [0, WALL - 0.05, 0.1]);
    // vent in the foot of the wall and the grate before it, under the slit further in
    const v = -side * -SLIT * (bay % 2 ? 1 : -1);
    dark(1.5, 0.46, v, 0.33, 0.335); for (const y of [0.09, 0.57]) kit.box('copper', [1.62, 0.08, 0.1], [v, y, 0.37]); for (const s of [-1, 1]) kit.box('copper', [0.08, 0.56, 0.1], [v + s * 0.78, 0.33, 0.37]);
    for (let i = 0; i < 11; i++) kit.box('iron', [0.035, 0.44, 0.04], [v - 0.68 + i * 0.136, 0.33, 0.37]);
    kit.box('soot', [1.5, 0.02, 0.7], [v, 0.012, 0.78]); for (let i = 0; i < 11; i++) kit.box('iron', [0.04, 0.04, 0.7], [v - 0.68 + i * 0.136, 0.025, 0.78]); for (const e of [0.43, 1.13]) kit.box('copper', [1.62, 0.045, 0.07], [v, 0.025, e]);
    if (bay % 2 || bay === 8) kit.within(move(-1.42 * side * -1, 3.0, 0), () => torch(kit));
  });
  // pillars and arches between the bays; the first and the last stand against the end walls
  for (let i = 0; i <= BAYS; i++) {
    const z = FROM - BAY * i; const r = HALF - PIER;
    for (const s of [-1, 1]) {
      kit.box('stone', [PIER + 0.2, 0.75, 1.5], [s * (HALF - PIER / 2 + 0.0), 0.37, z]); kit.box('stone', [PIER + 0.1, 0.18, 1.34], [s * (HALF - PIER / 2), 0.83, z]);
      kit.box('stone', [PIER, SPRING - 0.6, 1.1], [s * (HALF - PIER / 2), SPRING / 2 + 0.2, z]);
      kit.box('stone', [PIER + 0.12, 0.16, 1.24], [s * (HALF - PIER / 2), SPRING - 0.36, z]); kit.box('stone', [PIER + 0.26, 0.24, 1.42], [s * (HALF - PIER / 2), SPRING - 0.14, z]);
    }
    const shape = new THREE.Shape(); shape.moveTo(-r, SPRING); shape.absarc(0, SPRING, r, Math.PI, 0, true); for (const [x, y] of [[HALF + 0.2, SPRING], [HALF + 0.2, WALL], [HALF * 0.8, WALL + RISE * 0.75], [0, WALL + RISE + 0.1], [-HALF * 0.8, WALL + RISE * 0.75], [-HALF - 0.2, WALL], [-HALF - 0.2, SPRING]]) shape.lineTo(x, y);
    const g = new THREE.ExtrudeGeometry(shape, { depth: 0.9, bevelEnabled: false, curveSegments: 20 }).translate(0, 0, z - 0.45); const uv = g.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) / 2.6, uv.getY(k) / 2.6); kit.push('stone', g);
    voussoirs(kit, 0, SPRING, z, r - 0.02, { thick: 0.5, depth: 1.02, count: 19 });
    if (!TRAPS.some((trap) => trap.kind === 'blade' && trap.z === z)) continue;
    // guides of a falling blade, and the groove it has cut into the floor
    for (const s of [-1, 1]) for (const e of [-1, 1]) kit.box('iron', [0.14, SPRING - 0.3, 0.12], [s * (r - 0.03), SPRING / 2 - 0.1, z + e * 0.19]);
    kit.box('soot', [2 * r, 0.014, 0.24], [0, 0.012, z]); for (const e of [-1, 1]) kit.box('iron', [2 * r, 0.05, 0.12], [0, 0.015, z + e * 0.19]);
    for (const [x, y, k] of i % 3 === 1 ? [[2.05, 4.1, 1], [-1.7, 5, 0]] : i % 3 === 2 ? [[-2.2, 4.4, 0]] : [[1.4, 4.6, 1]]) { // chains of the blades
      chain(kit, [x, SPRING + Math.sqrt(r * r - x * x), z + 0.62], [x, y, z + 0.62], 0, 0.15); if (k) { kit.box('iron', [0.24, 0.3, 0.24], [x, y - 0.2, z + 0.62]); kit.box('iron', [0.14, 0.1, 0.14], [x, y - 0.02, z + 0.62]); }
    }
  }
  // floor: a gutter down the middle; the frames of the pressure plates
  for (let bay = 0; bay < BAYS; bay++) {
    const z = middle(bay); const plate = plateIn(bay); const [x0, z0] = [PLATE.x, plate ? PLATE.z : 0];
    for (const s of [-1, 1]) { const at = z + s * (BAY / 4 + z0 / 2); const l = BAY / 2 - z0; kit.box('soot', [0.16, 0.012, l], [0, 0.008, at]); for (const e of [-1, 1]) kit.box('stone', [0.13, 0.04, l], [e * 0.16, 0.005, at]); }
    if (!plate) continue;
    kit.box('soot', [x0 * 2, 0.03, z0 * 2], [0, 0.002, z]);
    for (const s of [-1, 1]) { kit.box('iron', [x0 * 2 + 0.3, 0.07, 0.15], [0, 0.02, z + s * (z0 + 0.03)]); kit.box('iron', [0.15, 0.07, z0 * 2], [s * (x0 + 0.03), 0.02, z]); for (const e of [-1, 1]) kit.push('iron', new THREE.IcosahedronGeometry(0.05, 0), [s * (x0 + 0.04), 0.05, z + e * (z0 + 0.04)]); }
  }
  for (const trap of TRAPS) {
    if (trap.kind === 'swing') {   // axle and its bearings under the vault, scars where the axe has touched the floor
      const y = SWING.pivot; kit.push('iron', new THREE.CylinderGeometry(0.12, 0.12, 1, 10).rotateX(Math.PI / 2), [0, y, trap.z]);
      for (const s of [-1, 1]) { kit.box('iron', [0.42, 0.9, 0.12], [0, y + 0.2, trap.z + s * 0.42]); kit.box('timber', [2.6, 0.26, 0.28], [0, y + 0.42, trap.z + s * 0.42]); }
      for (let i = 0; i < 5; i++) kit.box('soot', [0.5 + kit.rng() * 0.9, 0.01, 0.035], [(kit.rng() - 0.5) * 1.6, 0.012, trap.z + (kit.rng() - 0.5) * 0.24], [0, (kit.rng() - 0.5) * 0.06, 0]);
    }
    if (trap.kind === 'gas') kit.within(move(Math.sign(trap.x) * HALF, 0, trap.z, (-Math.sign(trap.x) * Math.PI) / 2), () => crowHead(kit));
  }
  for (let i = 0; i < 26; i++) { const g = new THREE.IcosahedronGeometry(0.05 + kit.rng() ** 2 * 0.13, 0); g.scale(1.3, 0.6, 1); kit.push('stone', g, [(kit.rng() < 0.5 ? -1 : 1) * (2 + kit.rng() * 1.2), 0.03, FROM - 2 - kit.rng() * 60], [0, kit.rng() * 6, 0]); }
  for (const [x, z, a] of [[1.6, 20.2, 0.4], [-1.9, 14.8, 1.9], [2.1, 12.2, 2.6], [-1.2, -7.9, 0.9], [1.8, -15.2, 2.2]]) { kit.beam([x, 0.03, z], [x + Math.cos(a) * 0.7, 0.03, z + Math.sin(a) * 0.7], 0.025, 0.025); kit.box('cloth', [0.08, 0.05, 0.08], [x, 0.03, z]); }

  // entrance: the grille one came in under, gear of a patrol that did not make it
  kit.within(move(0, 0, FROM - 0.1, Math.PI), () => { archPanel(kit, 'stone', 2 * HALF + 0.4, WALL + RISE + 0.2, 0.5, [{ w: 3.6, h: 4.6 }]); dark(4.4, 5, 0, 2.4, -0.32); voussoirs(kit, 0, 2.8, 0.28, 1.8, { thick: 0.42, depth: 0.24, count: 13, jambs: 2.8 }); bars(kit, 3.6, 4.6, { y: 3.1, spikes: true }); });
  kit.within(move(-2.9, 0, 26.2, Math.PI / 2), () => weaponRack(kit, 'poles', 1.5)); kit.within(move(2.8, 0, 26.2, -Math.PI / 2), () => armourStand(kit));
  shieldPart(kit, [2.4, 0.12, 21.6], [-1.45, 0.5, 0], 1.1); shieldPart(kit, [-2.3, 0.12, 9.2], [-1.45, -0.8, 0], 1.1);
  // the guard's last line: a barricade one has to go round
  stakes(kit, -3.4, 0.5, -18.6, 5); kit.crate(-2.8, 0, -17.2, 0.8, 0.2); kit.crate(-1.9, 0, -17.3, 0.65, 0.5); kit.barrel(-2.9, -16.2, 0.95);
  // the doors of the sanctum, with their own grille
  kit.within(move(0, 0, TO + 0.1), () => {
    archPanel(kit, 'stone', 2 * HALF + 0.4, WALL + RISE + 0.2, 0.5, [{ w: 3.6, h: 5 }]); archDoor(kit, 3.6, 5); kit.box('plank', [3.9, 5.2, 0.06], [0, 2.55, -0.2]); voussoirs(kit, 0, 3.2, 0.3, 1.8, { thick: 0.5, depth: 0.3, count: 15 }); voussoirs(kit, 0, 3.2, 0.36, 2.35, { thick: 0.22, depth: 0.5, count: 17 });
    for (const s of [-1, 1]) { for (const [x, r] of [[2.05, 0.16], [2.5, 0.2]]) { drum(kit, r, r, 2.9, [s * x, 1.65, 0.42], { segments: 12, open: true }); kit.box('stone', [r * 2.8, 0.3, 0.5], [s * x, 0.15, 0.4]); kit.box('stone', [r * 2.9, 0.22, 0.5], [s * x, 3.15, 0.4]); } kit.within(move(s * 2.75, 5.9, 0.36), () => hangBanner(kit, 0.95, 2.3, s < 0 ? 0 : 1)); }
    kit.within(move(0, 0, 0.3), () => bars(kit, 3.4, 4.9, { y: 3.3, spikes: true }));
  });
  for (const s of [-1, 1]) brazier(kit, s * 2.75, 0, TO + 1.35, { size: 0.9 });
}

// ---------- the moving parts ----------

/** Daylight from the windows on the right: beams in the dusty air and bright patches on the floor. */
function daylight() {
  const beam = []; const at = []; const patch = []; const soft = []; const [dx, dz] = [-5.4, 1.5]; const drop = 5.4;
  const quad = (list, uv, a, b, c, d) => { list.push(...a, ...b, ...c, ...a, ...c, ...d); uv.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1); };
  const to = (y, z) => [HALF - 0.2 + (dx * y) / drop, 0, z + (dz * y) / drop];
  for (let bay = 0; bay < BAYS; bay++) {
    const z = middle(bay); const [low, high] = [4.55, 6.3];
    for (let i = 0; i < 6; i++) { const e = z - 0.5 + i * 0.2; quad(beam, at, [HALF - 0.2, low, e], [HALF - 0.2, high, e], to(high, e), to(low, e)); }
    for (let twice = 0; twice < 2; twice++) quad(patch, soft, ...[[low, z - 0.55], [high, z - 0.55], [high, z + 0.55], [low, z + 0.55]].map(([y, e]) => { const p = to(y, e); p[1] = 0.055 + twice * 0.002; return p; }));
  }
  const mesh = (name, list, uv, options, fragment) => {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(list, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    const made = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: `varying vec2 vAt; varying vec3 vPlace; void main() { vAt = uv; vPlace = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`, fragmentShader: `varying vec2 vAt; varying vec3 vPlace; void main() { ${fragment} }`, ...options }));
    made.name = name; made.renderOrder = 2; return made;
  };
  return [
    mesh('trap_beams', beam, at, { blending: THREE.AdditiveBlending }, 'float a = smoothstep(0.0, 0.3, vAt.x) * smoothstep(1.0, 0.7, vAt.x) * (1.0 - 0.75 * vAt.y); gl_FragColor = vec4(vec3(0.78, 0.88, 1.0) * a * 0.035, 1.0);'),
    mesh('trap_sun', patch, soft, { blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.OneFactor }, 'vec2 e = smoothstep(0.0, 0.12, vAt) * smoothstep(1.0, 0.88, vAt); float bar = 0.65 + 0.35 * smoothstep(0.03, 0.06, abs(abs(vAt.y - 0.5) - 0.17)); gl_FragColor = vec4(vec3(0.85, 0.93, 1.0) * e.x * e.y * bar, 1.0);'),
  ];
}

const PUFFS = 26;
function gasClouds(vents) {
  const rng = mulberry32(3177); const corner = []; const seed = []; const home = []; const index = [];
  vents.forEach(({ x, z }, v) => { for (let i = 0; i < PUFFS; i++) {
    const n = corner.length / 2; const s = [rng(), rng(), rng()];
    for (const c of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { corner.push(...c); seed.push(...s); home.push(x, 0, z, v); }
    index.push(n, n + 1, n + 2, n, n + 2, n + 3);
  } });
  const g = new THREE.BufferGeometry(); const put = (name, list, size) => g.setAttribute(name, new THREE.Float32BufferAttribute(list, size));
  put('position', new Array((corner.length / 2) * 3).fill(0), 3); put('corner', corner, 2); put('seed', seed, 3); put('home', home, 4); g.setIndex(index);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, -10), 30);
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { clock: { value: 0 }, force: { value: vents.map(() => 0) } },
    vertexShader: `attribute vec2 corner; attribute vec3 seed; attribute vec4 home; uniform float clock; uniform float force[${vents.length}]; varying vec2 vAt; varying float vThick; varying float vSeed;
      void main() { float k = force[int(home.w + 0.5)]; float life = fract(clock * (0.32 + 0.2 * seed.z) + seed.x); float a = seed.y * 6.283 + life * 1.4; float r = (0.25 + 1.05 * life) * (0.35 + 0.65 * k);
        vec3 cloud = home.xyz + vec3(cos(a) * r, 0.25 + life * (0.3 + 1.5 * k), sin(a) * r); vec3 beak = vec3(sign(home.x) * 3.1, 1.5, home.z);   // out of the beak, then spreading
        vec4 e = modelViewMatrix * vec4(mix(beak, cloud, smoothstep(0.0, 0.3, life)), 1.0); float turn = seed.x * 6.283 + life * (seed.y - 0.5) * 2.0;
        e.xy += mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * corner * (0.16 + 0.95 * life) * (0.5 + 0.5 * k); vAt = corner; vSeed = seed.x * 17.0; vThick = k * smoothstep(0.0, 0.06, life) * (1.0 - smoothstep(0.55, 1.0, life)); gl_Position = vThick < 0.004 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * e; }`,
    fragmentShader: `varying vec2 vAt; varying float vThick; varying float vSeed;
      void main() { float d = length(vAt); float swirl = 0.5 + 0.25 * sin(vAt.x * 5.0 + vSeed + 2.0 * sin(vAt.y * 4.0 + vSeed)) + 0.25 * sin(vAt.y * 6.0 - vSeed); float a = vThick * smoothstep(1.0, 0.25, d) * (0.35 + 0.65 * swirl) * 0.5;
        gl_FragColor = vec4(mix(vec3(0.12, 0.16, 0.05), vec3(0.42, 0.5, 0.17), swirl), a); }`,
  }));
  mesh.name = 'trap_gas'; mesh.renderOrder = 3;
  return mesh;
}

const STEEL = 0x6c7075; const EDGE = 0xd3d8dc; const RUST = 0x54402f; const BLACK = 0x1b1c1f; const PALE = 0xa9a59a;
/** Old iron: the colour of each part, darkened by pits and streaked with rust that runs down. */
function wornMetal() {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.3 });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRaw;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRaw = position;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vRaw; float wear;
      float bit(vec3 p) { p = fract(p * vec3(0.1031, 0.103, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
      float grain(vec3 p) { vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f); vec2 e = vec2(0.0, 1.0);
        return mix(mix(mix(bit(i), bit(i + e.yxx), f.x), mix(bit(i + e.xyx), bit(i + e.yyx), f.x), f.y), mix(mix(bit(i + e.xxy), bit(i + e.yxy), f.x), mix(bit(i + e.xyy), bit(i + 1.0), f.x), f.y), f.z); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      vec3 raw = vRaw + 40.0; float blot = grain(raw * 2.3) * 0.6 + grain(raw * 6.1) * 0.4; float streak = grain(raw * vec3(9.0, 0.9, 9.0)); float pit = grain(raw * 27.0);
      wear = smoothstep(0.42, 0.72, blot * 0.65 + streak * 0.45);
      diffuseColor.rgb = mix(diffuseColor.rgb * (0.72 + 0.5 * pit), vec3(0.17, 0.075, 0.035) * (0.6 + 0.8 * pit), wear * 0.72);
      diffuseColor.rgb *= 0.95 + 0.1 * step(0.62, grain(raw * vec3(2.0, 70.0, 2.0)));`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.92, wear);');
  };
  return material;
}
function tint(g, hex) {   // one colour for a part, so that a whole machine is one mesh
  const made = g.index ? g.toNonIndexed() : g; if (made !== g) g.dispose(); made.deleteAttribute('uv');
  const c = new THREE.Color(hex); const n = made.attributes.position.count; made.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n * 3 }, (_, i) => [c.r, c.g, c.b][i % 3]), 3)); return made;
}
const slab = (points, depth, hex) => tint(new THREE.ExtrudeGeometry(new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y))), { depth, bevelEnabled: false }).translate(0, 0, -depth / 2), hex);
/** Ground edge between two lines of points: `inner` as thick as the blade, `outer` sharp. */
function ground(inner, outer, depth, hex) {
  const list = [];
  for (let i = 1; i < inner.length; i++) for (const s of [1, -1]) {
    const a = [...inner[i - 1], (s * depth) / 2]; const b = [...inner[i], (s * depth) / 2]; const c = [...outer[i], 0]; const d = [...outer[i - 1], 0];
    list.push(...(s > 0 ? [a, d, c, a, c, b] : [a, c, d, a, b, c]).flat());
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(list, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array((list.length / 3) * 2).fill(0), 2)); g.computeVertexNormals(); return tint(g, hex);
}
const joined = (parts) => { const g = mergeGeometries(parts); parts.forEach((part) => part.dispose()); return g; };
/** Swinging axe: a moon with both horns up, hanging from the axle at (0, 0). On its boss the black and the white half of the twin crest. */
function axeGeometry() {
  const y = -SWING.arm; const n = 28; const arc = (radius) => Array.from({ length: n + 1 }, (_, i) => { const a = Math.PI * (0.93 + (1.14 * i) / n); const k = radius * (1 + 0.1 * Math.abs((2 * i) / n - 1) ** 3) - (radius > 0.9 && [5, 9, 16].includes(i) ? 0.055 : 0); return [Math.cos(a) * k, y + Math.sin(a) * k]; });
  const inner = arc(0.72); const back = Array.from({ length: 9 }, (_, i) => { const u = 1 - (i + 1) / 5; return [u * 0.6, y + 0.12 - 0.3 * (1 - u * u) + 0.34 * Math.max(0, 1 - Math.abs(u) * 3)]; });
  const half = (s, hex) => tint(new THREE.CylinderGeometry(0.2, 0.2, 0.36, 12, 1, false, s > 0 ? 0 : Math.PI, Math.PI).rotateX(Math.PI / 2), hex).translate(0, y + 0.02, 0);
  const rod = SWING.arm - 0.1;
  return joined([slab([...inner, ...back], 0.13, STEEL), ground(inner, arc(0.95), 0.13, EDGE), tint(new THREE.BoxGeometry(0.15, rod, 0.13).translate(0, -rod / 2, 0), RUST),
    tint(new THREE.CylinderGeometry(0.3, 0.3, 0.26, 16).rotateX(Math.PI / 2).translate(0, y + 0.02, 0), RUST), half(1, BLACK), half(-1, PALE), tint(new THREE.CylinderGeometry(0.24, 0.24, 0.5, 12).rotateX(Math.PI / 2), RUST),
    ...[0.9, 1.9, 2.9].map((up) => tint(new THREE.BoxGeometry(0.24, 0.1, 0.2).translate(0, y + up, 0), BLACK))]);
}
/** Falling blade between two pillars: a heavy beam and a wide edge that comes to a point; the point is at y = 0 when it hangs, in the floor when it is down. */
function bladeGeometry() {
  const w = HALF - PIER - 0.05; const line = (rise) => [[-w, 0.34 + rise], [-w * 0.5, 0.17 + rise], [0, rise], [w * 0.5, 0.17 + rise], [w, 0.34 + rise]]; const inner = line(0.3);
  const cut = line(0).flatMap(([x, y], i, all) => (i ? [0.3, 0.36, 0.42, 1].map((u, k) => [all[i - 1][0] + (x - all[i - 1][0]) * u, all[i - 1][1] + (y - all[i - 1][1]) * u + (k === 1 ? 0.07 : 0)]) : [[x, y]])); const back = cut.map(([x, y], i) => [x, y + 0.3 - (i % 4 === 2 ? 0.07 : 0)]);   // the edge has nicks
  const parts = [slab([...inner, [w, 1.75], [-w, 1.75]], 0.12, STEEL), ground(back, cut, 0.12, EDGE), tint(new THREE.BoxGeometry(w * 2, 0.46, 0.34).translate(0, 1.95, 0), RUST)];
  for (const y of [1.76, 2.14]) parts.push(tint(new THREE.BoxGeometry(w * 2, 0.07, 0.4).translate(0, y, 0), BLACK));
  for (let i = -4; i <= 4; i++) parts.push(tint(new THREE.SphereGeometry(0.055, 7, 4).translate(i * 0.7, 1.95, 0.17), STEEL), tint(new THREE.SphereGeometry(0.055, 7, 4).translate(i * 0.7, 1.95, -0.17), STEEL));
  for (const s of [-1, 1]) for (const x of [0.55, 1.65, 2.75]) parts.push(tint(new THREE.BoxGeometry(0.2, 0.95, 0.17).translate(s * x, 1.4, 0), BLACK)); for (const s of [-1, 1]) parts.push(tint(new THREE.BoxGeometry(0.09, 5, 0.09).translate(s * 1.9, 4.6, 0), BLACK));
  return joined(parts);
}
/** Crossbow bolt with iron head and three vanes; the point is at 0 and flies along +X. */
function boltGeometry() {
  return joined([tint(new THREE.CylinderGeometry(0.024, 0.024, 0.95, 6).rotateZ(Math.PI / 2).translate(-0.6, 0, 0), 0x8a7350), tint(new THREE.ConeGeometry(0.055, 0.2, 4).rotateZ(-Math.PI / 2).translate(-0.08, 0, 0), EDGE),
    ...[0, 1, 2].map((k) => tint(new THREE.BoxGeometry(0.24, 0.1, 0.012).translate(-0.93, 0.06, 0).rotateX((k * Math.PI * 2) / 3), 0x6d1f1b))]);
}
function plateGeometry() {
  const { x, z } = PLATE; const parts = [tint(new THREE.BoxGeometry(x * 2 - 0.08, 0.1, z * 2 - 0.08), 0x6b4a34), tint(new THREE.BoxGeometry(x * 1.5, 0.05, z * 1.35).translate(0, 0.06, 0), 0x7d5a3f)];
  for (const s of [-1, 1]) { parts.push(tint(new THREE.CylinderGeometry(0.42, 0.42, 0.04, 18, 1, false, s > 0 ? 0 : Math.PI, Math.PI).translate(0, 0.09, 0), s > 0 ? BLACK : PALE)); for (const e of [-1, 1]) parts.push(tint(new THREE.IcosahedronGeometry(0.05, 0).translate(s * (x - 0.16), 0.06, e * (z - 0.16)), PALE)); }
  return joined(parts);
}
/** Height of a falling blade above the floor: shudders, drops, stands, is wound up again. */
function bladeHeight(trap, { warn, hit }, t) {
  if (hit > 0) return hit < SLAM ? RAISED * (1 - (hit / SLAM) ** 2) : hit < 0.55 ? 0 : ((hit - 0.55) / 0.45) * 2;
  if (warn > 0) return RAISED - 0.07 * Math.abs(Math.sin(t * 38)) - 0.35 * warn;
  const { period } = CLOCK.blade; return Math.min(RAISED, 2 + ((t + trap.at) % period) * 2.3);
}
/** Sparks and dust where a blade meets the floor. `age`: seconds since the last blow of each. */
function impacts(blades) {
  const rng = mulberry32(915); const home = []; const way = []; const kind = [];
  blades.forEach(({ z }, b) => { for (let i = 0; i < 70; i++) { const spark = i < 38; home.push((rng() - 0.5) * 6, 0.05, z); way.push((rng() - 0.5) * (spark ? 3 : 1), spark ? 1 + rng() * 3.4 : 0.3 + rng() * 0.6, (rng() < 0.5 ? -1 : 1) * (spark ? 0.6 + rng() * 3 : 0.5 + rng() * 1.3)); kind.push(b, spark ? 1 : 0, rng()); } });
  const g = new THREE.BufferGeometry(); for (const [name, list] of [['position', home], ['way', way], ['kind', kind]]) g.setAttribute(name, new THREE.Float32BufferAttribute(list, 3)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, -10), 40);
  const mesh = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { age: { value: blades.map(() => 9) }, tall: { value: 800 } },
    vertexShader: `attribute vec3 way; attribute vec3 kind; uniform float age[${blades.length}]; uniform float tall; varying float vSpark; varying float vLeft;
      void main() { float t = age[int(kind.x + 0.5)]; float span = kind.y > 0.5 ? 0.35 + 0.4 * kind.z : 0.9 + 0.7 * kind.z; vLeft = 1.0 - t / span; vSpark = kind.y;
        vec3 p = position + way * (kind.y > 0.5 ? t : (1.0 - exp(-t * 2.2)) / 1.5); if (kind.y > 0.5) p.y = max(0.03, p.y - 4.9 * t * t);
        vec4 e = modelViewMatrix * vec4(p, 1.0); gl_Position = vLeft <= 0.0 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * e; gl_PointSize = tall * projectionMatrix[1][1] * 0.5 * (kind.y > 0.5 ? 0.05 : 0.5 + 0.9 * (1.0 - vLeft)) / max(0.3, -e.z); }`,
    fragmentShader: `varying float vSpark; varying float vLeft;
      void main() { float d = length(gl_PointCoord - 0.5) * 2.0; float a = smoothstep(1.0, 0.0, d) * vLeft;
        gl_FragColor = vSpark > 0.5 ? vec4(vec3(2.2, 1.05, 0.35) * a, 0.0) : vec4(vec3(0.42, 0.39, 0.34) * a * 0.3, a * 0.3);
        #include <colorspace_fragment>
      }` }));
  mesh.name = 'trap_impacts'; mesh.renderOrder = 3; return mesh;
}

/**
 * Red warning on the floor, one instance per trap in one draw call: the outline is the place that gets hit, and it fills up until the trap
 * goes off. `state`: how full 0..1, how strong 0..1. `shape`: 0 a circle and 1 a box from the middle, 2 a band from its middle to both walls,
 * 3 a band from both walls to its middle, 4 a band in which a patch follows the swinging axe, `state.x` metres from its middle.
 */
const MARKS = TRAPS.flatMap((trap) => (trap.kind === 'volley' ? [{ trap, shape: 3 }, { trap, shape: 1, plate: true }] : [{ trap, shape: { gas: 0, blade: 2, swing: 4 }[trap.kind] }]));
const markArea = ({ trap, plate }) => (plate ? [0, trap.z, PLATE.x * 2, PLATE.z * 2] : trap.kind === 'gas' ? [trap.x, trap.z, CLOUD * 2, CLOUD * 2] : trap.kind === 'swing' ? [0, trap.z, 2 * (SWING.reach + SWING.half), SWING.thick * 2]
  : [0, trap.z, 2 * (HALF - (trap.kind === 'blade' ? PIER : 0.5)), (trap.kind === 'blade' ? BAND : SPREAD) * 2]);
function warningMarks() {
  const g = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  g.setAttribute('shape', new THREE.InstancedBufferAttribute(new Float32Array(MARKS.map(({ shape }) => shape)), 1));
  g.setAttribute('state', new THREE.InstancedBufferAttribute(new Float32Array(MARKS.length * 2), 2).setUsage(THREE.DynamicDrawUsage));
  const material = new THREE.ShaderMaterial({ transparent: true, depthWrite: false,
    vertexShader: `attribute float shape; attribute vec2 state; varying vec2 vAt; varying vec2 vHalf; varying float vShape; varying vec2 vState;
      void main() { vHalf = 0.5 * vec2(length(instanceMatrix[0].xyz), length(instanceMatrix[2].xyz)); vAt = position.xz * 2.0 * vHalf; vShape = shape; vState = state;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }`,
    fragmentShader: `varying vec2 vAt; varying vec2 vHalf; varying float vShape; varying vec2 vState;
      void main() {
        if (vState.y <= 0.0) discard;
        vec2 away = abs(vAt); vec2 gap = vHalf - away;                                          // metres to the outline
        float rim = vShape < 0.5 ? vHalf.x - length(vAt) : min(gap.x, gap.y);
        if (rim < 0.0) discard;
        float run = vShape < 0.5 ? length(vAt) / vHalf.x : vShape < 1.5 ? max(away.x / vHalf.x, away.y / vHalf.y) : vShape < 2.5 ? away.x / vHalf.x
          : 1.0 - away.x / vHalf.x;
        float soft = max(fwidth(rim), 0.004); float edge = 1.0 - smoothstep(0.05, 0.05 + soft, rim); float halo = exp(-rim * 7.0);
        float full = 1.0 - smoothstep(vState.x - 0.012, vState.x + 0.012, run); float front = full * smoothstep(vState.x - 0.16, vState.x, run) * step(vState.x, 0.999);
        if (vShape > 3.5) { float off = abs(vAt.x - vState.x); full = 1.0 - smoothstep(0.55, 0.9, off); front = 0.5 * full; }
        vec3 tone = mix(vec3(0.62, 0.015, 0.02), vec3(1.3, 0.3, 0.1), max(edge, front * 0.7));
        gl_FragColor = vec4(tone, min(1.0, 0.14 + 0.36 * full + 0.22 * halo + 0.2 * front + 0.75 * edge) * vState.y);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  return [g, material];
}

/** Traps of one visit. `track(position)` returns null or { kind, spot } when the visitor is hit; `things` can be used with F. */
function start(scene) {
  const own = []; const keep = (thing) => { own.push(thing); return thing; };
  const of = (kind) => TRAPS.filter((t) => t.kind === kind); const volleys = of('volley'); const vents = of('gas'); const swings = of('swing'); const blades = of('blade');
  const pool = (name, geometry, material, count) => { const mesh = new THREE.InstancedMesh(keep(geometry), keep(material), count); mesh.name = name; mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 3, 0), 40); scene.add(mesh); own.push(mesh); return mesh; };
  const metal = wornMetal();
  const shafts = pool('trap_bolts', boltGeometry(), metal, volleys.length * 16);
  const falling = pool('trap_blades', bladeGeometry(), metal, blades.length); const axes = pool('trap_axes', axeGeometry(), metal, swings.length); const treads = pool('trap_plates', plateGeometry(), metal, volleys.length);
  for (const mesh of [falling, axes]) mesh.castShadow = mesh.receiveShadow = true;
  const glow = (colour) => new THREE.MeshBasicMaterial({ color: colour, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const eyes = pool('trap_eyes', new THREE.BoxGeometry(1, 1, 1), glow(0xffffff), volleys.length * 4 + vents.length * 2);   // light behind the slits, eyes of the crows
  const [red, green] = [new THREE.Color(1.5, 0.16, 0.05), new THREE.Color(0.12, 0.9, 0.05)]; for (let i = 0; i < eyes.count; i++) eyes.setColorAt(i, i < volleys.length * 4 ? red : green);
  const marks = pool('trap_marks', ...warningMarks(), MARKS.length); marks.renderOrder = 2;
  const signs = marks.geometry.attributes.state;
  const gas = gasClouds(vents); const blows = impacts(blades); for (const mesh of [gas, blows]) { own.push(mesh.geometry, mesh.material); scene.add(mesh); }
  for (const mesh of daylight()) { own.push(mesh.geometry, mesh.material); scene.add(mesh); }
  const handle = new THREE.Mesh(keep(new THREE.CylinderGeometry(0.035, 0.045, 1.05, 8).translate(0, 0.5, 0)), keep(new THREE.MeshStandardMaterial({ color: 0x4a4038, roughness: 0.55, metalness: 0.6 }))); handle.position.set(HALF + 0.35, 1.45, LEVER.z + 0.3); scene.add(handle);

  const m = new THREE.Matrix4(); const q = new THREE.Quaternion(); const p = new THREE.Vector3(); const size = new THREE.Vector3();
  const place = (mesh, i, x, y, z, sx = 1, sy = sx, sz = sx) => mesh.setMatrixAt(i, m.compose(p.set(x, y, z), q, size.set(sx, sy, sz)));
  // flight of each bolt: from its slit across to the other wall, clear of the niches, where it stays until the next volley
  const flights = volleys.flatMap(({ z }) => [-1, 1].flatMap((side) => [-1, 1].flatMap((end) => BOLT_HEIGHTS.map((h, i) => {
    const from = new THREE.Vector3(side * HALF, h, z + end * SLIT); const to = new THREE.Vector3(-side * (HALF - 0.02), h - 0.3 + (i % 2) * 0.12, z - end * [1.35, 2.62, 1.6, 2.8][i]);
    return { from, to, late: ((i * 7 + side + end * 2 + 9) % 5) / 14, turn: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), to.clone().sub(from).normalize()) };
  }))));
  const force = vents.map(() => 0); const sink = volleys.map(() => 0); const height = blades.map(() => RAISED); const age = blades.map(() => 9); const pressed = new Map(volleys.map((trap) => [trap, -99])); const one = new THREE.Vector3(1, 1, 1);
  let clock = 0; let armed = true; let intel = true; let last = SAFE[0]; let swing = 0; let hoist = 0; let wake = 0; let visited = -99;
  const running = () => armed && wake <= 0;
  const phase = (trap) => (trap.kind === 'swing' ? (hoist < 0.05 ? trapPhase(trap, clock) : { warn: 0, hit: 0 }) : running() ? trapPhase(trap, clock, pressed.get(trap)) : { warn: 0, hit: 0 });
  function press(trap) { const { warn, hit, rest } = CLOCK.volley; if (running() && clock - pressed.get(trap) > warn + hit + rest) pressed.set(trap, clock); }
  let here = null;                       // where the visitor stands

  function pose(dt) {
    hoist += Math.max(-dt * 0.9, Math.min(dt * 0.9, (armed ? 0 : 1) - hoist)); wake = Math.max(0, wake - dt);
    volleys.forEach((trap, v) => {
      const { warn, hit } = phase(trap); const down = warn > 0 || (here && onPlate(trap, here)) ? 1 : 0; sink[v] += (down - sink[v]) * Math.min(1, dt * 22);
      place(treads, v, 0, 0.055 - 0.07 * sink[v], trap.z);
      [-1, 1].forEach((side, i) => [-1, 1].forEach((end, k) => place(eyes, v * 4 + i * 2 + k, side * (HALF + 0.3), 2, trap.z + end * SLIT, warn > 0 ? 0.04 : 0, 1.7, 0.3)));
      for (let i = 0; i < 16; i++) { const { from, to, late, turn } = flights[v * 16 + i]; const run = hit > 0 ? Math.min(1, Math.max(0, hit * 2.4 - late)) : 1; shafts.setMatrixAt(v * 16 + i, m.compose(p.lerpVectors(from, to, run), turn, one)); }
    });
    vents.forEach((trap, v) => {
      const { warn, hit } = phase(trap); const aim = hit > 0 ? 1 : warn > 0 ? 0.22 : 0; force[v] += (aim - force[v]) * Math.min(1, dt * (aim > force[v] ? 7 : 2.4));
      const lit = warn > 0 ? 0.6 + 0.4 * warn : 0; [-1, 1].forEach((s, i) => place(eyes, volleys.length * 4 + v * 2 + i, Math.sign(trap.x) * (HALF - 0.74), 1.95, trap.z + s * 0.24, 0.14 * lit, 0.06 * lit, 0.1 * lit));
    });
    swings.forEach((trap, i) => axes.setMatrixAt(i, m.makeRotationZ(swingAngle(trap, clock) * (1 - hoist)).setPosition(0, SWING.pivot + hoist * hoist * 7, trap.z)));
    blades.forEach((trap, i) => {
      const now = phase(trap); const aim = running() ? bladeHeight(trap, now, clock) : RAISED; const before = height[i]; age[i] += dt;
      height[i] = aim > before ? Math.min(aim, before + dt * 6) : aim; if (now.hit >= SLAM && before > 0.05 && height[i] === 0) { age[i] = 0; machine.onSlam?.(trap); }
      place(falling, i, 0, height[i] - 0.3 * (1 - height[i] / RAISED), trap.z);
    });
    MARKS.forEach(({ trap, plate }, i) => {
      const { warn, hit } = phase(trap); const fade = Math.min(1, warn * 8) * Math.min(1, hit > 0 ? (1 - hit) * 6 : 1);
      if (trap.kind === 'swing') signs.setXY(i, swingX(trap, clock), intel && hit > 0 ? 0.7 : 0);
      else if (plate) signs.setXY(i, warn, intel && running() ? 0.6 + 0.4 * fade : 0);
      else signs.setXY(i, warn, intel ? fade : 0);
    });
    gas.material.uniforms.clock.value = clock; gas.material.uniforms.force.value = force; blows.material.uniforms.age.value = age;
    swing += ((armed ? -0.6 : 0.6) - swing) * Math.min(1, dt * 9); handle.rotation.x = swing;
    for (const mesh of [shafts, eyes, falling, axes, treads]) mesh.instanceMatrix.needsUpdate = true;
    signs.needsUpdate = true;
  }
  MARKS.forEach((mark, t) => { const [x, z, w, d] = markArea(mark); place(marks, t, x, 0.07, z, w, 1, d); }); marks.instanceMatrix.needsUpdate = true;
  blows.onBeforeRender = (renderer) => { blows.material.uniforms.tall.value = renderer.domElement.height; };
  const machine = {
    /** Called with the trap when a blade hits the floor. */
    onSlam: null,
    update(dt) {
      clock += dt;
      if (clock - visited > 1) { here = null; volleys.forEach((trap, v) => { if ((clock + v * 3.5) % 7 < dt) press(trap); }); }   // nobody walks here: show in the map view what the plates do
      pose(dt);
    },
    track(position) {
      visited = clock; here = position; for (const trap of volleys) if (onPlate(trap, position)) press(trap);
      const zone = SAFE.find(({ from, to }) => position.z <= from && position.z >= to);
      if (zone) { last = zone; return null; }
      const trap = TRAPS.find((t) => { const { hit } = phase(t); return hit > 0 && (t.kind !== 'blade' || hit < SLAM * 1.6) && caught(t, position, clock); });
      return trap ? { kind: trap.kind, spot: { x: 1.8, y: 0, z: last.z } } : null;
    },
    /** Is the way from z to `next` barred by a blade that is down? */
    barred(z, next) { return blades.some((trap, i) => height[i] < 1.8 && Math.abs(next - trap.z) < 0.4 && Math.abs(next - trap.z) < Math.abs(z - trap.z)); },
    /** Shen Shuang's marks on the floor. */
    setIntel(on) { intel = on; pose(0); },
    things: [{ ...LEVER, use: () => { armed = !armed; if (armed) wake = 1.2; }, label: () => (armed ? { zh: '拉下拉桿：停止機關', en: 'Pull the lever: stop the traps' } : { zh: '推回拉桿：啟動機關', en: 'Push the lever back: start the traps' }) }],
    dispose() { for (const thing of own) thing.dispose(); },
  };
  pose(1);
  return machine;
}

const between = (v, a, b) => Math.min(b, Math.max(a, v));
export const TRAP_CORRIDOR = {
  door: { x: 0, y: 0, z: 25.9 },
  ways: [{ x: 0, y: 0, z: TO + 1.7, yaw: 0, to: 'boss-sanctum' }],   // yaw: the way one faces on arriving here
  seed: 31134, draw, start, stone: 0x9b9fa3, fog: [0x1a2026, 0.015], sky: [0xb4c6d6, 0x57544f, 2.9], environment: 0.1,
  view: { position: [0.6, 2.3, 25], target: [0, 2.7, 8] },
  clamp(p) { p.set(between(p.x, -3, 3), between(p.y, 0.5, 6.8), between(p.z, TO + 1.2, 26.5)); },
  lamps: () => [1, 3, 5, 7, 8].flatMap((bay) => (bay === 8 ? [[0, 3.2, middle(8), 26]] : [[-2.7, 3.2, middle(bay) - 1.4, 12], [2.7, 3.2, middle(bay) + 1.4, 12]])).map(([x, y, z, k]) => ({ at: [x, y, z], intensity: k, distance: 13, colour: 0xffbd86 })),
};
export { SAFE, TRAPS };
