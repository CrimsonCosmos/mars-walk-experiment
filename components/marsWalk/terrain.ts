// Recyclable terrain tiles for the infinite Mars walk. Each tile is a displaced plane
// whose vertex heights come from terrainHeight() evaluated on absolute world coordinates,
// so neighboring tiles line up seamlessly with no visible seam when one gets recycled
// from behind the camera to out in front.

import type * as THREE from "three";
import { terrainHeight, fbm2D } from "./noise";

export const TILE_LENGTH = 120;
// Wide enough that its side edges never enter frame even at the far edge of fog visibility -
// a narrower plane here was the cause of a fake "planet curvature" horizon: the camera was
// seeing past the ground plane's actual edge into fog whose color happened to be close to
// the ground color, reading as a curved horizon instead of a rendering artifact.
export const TILE_WIDTH = 1400;
export const TILE_SEGMENTS_X = 140;
export const TILE_SEGMENTS_Z = 28;
export const MARS_SEED = 384711;

export interface TerrainTile {
  mesh: THREE.Mesh;
  centerZ: number;
}

function ironOxideColor(T: typeof THREE, height: number, x: number, z: number): THREE.Color {
  const patch = fbm2D(x * 4.2, z * 4.2, MARS_SEED + 700, 2);
  const crest = Math.max(0, Math.min(1, height / 3 + 0.4));
  // Pushed more saturated/orange than a first pass, to match the vivid enhanced-color
  // tone real published Mars rover photos are usually shown in.
  const r = 0.68 + crest * 0.06 + patch * 0.1;
  const g = 0.34 + crest * 0.03 + patch * 0.06;
  const b = 0.2 + crest * 0.02 + patch * 0.04;
  return new T.Color(r, g, b);
}

export function buildTerrainTile(T: typeof THREE, centerZ: number): TerrainTile {
  const geo = new T.PlaneGeometry(TILE_WIDTH, TILE_LENGTH, TILE_SEGMENTS_X, TILE_SEGMENTS_Z);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const tmp = new T.Color();
  for (let i = 0; i < pos.count; i++) {
    const localX = pos.getX(i);
    const localZ = pos.getZ(i);
    const worldX = localX;
    const worldZ = localZ + centerZ;
    const h = terrainHeight(worldX, worldZ, MARS_SEED);
    pos.setY(i, h);
    tmp.copy(ironOxideColor(T, h, worldX, worldZ));
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }
  geo.attributes.position.needsUpdate = true;
  geo.setAttribute("color", new T.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const material = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 1,
    metalness: 0,
    flatShading: false,
  });

  const mesh = new T.Mesh(geo, material);
  mesh.position.z = centerZ;
  mesh.receiveShadow = true;
  return { mesh, centerZ };
}

export function repositionTerrainTile(T: typeof THREE, tile: TerrainTile, newCenterZ: number): void {
  const geo = tile.mesh.geometry as THREE.PlaneGeometry;
  const pos = geo.attributes.position;
  const colorAttr = geo.getAttribute("color") as THREE.BufferAttribute;
  const tmp = new T.Color();
  for (let i = 0; i < pos.count; i++) {
    const localX = pos.getX(i);
    const localZ = pos.getZ(i);
    const worldX = localX;
    const worldZ = localZ + newCenterZ;
    const h = terrainHeight(worldX, worldZ, MARS_SEED);
    pos.setY(i, h);
    tmp.copy(ironOxideColor(T, h, worldX, worldZ));
    colorAttr.setXYZ(i, tmp.r, tmp.g, tmp.b);
  }
  pos.needsUpdate = true;
  colorAttr.needsUpdate = true;
  geo.computeVertexNormals();
  tile.mesh.position.z = newCenterZ;
  tile.centerZ = newCenterZ;
}

export function sampleGroundHeight(worldX: number, worldZ: number): number {
  return terrainHeight(worldX, worldZ, MARS_SEED);
}
