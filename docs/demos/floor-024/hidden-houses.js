// Which pieces of the town are wholly behind houses, as seen from the streets. The ground is divided into squares; for each square the
// pieces that can be seen from it are looked up once, a little every frame. A piece is left out only when it can be seen neither from the
// camera's square nor from the eight round it, so it is back in the picture before the camera comes round the corner. A piece that is
// not looked up yet is drawn. Plain numbers, no three.js; `blocked` says whether a house stands between two points.

// From the lake the view of the town changes slowly, so squares more than `off` metres from it are larger, the more
// the farther: a runner does not outrun them.
const fine = 4, coarse = 16, off = 80, across = 400, storey = 3, highest = 12;

/** Points round a box, a little outside it: none of them in sight means the thing itself is not. */
export function outside({min,max}, room = .5) {
  const [x0,x1,z0,z1] = [min.x-room,max.x+room,min.z-room,max.z+room], x = (x0+x1)/2, z = (z0+z1)/2;
  const round = y => [[x0,z0],[x1,z0],[x1,z1],[x0,z1],[x,z0],[x1,z],[x,z1],[x0,z]].map(([a,b]) => [a,y,b]);
  return [[x,max.y+room,z],...round(max.y+room),...round(Math.min(max.y,min.y+1.5))];
}

/**
 * `boxes` are {min, max}; `ms` is the time a frame may spend. `update(eye)` gives a list of 0 and 1 (1: hidden), or null when everything
 * is to be drawn. The time is looked at after every line of sight, so a frame goes over by one line at most. The same list object comes back as long as nothing changes.
 */
export function createHidden(blocked, boxes, {ms = 1.2, now = () => performance.now()} = {}) {
  const points = boxes.map(box => outside(box)), squares = new Map(), hint = new Uint8Array(boxes.length);
  const reach = 900, bounds = boxes.reduce((b,{min,max}) => [Math.min(b[0],min.x),Math.max(b[1],max.x),Math.min(b[2],min.z),Math.max(b[3],max.z)],[Infinity,-Infinity,Infinity,-Infinity]);
  let shown = null, last = '', eyes = [], list = null, next = boxes.length, tried = 0;
  // Whether a house stands between two points. The line over the lake up to the edge of the town meets none, so it is left out.
  function behind([x,y,z], p) {
    let from = 0;
    for (const [a,b,low,high] of [[x,p[0],bounds[0],bounds[1]],[z,p[2],bounds[2],bounds[3]]]) if (a < low-10 || a > high+10) from = Math.max(from,((a < low ? low-10 : high+10)-a)/(b-a));
    return blocked(x+(p[0]-x)*from,y+(p[1]-y)*from,z+(p[2]-z)*from,...p);
  }
  function place(ix, level, iz, eye, square) {
    const key = [square,ix,level,iz].join();
    let s = squares.get(key);
    if (!s) {
      const covered = (x,y,z) => blocked(x,y,z,x,y+60,z), y = (level+1)*storey;
      // The camera's own square is looked at from the camera, its neighbours from their middle; inside a house there is nothing to see.
      const at = [[eye.x,y,eye.z],[(ix+.5)*square,y,(iz+.5)*square]].slice(eye.own ? 0 : 1).find(p => !covered(...p));
      squares.set(key,s = {at,known:at ? new Uint8Array(boxes.length) : null}); // 0 not looked up, 1 seen from here, 2 not seen
    }
    return s;
  }
  // Looks from square `s` at piece `i`, first at the point that was in sight last time. False when the time is up before the answer.
  function look(s, i, until) {
    for (const n=points[i].length;tried<n;) {
      const k = (hint[i]+tried++)%n;
      if (!behind(s.at,points[i][k])) { hint[i] = k; tried = 0; s.known[i] = 1; return true; }
      if (tried < n && now() > until) return false;
    }
    tried = 0;
    s.known[i] = 2;
    return true;
  }
  // Goes on with the pieces where the last frame stopped. A piece seen from one square is settled; one that no square sees is hidden at once.
  function work(until) {
    let changed = false;
    while (next < boxes.length) {
      if (!eyes.some(s => s.known[next] === 1)) {
        const s = eyes.find(e => !e.known[next]);
        if (s) {
          if (!look(s,next,until) || now() > until) break;
          continue;
        }
        if (!list[next]) { if (!changed) list = list.slice(); changed = true; list[next] = 1; }
      }
      next++;
    }
    return shown = list;
  }
  return {
    squares,
    get done() { return next >= boxes.length; },
    update(eye) {
      if (eye.y > highest || eye.x < bounds[0]-reach || eye.x > bounds[1]+reach || eye.z < bounds[2]-reach || eye.z > bounds[3]+reach) { last = ''; next = boxes.length; return shown = null; }
      const away = Math.max(bounds[0]-eye.x,eye.x-bounds[1],bounds[2]-eye.z,eye.z-bounds[3]), square = away > across ? 3*coarse : away > off ? coarse : fine;
      const ix = Math.floor(eye.x/square), iz = Math.floor(eye.z/square), level = Math.max(0,Math.floor(eye.y/storey)), until = now()+ms;
      const key = [square,ix,level,iz].join();
      if (key === last) return next < boxes.length && shown ? work(until) : shown;
      last = key;
      // The camera's own square first, then the others by how near they are.
      const middle = ([dx,dz]) => Math.hypot((ix+dx+.5)*square-eye.x,(iz+dz+.5)*square-eye.z);
      const round = [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]].sort((a,b) => middle(a)-middle(b));
      eyes = [[0,0],...round].map(([dx,dz]) => place(ix+dx,level,iz+dz,{x:eye.x,z:eye.z,own:!dx && !dz},square)).filter(s => s.known);
      tried = 0;
      if (eyes.length < 3) { next = boxes.length; return shown = null; }
      // What the squares know already holds at once; the rest is drawn until it is looked up.
      next = 0;
      list = Uint8Array.from(boxes,(_,i) => Number(eyes.every(s => s.known[i] === 2)));
      return work(until);
    }
  };
}
