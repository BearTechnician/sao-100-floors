// ai_assisted: true · human_reviewed: false
/**
 * SAO 100 Floors — Floor 015 shadows of everyone who moves
 * The sun's own shadow map is baked once per 5.5 m of walking and leaves people out. This small second map holds only
 * them, is drawn every frame, and is laid over the picture by the film pipeline (world-post.js): real silhouettes on the
 * ground, on steps and on walls instead of an oval under the feet.
 */
import * as THREE from 'three';

const SIZE = 1024, HALF = 24;

export class WalkerShadows {
  constructor(renderer) {
    this.renderer = renderer; this.light = new THREE.DirectionalLight(); const s = this.light.shadow, c = s.camera;
    this.light.castShadow = true; s.mapSize.set(SIZE, SIZE); s.bias = 0; s.normalBias = 0; Object.assign(c, { left: -HALF, right: HALF, top: HALF, bottom: -HALF, near: 1, far: 160 }); c.updateProjectionMatrix();
    this.map = { value: null }; this.matrix = { value: s.matrix }; this.on = { value: 0 };
    this.root = { visible: true, layers: new THREE.Layers(), children: [], isMesh: false };
    this.spot = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false }); this.stage = new THREE.Scene(); this.eye = new THREE.Camera();
    this.nail = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0, 0, 0, 0], 3)), new THREE.MeshBasicMaterial({ colorWrite: false })); this.nail.frustumCulled = false; this.stage.add(this.nail);
  }
  /** `sunDir` points to the sun; `roots` are the groups that hold the walkers. */
  draw(camera, at, sunDir, strength, roots) {
    this.on.value = 0; if (strength < 0.02 || sunDir.y < 0.03) return;
    const r = this.renderer, L = this.light, m = r.shadowMap, cast = this.cast ??= []; cast.length = 0; this.root.children = roots.filter((o) => o?.visible);
    for (const o of this.root.children) o.traverse((n) => { if (n.isMesh && !n.castShadow && !n.material?.transparent) { n.castShadow = true; cast.push(n); } });
    if (cast.length) {
      const snap = 2 * HALF / SIZE; L.target.position.set(Math.round(at.x / snap) * snap, at.y, Math.round(at.z / snap) * snap); L.position.copy(L.target.position).addScaledVector(sunDir, 80); L.target.updateMatrixWorld(); L.updateMatrixWorld();
      const need = m.needsUpdate, old = r.getRenderTarget(); L.shadow.needsUpdate = true;
      this.nail.onBeforeRender = () => { this.nail.onBeforeRender = () => {}; m.needsUpdate = true; m.render([L], this.root, camera); m.needsUpdate = need; };
      r.setRenderTarget(this.spot); r.render(this.stage, this.eye); r.setRenderTarget(old); this.map.value = L.shadow.map?.texture ?? null; this.on.value = this.map.value ? strength : 0;
    }
    for (const n of cast) n.castShadow = false;
  }
  dispose() { this.light.shadow.dispose(); this.spot.dispose(); this.nail.geometry.dispose(); this.nail.material.dispose(); this.map.value = null; }
}
