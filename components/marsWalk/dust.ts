// Ambient dust motes drifting around the walker - small warm particles inside a box
// volume that's recentered on the camera every frame (positions stored relative to a
// moving origin), so the cloud always surrounds the player without needing to track
// or recycle individual particles as the walk continues indefinitely.

import type * as THREE from "three";

// Kept low and dim on purpose: floated too high/bright, these read as a starfield in a
// daytime sky (the exact bug seen in an earlier pass) instead of ground-hugging haze.
export const DUST_COUNT = 260;
export const DUST_RADIUS_XZ = 70;
export const DUST_HEIGHT = 3.2;

export interface DustField {
  points: THREE.Points;
  velocities: Float32Array;
}

export function createDustField(T: typeof THREE): DustField {
  const positions = new Float32Array(DUST_COUNT * 3);
  const velocities = new Float32Array(DUST_COUNT * 3);
  for (let i = 0; i < DUST_COUNT; i++) {
    positions[i * 3] = (Math.random() - 0.5) * DUST_RADIUS_XZ * 2;
    positions[i * 3 + 1] = Math.random() * DUST_HEIGHT;
    positions[i * 3 + 2] = (Math.random() - 0.5) * DUST_RADIUS_XZ * 2;
    velocities[i * 3] = (Math.random() - 0.5) * 0.15;
    velocities[i * 3 + 1] = Math.random() * 0.015 + 0.004;
    velocities[i * 3 + 2] = (Math.random() - 0.5) * 0.15;
  }

  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.BufferAttribute(positions, 3));

  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 32;
  const ctx = canvas.getContext("2d")!;
  const grad = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
  grad.addColorStop(0, "rgba(196,164,132,0.5)");
  grad.addColorStop(1, "rgba(196,164,132,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 32, 32);
  const texture = new T.CanvasTexture(canvas);

  const material = new T.PointsMaterial({
    size: 0.5,
    map: texture,
    transparent: true,
    opacity: 0.4,
    depthWrite: false,
    sizeAttenuation: true,
  });

  const points = new T.Points(geo, material);
  return { points, velocities };
}

export function updateDustField(dust: DustField, cameraX: number, cameraZ: number, delta: number): void {
  const geo = dust.points.geometry as THREE.BufferGeometry;
  const pos = geo.getAttribute("position") as THREE.BufferAttribute;
  for (let i = 0; i < DUST_COUNT; i++) {
    let x = pos.getX(i) + dust.velocities[i * 3] * delta * 10;
    let y = pos.getY(i) + dust.velocities[i * 3 + 1] * delta * 10;
    let z = pos.getZ(i) + dust.velocities[i * 3 + 2] * delta * 10;
    if (y > DUST_HEIGHT) y = 0;
    // Wrap relative to the camera so particles that drift out of range respawn on the
    // opposite side of the volume instead of thinning out over an infinite walk.
    const relX = x - cameraX;
    const relZ = z - cameraZ;
    if (relX > DUST_RADIUS_XZ) x -= DUST_RADIUS_XZ * 2;
    if (relX < -DUST_RADIUS_XZ) x += DUST_RADIUS_XZ * 2;
    if (relZ > DUST_RADIUS_XZ) z -= DUST_RADIUS_XZ * 2;
    if (relZ < -DUST_RADIUS_XZ) z += DUST_RADIUS_XZ * 2;
    pos.setXYZ(i, x, y, z);
  }
  pos.needsUpdate = true;
}
