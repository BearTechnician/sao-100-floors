import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { lampLight, skyLift } from '../docs/demos/floor-024/dawn.js';

const up = el => Math.sin(el*Math.PI/180);
// The sun at the hour, in the first days of January at the latitude of the sky.
const winter = [[5,-25.1],[5.5,-19.1],[6,-13.2],[6.5,-7.4],[7,-1.9],[7.5,3.2],[8,8.3],[10.5,27.9]];

test('the lamps burn until the sun is up in winter, and are out by eight', () => {
  for (const [h,el] of winter.slice(0,5)) assert.ok(lampLight(h,up(el)) > .95,'dark at '+h);
  const half = lampLight(7.5,up(3.2));
  assert.ok(half > .05 && half < .6);
  for (const [h,el] of winter.slice(6)) assert.equal(lampLight(h,up(el)),0);
});

test('a summer morning keeps the old hours: the sun is long up when the lamps go out', () => {
  assert.equal(lampLight(5,up(6)),1);
  assert.equal(lampLight(6.4,up(22)),0);
  assert.ok(Math.abs(lampLight(5.8,up(15))-.5) < .01);
});

test('evening and night are the ones that were approved', () => {
  for (const h of [0,2,4.9,18.6,21,23.9]) { assert.equal(lampLight(h,up(-60)),1); assert.equal(skyLift(h,up(-60)),1); }
  for (const h of [12,16,17.2]) assert.equal(lampLight(h,up(2)),0);
  for (const h of [15,16.5,17,17.5,18]) assert.equal(skyLift(h,up(-2)),1);
});

test('the sky lights the streets most while the sun is at the horizon, without a jump', () => {
  assert.equal(skyLift(5.5,up(-19)),1);
  assert.equal(skyLift(10,up(25)),1);
  assert.ok(skyLift(6.5,up(-7.4)) > 1.6 && skyLift(7,up(-1.9)) > 2.4 && skyLift(7.5,up(3.2)) > 2.4);
  for (let el = -25; el < 25; el += .1) assert.ok(Math.abs(skyLift(7,up(el+.1))-skyLift(7,up(el))) < .03);
});

test('main.js lights lamps, people and the plaza by the same rule', () => {
  const main = readFileSync(new URL('../docs/demos/floor-024/main.js',import.meta.url),'utf8');
  assert.match(main,/const evening = lampLight\(hours,sky\.lighting\.sunDir\.y\)/);
  assert.match(main,/hemi\.intensity \*= skyLift\(/);
  assert.match(main,/glow\.intensity = Math\.max\(clock\.time\.hours < 10 \? 7\*lampLight\(/);
});
