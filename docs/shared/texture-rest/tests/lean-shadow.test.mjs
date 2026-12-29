import test from 'node:test';
import assert from 'node:assert/strict';
import { leanShadow } from '../lean-shadow.js';
import * as r170 from '../../../demos/floor-041/three.module.min.js';

const map = (T, format = T.RGBAFormat) => new T.WebGLRenderTarget(64, 64, { format });
const renderer = () => { const all = new WeakMap(); return { properties: { get: (o) => all.get(o) ?? all.set(o, {}).get(o) } }; };

test('three.js that reads the depth (r187): the unread colour gets one small channel', () => {
  const T = { RGBAFormat: 1, RedFormat: 2, ShaderChunk: { shadowmap_pars_fragment: 'texture2D( depths, uv ).r' } }, light = { shadow: { map: null } }, one = (format) => ({ texture: { format } });
  leanShadow(T, renderer(), light);
  light.shadow.map = one(1);
  assert.equal(light.shadow.map.texture.format, 2);
  light.shadow.map = one(7); // VSM: its colour is read
  assert.equal(light.shadow.map.texture.format, 7);
  light.shadow.map = null;
  assert.equal(light.shadow.map, null);
  assert.equal(T.ShaderChunk.shadowmap_pars_fragment, 'texture2D( depths, uv ).r');
});

test('three.js that packs the depth into the colour (r170): the shaders read the depth picture once the target is made', () => {
  assert.equal(r170.REVISION, '170');
  const gl = renderer(), light = new r170.DirectionalLight(), before = r170.ShaderChunk.shadowmap_pars_fragment;
  leanShadow(r170, gl, light); leanShadow(r170, gl, new r170.DirectionalLight());
  const chunk = r170.ShaderChunk.shadowmap_pars_fragment;
  assert.notEqual(chunk, before);
  assert.equal(chunk.match(/float leanDepth/g).length, 1);
  assert.match(chunk, /step\( compare, leanDepth\( texture2D\( depths, uv \) \) \)/);
  const target = map(r170), colour = target.texture;
  light.shadow.map = target;
  assert.equal(target.texture, colour);
  assert.equal(colour.format, r170.RedFormat);
  gl.properties.get(target).__webglFramebuffer = {}; // three.js has made it
  assert.equal(target.texture, target.depthTexture);
  assert.deepEqual([target.depthTexture.image.width, target.depthTexture.type], [64, r170.UnsignedIntType]);
  assert.equal(target.textures[0], colour);
});
