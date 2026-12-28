// Floor 31 and the shared systems it uses: sky (S04), sword skills (S11), avatar. Run: node floors/floor-031/tools/shared-systems.test.mjs
// Neither a browser nor three.js is needed. How it looks and plays has to be tried in the game.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { validatePreset } from '../../../docs/shared/sky/sky-core.js';
import { CLIP_CATALOG, ONE_SHOT_CLIPS } from '../../../docs/shared/avatar/clip-data.mjs';
import { lessons } from '../../../docs/demos/floor-001/palette.js';
import { skyPreset, SKY_TIMES, WEATHER_PRESETS } from '../../../docs/demos/floor-031/world-data.js';
const read = (path) => readFileSync(new URL(`../../../docs/demos/${path}`, import.meta.url), 'utf8');
const page = read('floor-031/index.html'); const skills = read('floor-031/sword-skills.js'); const game = read('floor-031/floor31-game.js');

for (const key of Object.keys(WEATHER_PRESETS)) assert.deepEqual(validatePreset(skyPreset(key)), [], `${key}: preset of the shared sky`);
// Every weather of the document can be chosen, and the light rain falls near the camera and from the shared sky.
const cycle = [...readFileSync(new URL('../environment.yaml', import.meta.url), 'utf8').matchAll(/- state: "(\w+)"/g)].map(([, state]) => state);
assert.deepEqual(Object.keys(WEATHER_PRESETS).sort(), cycle.sort());
assert.ok(WEATHER_PRESETS.light_rain.rain > 0 && WEATHER_PRESETS.light_rain.sky.weather.type === 'rain');
for (const time of ['live', 'noon', 'dusk', 'night']) assert.ok(SKY_TIMES[time], time);
// One entry per shared skill, and every movement exists in the shared avatar and ends by itself.
assert.equal(skills.match(/const SKILLS = \[(.*)\];/)[1].match(/\['/g).length, lessons.length);
const clips = new Set(Object.values(CLIP_CATALOG).flat()); const used = [...new Set(skills.match(/'(Skill|Slash|Parry|Dodge)\w+'/g).map((name) => name.slice(1, -1)))];
assert.equal(used.length, 8);
for (const clip of used) assert.ok(clips.has(clip) && ONE_SHOT_CLIPS.has(clip), clip);
// Same address as practice.js, or the bar and the practice page would be two different ones.
const address = (text) => text.match(/palette\.js\?v=\d+/)[0];
assert.equal(address(page), address(read('floor-001/practice.js')));
// Players keep the time of the tower: the preview is given up when the game starts.
assert.match(read('floor-031/world-engine.js'), /floorSky\.preview\(null\)/);
assert.ok(!/Digit[123]/.test(game), 'the keys 1 2 3 belong to the shared quick bar');
console.log('shared systems: 7 checks passed');
