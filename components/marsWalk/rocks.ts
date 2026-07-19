// Rock/rubble scattered across each terrain tile. Real rover-eye-level Mars ground
// (Gale Crater, Jezero) isn't sand with rocks placed on top - it reads as densely covered,
// often fractured bedrock: broken flat slabs sitting flush or tilted among rubble, with
// rounded boulders and gravel packed in between and barely any bare sand showing through.
// Three density/shape tiers approximate that: flat fractured slabs, rounded boulders, and
// a dense gravel layer - in a mix of dark basalt and lighter wind-weathered rust rock.
//
// One InstancedMesh per tier is shared across all tiles; each tile owns a fixed range of
// instance slots that get re-randomized (new position/rotation/scale/color) whenever that
// tile is recycled to a new centerZ - same pattern as the terrain tile itself, just for
// instance transforms instead of vertex data.

import type * as THREE from "three";
import { mulberry32 } from "../snowCrashCity/rng";
import { sampleGroundHeight } from "./terrain";
import { TILE_LENGTH, TILE_WIDTH } from "./terrain";

export const SLABS_PER_TILE = 34;
export const BOULDERS_PER_TILE = 46;
export const PEBBLES_PER_TILE = 260;
// Rock/rubble is scattered across a walkable band, not the full (very wide) terrain plane -
// most of that width only exists to keep the horizon flat, and is never approached.
const SCATTER_HALF_WIDTH = Math.min(TILE_WIDTH / 2, 44);
export const PATH_HALF_WIDTH = 1.1; // keep the biggest rock clear of the straight walking line

// Saturated terracotta/rust and dark basalt - the vivid, high-saturation tones seen in
// enhanced-color Perseverance/Curiosity MastCam releases (the reference this was checked
// against), not the more muted true-color renditions.
const ROCK_PALETTE: Array<[number, number, number]> = [
  [0.7, 0.32, 0.15],
  [0.6, 0.25, 0.12],
  [0.78, 0.44, 0.24],
  [0.3, 0.18, 0.13],
  [0.4, 0.25, 0.17],
];

export interface RockField {
  slabs: THREE.InstancedMesh;
  boulders: THREE.InstancedMesh;
  pebbles: THREE.InstancedMesh;
}

function makeInstancedMesh(
  T: typeof THREE,
  geo: THREE.BufferGeometry,
  tileCount: number,
  perTile: number
): THREE.InstancedMesh {
  // No `vertexColors: true` here - that flag expects a per-vertex "color" attribute on
  // the geometry (which these don't have) and reading a missing attribute renders black.
  // Per-instance tinting instead comes from `instanceColor` below, which THREE applies
  // automatically to InstancedMesh regardless of this flag.
  const material = new T.MeshStandardMaterial({
    roughness: 0.96,
    metalness: 0.03,
    flatShading: true,
  });
  const mesh = new T.InstancedMesh(geo, material, perTile * tileCount);
  mesh.instanceMatrix.setUsage(35048); // THREE.DynamicDrawUsage
  mesh.instanceColor = new T.InstancedBufferAttribute(new Float32Array(perTile * tileCount * 3), 3);
  mesh.instanceColor.setUsage(35048);
  return mesh;
}

export function createRockField(T: typeof THREE, tileCount: number): RockField {
  return {
    slabs: makeInstancedMesh(T, new T.BoxGeometry(1, 1, 1), tileCount, SLABS_PER_TILE),
    boulders: makeInstancedMesh(T, new T.IcosahedronGeometry(1, 1), tileCount, BOULDERS_PER_TILE),
    pebbles: makeInstancedMesh(T, new T.IcosahedronGeometry(1, 0), tileCount, PEBBLES_PER_TILE),
  };
}

function pickWorldXZ(rng: () => number, centerZ: number, pathClearance: number): { worldX: number; worldZ: number } {
  const localZ = (rng() - 0.5) * TILE_LENGTH;
  let localX = (rng() - 0.5) * SCATTER_HALF_WIDTH * 2;
  if (Math.abs(localX) < pathClearance) {
    localX = localX >= 0 ? localX + pathClearance : localX - pathClearance;
  }
  return { worldX: localX, worldZ: centerZ + localZ };
}

