// ai_assisted: true · human_reviewed: false
// Unit vectors. About a quarter degree moves a 12 m shadow by 5 cm.
// Time jumps (changing the look or the clock) must invalidate both maps immediately.
export function skyMoved(key, baked, age) {
  const x = key.x - baked.x, y = key.y - baked.y, z = key.z - baked.z;
  const delta = x*x + y*y + z*z;
  return delta >= 0.01 || (age >= 0.5 && delta >= 0.00002);
}

// Preserve the old transition time at 60 Hz, including on slower devices.
export function weatherBlend(from, to, dt) {
  return to + (from - to) * Math.pow(0.98, Math.max(0, dt) * 60);
}
