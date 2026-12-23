// A mesh that reaches all round the lake or far along it is one draw, and one box round it is always in the picture. Its triangles are
// kept in parts, one after another, and only the run of parts that can be seen is drawn: a few spheres a frame, still one draw.

/** The run of parts to draw as [first, count] when `seen` tells which are in sight; in a ring the run may go past the last part. */
export function runOf(seen, ring) {
  const n = seen.length;
  if (!seen.includes(true)) return [0,0];
  if (!ring) { const first = seen.indexOf(true); return [first,seen.lastIndexOf(true)-first+1]; }
  // Everything but the longest gap.
  let gap = 0, after = 0;
  for (let i=0,now=0;i<2*n;i++) {
    now = seen[i%n] ? 0 : now+1;
    if (now > gap) { gap = now; after = (i+1)%n; }
  }
  return [after,n-gap];
}

/**
 * Draws only the parts of `mesh` in sight. A `ring` round the middle of the floor is cut by the angle (within a part the triangles keep
 * their order), anything else by the order of its triangles. `room`: metres by which the shader may move a point. The mesh stands at the origin.
 */
export function onlyInView(T, mesh, {parts = 48, ring = false, room = 0} = {}) {
  const {geometry} = mesh, at = geometry.attributes.position, from = Array.from(geometry.index.array), total = from.length/3;
  const lists = Array.from({length:parts},() => []), balls = [], p = new T.Vector3(), box = new T.Box3();
  for (let t=0;t<total;t++) {
    const corners = from.slice(t*3,t*3+3), turn = Math.atan2(...['getZ','getX'].map(get => corners.reduce((s,i) => s+at[get](i),0)))/(2*Math.PI)+.5;
    lists[Math.min(parts-1,Math.floor((ring ? turn : t/total)*parts))].push(...corners);
  }
  for (const list of lists) {
    box.makeEmpty();
    for (const i of list) box.expandByPoint(p.fromBufferAttribute(at,i));
    const ball = box.getBoundingSphere(new T.Sphere());
    ball.radius += room;
    balls.push(ball);
  }
  const starts = [0], twice = ring ? [...lists,...lists] : lists;
  for (const list of twice) starts.push(starts.at(-1)+list.length);
  geometry.setIndex(twice.flat());
  const cone = new T.Frustum(), view = new T.Matrix4();
  mesh.frustumCulled = false;
  mesh.onBeforeRender = (renderer,scene,camera) => {
    cone.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    const [first,count] = runOf(balls.map((b,i) => lists[i].length > 0 && cone.intersectsSphere(b)),ring);
    // A start behind the last triangle leaves the draw out.
    if (count) geometry.setDrawRange(starts[first],starts[first+count]-starts[first]); else geometry.setDrawRange(starts.at(-1)+3,0);
  };
  return mesh;
}
