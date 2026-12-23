/**
 * The sky of Floor 31: the shared one of the whole tower (docs/shared/sky, RFC #305) behind the steel of steel-rim.js.
 * Sun, moon, stars and the clouds outside follow the tower clock (JST). What this floor adds is in WEATHER_PRESETS: tint, own clouds, fog.
 */
import * as THREE from 'three';
import { AincradClock, sunState } from '../../shared/sky/sky-core.js';
import { AincradSky, detectQuality, loadSkyData } from '../../shared/sky/sky-render.js';
import { skyPreset, WEATHER_PRESETS } from './world-data.js';
import { createFarSteel } from './assets/architecture/steel-rim.js';

const LOW_SUN = Math.sin(THREE.MathUtils.degToRad(11));    // shadows do not get longer than this
const TURN = Math.cos(THREE.MathUtils.degToRad(0.8));      // the shadows are drawn again when the sun has moved this far
const TIERS = { detail: 'high', smooth: 'low' };           // the choices of the shared settings page

/** Late afternoon of that day: the sun stands 4 degrees high. */
function duskMs(clock) {
  for (let hour = 14; hour < 20; hour += 0.05) { clock.setHours(hour); if (sunState(clock.ms).el < 4) break; }
  return clock.ms;
}

/**
 * By night a little light stays, so that one still finds the way.
 * update(dt) returns true when the direction of the light has changed (`light.way`), so that the shadows can follow.
 */
export function createFloorSky({ renderer, scene, camera, weather }) {
  loadSkyData().catch((error) => console.warn('Floor 31: star data did not load, a stand-in is used.', error));
  const clock = new AincradClock();
  const sky = new AincradSky({ renderer, scene, camera, preset: skyPreset(weather), quality: 'auto', autoQuality: true });
  sky.envIntensity = 0.55; sky.envHemiShare = 0.62;        // the stone of the town is pale: less of the sky's own light, more of the soft one
  const steel = createFarSteel(); scene.add(steel.mesh);
  const light = { way: new THREE.Vector3(0, 1, 0), color: new THREE.Color(), intensity: 1, night: 0 };
  const aim = new THREE.Vector3();
  let haze = 0;
  const api = {
    sky, clock, light,
    update(dt, { hemi, fog }, reach = 1) {
      sky.update(clock.tick(dt), dt);
      sky.applyLighting({ hemi, fog, scene });
      const L = sky.lighting;
      fog.density = L.fogDensity * reach;
      const dark = Math.max(L.night, 1 - Math.min(1, L.keyIntensity / 1.2));      // also between sunset and night, when neither sun nor moon helps
      hemi.intensity = Math.max(hemi.intensity, 2.6 * dark); hemi.color.lerp(NIGHT, 0.5 * dark);
      light.color.copy(L.keyColor); light.intensity = Math.max(L.keyIntensity, 0.7 * dark); light.night = L.night;
      steel.update(camera, L, haze);
      aim.copy(L.keyDir); aim.y = Math.max(aim.y, LOW_SUN); aim.normalize();
      if (aim.dot(light.way) > TURN) return false;
      light.way.copy(aim); return true;
    },
    setWeather(key) { haze = WEATHER_PRESETS[key].haze; sky.setPreset(skyPreset(key)); },
    /** Look at another time of day: 'noon', 'dusk' or 'night'; null = the tower clock. For the view from above only, a player always has the tower clock. */
    preview(time) {
      clock.sync(); if (!time) return;
      if (time === 'dusk') clock.setMs(duskMs(clock)); else clock.setHours(time === 'noon' ? 11 : 21);
      clock.setSpeed(1);
    },
    /** `choice` of the settings page: auto, detail or smooth. */
    setQuality(choice) {
      const tier = TIERS[choice];
      sky.setAutoQuality(!tier); sky.setQuality(tier ?? detectQuality(renderer));
    },
    dispose() { steel.mesh.removeFromParent(); steel.mesh.geometry.dispose(); steel.mesh.material.dispose(); sky.dispose(); },
  };
  api.setWeather(weather);
  return api;
}
const NIGHT = new THREE.Color(0.42, 0.55, 0.85);
