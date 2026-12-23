// The steel at the edge of the floor. Run: node floors/floor-031/tools/steel-rim.test.mjs   (reads the source; needs neither a browser nor three.js)
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const source = read('../../../docs/demos/floor-031/assets/architecture/steel-rim.js');
const number = (pattern, text = source) => Number(text.match(pattern)?.[1]);

const ceiling = number(/CEILING = (\d+)/);
assert.equal(ceiling, number(/sky_dome_ceiling_height_m:\s*(\d+)/, read('../environment.yaml')), 'underside at the height in environment.yaml');
const pillars = number(/PILLARS = (\d+)/); assert.ok(pillars >= 8 && pillars <= 12, `${pillars} pillars`);
// The lookout (YARDS.lookout) must face a gap: the nearest pillar is half a step away.
assert.match(source, /LOOKOUT \+ \(\(k \+ 0\.5\) \/ PILLARS\)/);
const foot = number(/FOOT = \{ r: (\d+)/); assert.ok(foot - 8.2 * 1.2 > 334, 'pillars stand outside the ground people can walk on');
console.log('steel rim: 4 checks passed');
