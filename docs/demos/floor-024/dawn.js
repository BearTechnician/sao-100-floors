// The light of the morning. In winter the sun comes up after half past six, but the lamps went out by the clock at six: for an hour
// the town was darker than at midnight. The lamps now burn until the sun is up, and the brightening sky lights the shaded streets.
// Only the morning is touched. `sunY` is the height of the sun's direction, the sine of its elevation. No Three.js here.
const smooth = (v, a, b) => { const t = Math.min(1,Math.max(0,(v-a)/(b-a))); return t*t*(3-2*t); };
const deg = Math.PI/180, up = el => Math.sin(el*deg);

const morning = hours => hours >= 5 && hours < 10;

// How much the lamps and windows burn, 0..1.
export function lampLight(hours, sunY) {
  const clock = smooth(hours,17.2,18.6)+1-smooth(hours,5.2,6.4);
  return morning(hours) ? Math.max(clock,1-smooth(sunY,up(-1),up(5))) : clock;
}

// Factor on the light of the sky: 1 at night and by day, most of it while the sun stands near the horizon.
export const skyLift = (hours, sunY, most = 1.6) => morning(hours) ? 1+most*smooth(sunY,up(-16),up(-3))*(1-smooth(sunY,up(5),up(16))) : 1;
