/**
 * What the player does with the sword: the three sword skills of the shared quick bar (floor-001/palette.js), cuts, parry and dodge.
 * Movements: docs/shared/avatar. Trail of the blade: docs/shared/sword-trail. Nobody has hit points on this page yet.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createSwordTrail } from '../../shared/sword-trail/sword-trail.js';

/** By palette id: [clip, seconds, stiffness afterwards]. */
const SKILLS = [['SkillHorizontal', 0.68, 0.3], ['SkillSlant', 0.58, 0.24], ['SkillVertical', 0.76, 0.36]];
const CUTS = ['Slash1', 'Slash2', 'Slash3'];
const CUT = 0.46; const PARRY = 0.52; const DODGE = 0.3;
const READY = 4;                       // seconds the player stays on guard after the last move

/** The wooden training sword of the trial, one mesh; the blade points along +Y and the hand is at 0. */
export function createTrainingSword() {
  const parts = [new THREE.BoxGeometry(0.035, 0.82, 0.045).translate(0, 0.62, 0), new THREE.BoxGeometry(0.055, 0.055, 0.24).translate(0, 0.2, 0),
    new THREE.CylinderGeometry(0.018, 0.02, 0.3, 10).translate(0, 0.04, 0), new THREE.CylinderGeometry(0.035, 0.035, 0.05, 10).translate(0, -0.13, 0)].map((g) => g.toNonIndexed());
  const sword = new THREE.Mesh(mergeGeometries(parts), new THREE.MeshStandardMaterial({ color: 0x8b5a2b, roughness: 0.62, metalness: 0.05 }));
  for (const part of parts) part.dispose();
  sword.name = 'training_sword'; return sword;
}

/** `colors`: the colour of each skill. `onSkill(id | null)`: a skill starts or is over. */
export function createSwordPlay({ avatar, sword, camera, colors, phone = false, onSkill }) {
  const stage = new THREE.Group(); stage.name = 'sword_trail';          // goes with the player from scene to scene
  const looks = { cut: { color: '#d8ecff', inner: 0.35 } }; colors.forEach((color, i) => { looks[i] = { color, inner: 0.3 }; });
  const trail = createSwordTrail({ THREE, scene: stage, camera, colors: looks, level: phone ? 'phone' : 'full' });
  const hilt = new THREE.Vector3(); const tip = new THREE.Vector3();
  let now = 0; let until = 0; let heldUntil = 0; let guardUntil = 0; let glow = 0; let look = null; let current = null; let cut = 0; let parryUntil = 0;
  const free = () => now >= until;
  function play(clip, seconds, colour = null) {
    if (avatar.getState().form === 'relaxed') avatar.setForm('combat', { animate: false });
    if (look !== null) { trail.end(0); look = null; }
    avatar.playAction(clip, { duration: seconds, fadeIn: 0.06, loop: false, onCue: colour === null ? null : ({ name }) => { if (name === 'active') look = colour; else if (name === 'recovery') { trail.end(0); look = null; } } });
    guardUntil = now + seconds + READY; glow = now + seconds + 0.5;
  }
  return {
    stage,
    /** May the player walk? Not during a sword skill and the stiffness after it. */
    get held() { return now < heldUntil; },
    get current() { return current; },
    /** Would a blow that lands now be turned aside? */
    get parrying() { return now < parryUntil; },
    skill(id) {
      if (!free() || !SKILLS[id]) return false;
      const [clip, seconds, stiff] = SKILLS[id];
      play(clip, seconds, id); until = heldUntil = now + seconds + stiff; current = id; onSkill?.(id); return true;
    },
    cut() { if (!free()) return false; play(CUTS[cut], CUT, 'cut'); cut = now < guardUntil ? (cut + 1) % CUTS.length : 0; until = now + CUT * 0.8; return true; },
    parry() { if (!free()) return false; play('ParryDeflect', PARRY); until = parryUntil = now + PARRY * 0.8; return true; },
    dodge() { if (!free()) return false; play('DodgeForward', DODGE + 0.12); until = now + DODGE; return true; },
    update(dt, pose) {
      now += dt;
      if (current !== null && free()) { current = null; onSkill?.(null); }
      if (now > guardUntil && avatar.getState().form !== 'relaxed') avatar.setForm('relaxed', { animate: false, fadeIn: 0.3 });
      avatar.update(dt, pose);
      stage.visible = now < glow;
      if (!stage.visible) return;
      if (look !== null) { sword.updateWorldMatrix(true, false); trail.sample(sword.localToWorld(hilt.set(0, 0.2, 0)), sword.localToWorld(tip.set(0, 1.03, 0)), look, { hand: 0 }); }
      trail.update(dt);
    },
    /** Between two scenes. */
    clear() { trail.end(0); trail.clear(); look = null; until = heldUntil = now; if (current !== null) { current = null; onSkill?.(null); } },
    dispose() { stage.removeFromParent(); trail.dispose(); avatar.dispose(); },
  };
}
