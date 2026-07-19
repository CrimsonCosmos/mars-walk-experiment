// Martian sky dome: a canvas-gradient texture (deep rust overhead fading to a dusty
// butterscotch haze at the horizon, per real Mars Curiosity/Perseverance sky photos)
// painted onto the inside of a large inverted sphere, plus a soft sun glow.

import type * as THREE from "three";

export function createMarsSky(T: typeof THREE): THREE.Mesh {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d")!;

  // Real Martian daytime sky (Curiosity/Perseverance MastCam, color-calibrated) is a
  // fairly flat, hazy butterscotch-tan - suspended dust scatters light evenly, so there's
  // none of Earth's blue-to-horizon gradient drama. Kept deliberately low-contrast.
  const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
  gradient.addColorStop(0, "#a8613c");
  gradient.addColorStop(0.45, "#c17a4c");
  gradient.addColorStop(0.75, "#d69a6b");
  gradient.addColorStop(1, "#e2b48c");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // The sun itself is small, pale, and dim (Mars gets ~43% of Earth's sunlight) - a soft
  // disc, not a bright glowing blob.
  const sunX = canvas.width * 0.68;
  const sunY = canvas.height * 0.42;
  const sunGlow = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, 46);
  sunGlow.addColorStop(0, "rgba(255, 246, 232, 0.75)");
  sunGlow.addColorStop(0.4, "rgba(255, 236, 210, 0.28)");
  sunGlow.addColorStop(1, "rgba(255, 236, 210, 0)");
  ctx.fillStyle = sunGlow;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = (T as any).SRGBColorSpace ?? undefined;

  const geo = new T.SphereGeometry(2600, 32, 32);
  const material = new T.MeshBasicMaterial({ map: texture, side: T.BackSide, fog: false, depthWrite: false });
  const mesh = new T.Mesh(geo, material);
  mesh.renderOrder = -1;
  return mesh;
}
