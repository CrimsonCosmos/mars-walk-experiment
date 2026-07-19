// Distant rolling hill silhouette on the horizon - a big part of what real Mars landscape
// photos read as "real" that a flat horizon line doesn't: crater rims and low ridges are
// almost always visible in the distance. Built as an explicit jagged ring (not a stock
// CylinderGeometry, whose two-ring topology made per-vertex height assignment fragile and
// hard to verify) that always recenters on the camera (x, z) each frame, like the sky
// dome, so it reads as infinitely distant regardless of how far the walk has gone.
//
// Colored with a single flat, muted, haze-desaturated tone rather than per-vertex tinting -
// real distant ridges are flattened toward a uniform silhouette by atmospheric dust haze,
// so shading detail this far away would actually read as less realistic, not more.
// Ignores scene fog (material.fog = false) since the flat color already bakes in the haze.

import type * as THREE from "three";
import { fbm2D } from "./noise";

export const HILL_RADIUS = 220;
const HILL_SEGMENTS = 80;
const HILL_SEED = 71190;
const HILL_BASE_Y = -8;
const HILL_MIN_HEIGHT = 4;
const HILL_MAX_HEIGHT = 17;

export function createHillRing(T: typeof THREE): THREE.Mesh {
  const ringVerts = HILL_SEGMENTS + 1;
  const positions = new Float32Array(ringVerts * 2 * 3);

  for (let i = 0; i < ringVerts; i++) {
    const angle = (i / HILL_SEGMENTS) * Math.PI * 2;
    const cx = Math.cos(angle);
    const cz = Math.sin(angle);
    const ridge = fbm2D(cx * 2.4, cz * 2.4, HILL_SEED, 4) * 0.5 + 0.5; // -> [0, 1]
    const topY = HILL_BASE_Y + HILL_MIN_HEIGHT + ridge * (HILL_MAX_HEIGHT - HILL_MIN_HEIGHT);
    const x = cx * HILL_RADIUS;
    const z = cz * HILL_RADIUS;

    const bottomIdx = i * 2;
    const topIdx = i * 2 + 1;
    positions[bottomIdx * 3] = x;
    positions[bottomIdx * 3 + 1] = HILL_BASE_Y;
    positions[bottomIdx * 3 + 2] = z;
    positions[topIdx * 3] = x;
    positions[topIdx * 3 + 1] = topY;
    positions[topIdx * 3 + 2] = z;
  }

  const indices: number[] = [];
  for (let i = 0; i < HILL_SEGMENTS; i++) {
    const bl = i * 2;
    const tl = i * 2 + 1;
    const br = (i + 1) * 2;
    const tr = (i + 1) * 2 + 1;
    // Winding faces inward (toward the camera at the center) since we're looking at this
    // ring from the inside, the same as a skybox.
    indices.push(bl, tl, br, tl, tr, br);
  }

  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const material = new T.MeshBasicMaterial({
    color: 0x8a5a3e,
    side: T.DoubleSide,
    fog: false,
    depthWrite: false,
  });
  const mesh = new T.Mesh(geo, material);
  mesh.renderOrder = -0.5;
  return mesh;
}
