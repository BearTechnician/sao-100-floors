// ai_assisted: true · human_reviewed: false
import test from 'node:test';
import assert from 'node:assert/strict';
import { skyMoved, weatherBlend } from './fjord-light.js';

const sun = elevation => ({ x: Math.cos(elevation), y: Math.sin(elevation), z: 0 });

test('stationary observer keeps tiny sky drift cached, then gets a new shadow', () => {
  const baked = sun(0.18);
  assert.equal(skyMoved(sun(0.181), baked, 120), false);
  assert.equal(skyMoved(sun(0.19), baked, 0.1), false);
  assert.equal(skyMoved(sun(0.19), baked, 0.5), true);
  assert.equal(skyMoved(baked, baked, 10000), false);
});

test('clock jump and first bake bypass the refresh interval', () => {
  assert.equal(skyMoved(sun(0.1), sun(0.9), 0), true);
  assert.equal(skyMoved(sun(0.1), { x: 0, y: 0, z: 0 }, 0), true);
});

test('weather fade has the same duration at 24, 60 and 120 fps', () => {
  for (const fps of [24, 60, 120]) {
    let clear = 1;
    for (let frame = 0; frame < fps; frame++) clear = weatherBlend(clear, 0.12, 1 / fps);
    assert.ok(Math.abs(clear - (0.12 + 0.88 * 0.98 ** 60)) < 1e-10);
  }
  assert.equal(weatherBlend(1, 0.12, 0), 1);
  assert.equal(weatherBlend(0.12, 1, 100), 1);
});
