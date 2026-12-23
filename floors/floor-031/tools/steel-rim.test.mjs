// The steel round the floor. Run: node floors/floor-031/tools/steel-rim.test.mjs   (reads the source; needs neither a browser nor three.js)
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const demo = '../../../docs/demos/floor-031/';
const source = read(`${demo}assets/architecture/steel-rim.js`); const engine = read(`${demo}world-engine.js`);
const number = (pattern, text = source) => Number(text.match(pattern)?.[1]);

const rim = number(/RIM = (\d+)/);
assert.equal(rim * 2, number(/^diameter_km:\s*([\d.]+)/m, read('../README.md')) * 1000, 'the far rim is as wide as the floor in README.md');
// The true ceiling is stretched so that its underside shows: 10 to 15 degrees above the horizon at the rim.
assert.ok(number(/CEILING = (\d+)/) >= number(/sky_dome_ceiling_height_m:\s*(\d+)/, read('../environment.yaml')), 'not lower than in environment.yaml');
const rise = (Math.atan(number(/CEILING = (\d+)/) / rim) * 180) / Math.PI; assert.ok(rise > 10 && rise < 15, `${rise} degrees`);
assert.match(source, /- \$\{LOOKOUT\.toFixed\(5\)\}\) \/ TURN \* N;\s+float off = \(fract\(a\) - 0\.5\)/, 'the lookout faces a gap');
for (const used of ['${FAR_STEEL}', '...farSteelUniforms()', 'lightFarSteel(skyUniforms, weather)', 'farSteel(col, way, cameraPosition, midColor)']) assert.ok(engine.includes(used), used);
console.log('steel rim: 5 checks passed');