function rockColor(T: typeof THREE, rng: () => number): THREE.Color {
  const [r, g, b] = ROCK_PALETTE[Math.floor(rng() * ROCK_PALETTE.length)];
  const shade = 0.8 + rng() * 0.4;
  return new T.Color(r * shade, g * shade, b * shade);
}

/** Flat, often-tilted fractured rock plates - the broken-bedrock "flagstone" look. */
function scatterSlabs(T: typeof THREE, mesh: THREE.InstancedMesh, tileIndex: number, centerZ: number, rng: () => number): void {
  const dummy = new T.Object3D();
  const color = new T.Color();
  const base = tileIndex * SLABS_PER_TILE;

  for (let i = 0; i < SLABS_PER_TILE; i++) {
    const { worldX, worldZ } = pickWorldXZ(rng, centerZ, PATH_HALF_WIDTH * 0.6);
    const groundY = sampleGroundHeight(worldX, worldZ);
    const width = 0.5 + rng() * 2.4;
    const depth = 0.4 + rng() * 1.8;
    const thickness = 0.05 + rng() * 0.22;
    // Mostly flush with the ground (broken bedrock lying flat), with some pieces tilted
    // as if heaved or fractured at an angle.
    const tilt = rng() < 0.65 ? (rng() - 0.5) * 0.18 : (rng() - 0.5) * 0.9;

    dummy.position.set(worldX, groundY + thickness * 0.4, worldZ);
    dummy.rotation.set(tilt, rng() * Math.PI * 2, tilt * 0.6);
    dummy.scale.set(width, thickness, depth);
    dummy.updateMatrix();
    mesh.setMatrixAt(base + i, dummy.matrix);
    mesh.setColorAt(base + i, color.copy(rockColor(T, rng)));
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
}

/** Rounded boulders and dense gravel, tumbled at random angles. */
function scatterRounded(
  T: typeof THREE,
  mesh: THREE.InstancedMesh,
  perTile: number,
  tileIndex: number,
  centerZ: number,
  rng: () => number,
  minScale: number,
  maxScale: number,
  pathClearance: number
): void {
  const dummy = new T.Object3D();
  const color = new T.Color();
  const base = tileIndex * perTile;

  for (let i = 0; i < perTile; i++) {
    const { worldX, worldZ } = pickWorldXZ(rng, centerZ, pathClearance);
    const groundY = sampleGroundHeight(worldX, worldZ);
    const scale = minScale + rng() * (maxScale - minScale);

    dummy.position.set(worldX, groundY + scale * 0.32, worldZ);
    dummy.rotation.set(rng() * Math.PI, rng() * Math.PI, rng() * Math.PI);
    dummy.scale.set(scale * (0.75 + rng() * 0.5), scale * (0.55 + rng() * 0.55), scale * (0.75 + rng() * 0.5));
    dummy.updateMatrix();
    mesh.setMatrixAt(base + i, dummy.matrix);
    mesh.setColorAt(base + i, color.copy(rockColor(T, rng)));
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
}

/** Re-randomizes the instance ranges owned by `tileIndex` for a tile now centered at `centerZ`. */
export function scatterRocksForTile(T: typeof THREE, field: RockField, tileIndex: number, centerZ: number): void {
  const seed = (Math.round(centerZ * 13) ^ 0x9e3779b9) >>> 0;
  scatterSlabs(T, field.slabs, tileIndex, centerZ, mulberry32(seed));
  // Independent RNG streams (offset seeds) so the tiers don't correlate with each other.
  scatterRounded(T, field.boulders, BOULDERS_PER_TILE, tileIndex, centerZ, mulberry32(seed ^ 0x2545f491), 0.12, 0.85, PATH_HALF_WIDTH);
  scatterRounded(T, field.pebbles, PEBBLES_PER_TILE, tileIndex, centerZ, mulberry32(seed ^ 0x9e3779b1), 0.02, 0.13, PATH_HALF_WIDTH * 0.3);
}
