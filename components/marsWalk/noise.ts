// Deterministic 2D value noise (no external deps) used to shape Martian dune terrain
// and to place rocks/dust consistently for a given world coordinate. Continuous across
// the seam between recycled terrain tiles because it's evaluated on absolute world x/z,
// never on tile-local coordinates.

function hash2(x: number, z: number, seed: number): number {
  let n = Math.sin(x * 127.1 + z * 311.7 + seed * 74.7) * 43758.5453123;
  n -= Math.floor(n);
  return n;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smooth(t: number): number {
  return t * t * (3 - 2 * t);
}

export function valueNoise2D(x: number, z: number, seed: number): number {
  const x0 = Math.floor(x);
  const z0 = Math.floor(z);
  const x1 = x0 + 1;
  const z1 = z0 + 1;
  const tx = smooth(x - x0);
  const tz = smooth(z - z0);

  const v00 = hash2(x0, z0, seed);
  const v10 = hash2(x1, z0, seed);
  const v01 = hash2(x0, z1, seed);
  const v11 = hash2(x1, z1, seed);

  const top = lerp(v00, v10, tx);
  const bottom = lerp(v01, v11, tx);
  return lerp(top, bottom, tz);
}

/** Fractal Brownian motion: layered octaves of value noise for natural-looking dunes. */
export function fbm2D(x: number, z: number, seed: number, octaves = 4): number {
  let amplitude = 1;
  let frequency = 1;
  let sum = 0;
  let max = 0;
  for (let i = 0; i < octaves; i++) {
    sum += valueNoise2D(x * frequency, z * frequency, seed + i * 17.3) * amplitude;
    max += amplitude;
    amplitude *= 0.5;
    frequency *= 2.1;
  }
  return sum / max;
}

/**
 * Ground height (meters) at absolute world (x, z). Real rover-eye-level Mars terrain
 * (Gale Crater, Jezero) is mostly a subtly undulating rocky plain, not sweeping dunes -
 * so the large-scale relief here is kept low and slow, with a finer "regolith" bump
 * layered on top for the gritty, rubble-strewn texture visible in rover photos.
 */
export function terrainHeight(x: number, z: number, seed: number): number {
  const swell = fbm2D(x * 0.004, z * 0.004, seed, 3) * 2.2;
  const undulation = fbm2D(x * 0.02, z * 0.02, seed + 91, 2) * 0.5;
  const regolith = fbm2D(x * 0.35, z * 0.35, seed + 233, 2) * 0.14;
  return swell + undulation + regolith;
}
