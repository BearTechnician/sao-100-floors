// A shadow map is a depth picture, and three.js draws it into a target that holds two: a colour picture and a depth buffer. The shaders
// read only one of them, so the other is spent for nothing: 16.8 MB at 2048 px. Here the depth is the one that is read and the colour
// has one channel of eight bits, a quarter of the size. Shadows look the same.
// Newer three.js (r187) reads the depth already. Older ones (r170) pack the depth into the colour; there the shader is told to read the
// depth picture, and a map this file did not touch, such as another lamp's, is still read the old way. Not for VSM shadows.

const packed = 'unpackRGBAToDepth( texture2D( depths, uv ) )', done = new WeakMap();

/** true when this three.js packs the depth of a shadow into the colour; its shaders are changed the first time, so call it before the first picture. */
function reads(T) {
  if (done.has(T.ShaderChunk)) return done.get(T.ShaderChunk);
  const chunk = T.ShaderChunk.shadowmap_pars_fragment, old = chunk.includes(packed);
  // A depth picture reads as (depth, 0, 0, 1). A packed one never does: the lit background is (1, 1, 1, 1).
  if (old) T.ShaderChunk.shadowmap_pars_fragment = chunk.replaceAll(packed, 'leanDepth( texture2D( depths, uv ) )').replace('float texture2DCompare',
    'float leanDepth( vec4 v ) { return v.g == 0.0 && v.b == 0.0 && v.a == 1.0 ? v.r : unpackRGBAToDepth( v ); }\n\tfloat texture2DCompare');
  done.set(T.ShaderChunk, old); return old;
}

/** From now on every map the shadow of `light` gets is a lean one, also after `map` was set to null to change its size. */
export function leanShadow(T, renderer, { shadow }) {
  const old = reads(T);
  let map = null;
  const slim = t => {
    if (!t || t.texture.format !== T.RGBAFormat) return t; // one whose colour is read (VSM) stays as it is
    const colour = t.texture; colour.format = T.RedFormat;
    if (!old) return t;
    const depth = new T.DepthTexture(t.width, t.height, T.UnsignedIntType); t.depthTexture = depth;
    // three.js asks for `texture` twice: to make the target, and then to know what the shaders read
    Object.defineProperty(t, 'texture', { configurable: true, get: () => renderer.properties.get(t).__webglFramebuffer === undefined ? colour : depth, set() {} });
    return t;
  };
  map = slim(shadow.map);
  Object.defineProperty(shadow, 'map', { configurable: true, enumerable: true, get: () => map, set: t => { map = slim(t); } });
}
