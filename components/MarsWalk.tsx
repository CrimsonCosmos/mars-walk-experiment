"use client";
import { useEffect, useRef, useState } from "react";
import type * as ThreeNS from "three";
import {
  buildTerrainTile,
  repositionTerrainTile,
  sampleGroundHeight,
  TILE_LENGTH,
  type TerrainTile,
} from "./marsWalk/terrain";
import { createRockField, scatterRocksForTile } from "./marsWalk/rocks";
import { createMarsSky } from "./marsWalk/sky";
import { createHillRing } from "./marsWalk/hills";
import { createDustField, updateDustField } from "./marsWalk/dust";

const TILE_COUNT = 7;
const EYE_HEIGHT = 1.68;
// Matches the mid-tone of the sky gradient so the fogged-out ground blends into the sky
// instead of into a mismatched color - a big part of what read as fake before.
const FOG_COLOR = 0xa87c54;
const LOOK_SENSITIVITY = 0.0028;
const KEY_LOOK_SPEED = 1.3;
const PITCH_LIMIT = 0.62;
const BOB_FREQUENCY = 1.9; // steps/sec-ish at walking pace, scaled by speed below

type Pace = "walk" | "jog" | "run";
const PACE_SPEED: Record<Pace, number> = { walk: 1.4, jog: 3.0, run: 6.0 };
const PACE_LABEL: Record<Pace, string> = { walk: "Walk", jog: "Jog", run: "Run" };

function formatDistance(meters: number): string {
  if (meters < 1000) return `${meters.toFixed(0)} m`;
  return `${(meters / 1000).toFixed(2)} km`;
}

export default function MarsWalk() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [hasInteracted, setHasInteracted] = useState(false);
  const [distanceLabel, setDistanceLabel] = useState("0 m");
  const [elapsedLabel, setElapsedLabel] = useState("0:00");
  const [pace, setPace] = useState<Pace>("jog");
  const paceRef = useRef<Pace>("jog");
  paceRef.current = pace;

  useEffect(() => {
    if (!containerRef.current) return;
    const container = containerRef.current;
    let cleanupFns: Array<() => void> = [];
    let disposed = false;

    const initScene = async () => {
      const THREE = await import("three");

      const scene = new THREE.Scene();
      scene.background = new THREE.Color(FOG_COLOR);
      scene.fog = new THREE.FogExp2(FOG_COLOR, 0.009);

      // A narrower FOV than a typical game camera - a wide FOV exaggerates ground
      // curvature toward the frame edges, which was part of what made the terrain look
      // like a curved planet surface instead of flat ground.
      const camera = new THREE.PerspectiveCamera(55, container.clientWidth / container.clientHeight, 0.1, 3000);
      camera.rotation.order = "YXZ";
      // Three.js's default camera forward is -Z, which is also the direction of travel
      // below (camera.position.z -= speed * delta) - yaw 0 means "look where you're
      // walking." A nonzero starting yaw here previously had the camera facing backward.
      let yaw = 0;
      let pitch = -0.03;
      camera.position.set(0, EYE_HEIGHT, 0);

      const renderer = new THREE.WebGLRenderer({ antialias: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.setSize(container.clientWidth, container.clientHeight);
      renderer.setClearColor(FOG_COLOR);
      container.appendChild(renderer.domElement);

      // --- Lighting: a fairly high "sun" (most rover MastCam shots are midday, well-lit,
      // not near-black) plus a cooler ambient fill, echoing how shadowed rock reads
      // slightly cool-grey against warm sunlit rock in rover photos ---
      const sun = new THREE.DirectionalLight(0xffe6c2, 2.1);
      sun.position.set(-25, 70, -35);
      scene.add(sun);
      const ambient = new THREE.HemisphereLight(0xd7a878, 0x4a4038, 1.05);
      scene.add(ambient);

      // --- Sky dome + distant hill silhouette ---
      const sky = createMarsSky(THREE);
      scene.add(sky);
      const hills = createHillRing(THREE);
      scene.add(hills);

      // --- Terrain tiles (recycled ahead of the camera as it walks forward) ---
      const tiles: TerrainTile[] = [];
      const terrainGroup = new THREE.Group();
      for (let i = 0; i < TILE_COUNT; i++) {
        const tile = buildTerrainTile(THREE, -i * TILE_LENGTH);
        tiles.push(tile);
        terrainGroup.add(tile.mesh);
      }
      scene.add(terrainGroup);

      // --- Rocks: fractured slabs, boulders, and dense gravel (re-scattered when a tile recycles) ---
      const rockField = createRockField(THREE, TILE_COUNT);
      scene.add(rockField.slabs, rockField.boulders, rockField.pebbles);
      tiles.forEach((tile, i) => scatterRocksForTile(THREE, rockField, i, tile.centerZ));

      // --- Ambient dust ---
      const dust = createDustField(THREE);
      scene.add(dust.points);

      const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

      // --- Look controls: drag (mouse/touch, unified via Pointer Events) + arrow keys ---
      let dragging = false;
      let lastPointerX = 0;
      let lastPointerY = 0;
      const arrowLook = { yawLeft: 0, yawRight: 0, pitchUp: 0, pitchDown: 0 };

      const onPointerDown = (e: PointerEvent) => {
        dragging = true;
        lastPointerX = e.clientX;
        lastPointerY = e.clientY;
        setHasInteracted(true);
      };
      const onPointerMove = (e: PointerEvent) => {
        if (!dragging) return;
        const dx = e.clientX - lastPointerX;
        const dy = e.clientY - lastPointerY;
        lastPointerX = e.clientX;
        lastPointerY = e.clientY;
        yaw -= dx * LOOK_SENSITIVITY;
        pitch = Math.max(-PITCH_LIMIT, Math.min(PITCH_LIMIT, pitch - dy * LOOK_SENSITIVITY));
      };
      const onPointerUp = () => {
        dragging = false;
      };
      renderer.domElement.style.touchAction = "none";
      renderer.domElement.addEventListener("pointerdown", onPointerDown);
      window.addEventListener("pointermove", onPointerMove);
      window.addEventListener("pointerup", onPointerUp);

      const isTypingTarget = (t: EventTarget | null) => {
        const el = t as HTMLElement | null;
        return !!el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable);
      };
      const onKeyDown = (e: KeyboardEvent) => {
        if (isTypingTarget(e.target)) return;
        setHasInteracted(true);
        switch (e.code) {
          case "ArrowLeft": arrowLook.yawLeft = 1; e.preventDefault(); break;
          case "ArrowRight": arrowLook.yawRight = 1; e.preventDefault(); break;
          case "ArrowUp": arrowLook.pitchUp = 1; e.preventDefault(); break;
          case "ArrowDown": arrowLook.pitchDown = 1; e.preventDefault(); break;
        }
      };
      const onKeyUp = (e: KeyboardEvent) => {
        switch (e.code) {
          case "ArrowLeft": arrowLook.yawLeft = 0; break;
          case "ArrowRight": arrowLook.yawRight = 0; break;
          case "ArrowUp": arrowLook.pitchUp = 0; break;
          case "ArrowDown": arrowLook.pitchDown = 0; break;
        }
      };

      let keysAttached = false;
      const attachKeys = () => {
        if (keysAttached) return;
        window.addEventListener("keydown", onKeyDown, { passive: false });
        window.addEventListener("keyup", onKeyUp);
        keysAttached = true;
      };
      const detachKeys = () => {
        if (!keysAttached) return;
        window.removeEventListener("keydown", onKeyDown);
        window.removeEventListener("keyup", onKeyUp);
        keysAttached = false;
        arrowLook.yawLeft = arrowLook.yawRight = arrowLook.pitchUp = arrowLook.pitchDown = 0;
      };

      // --- Walking state ---
      let distanceMeters = 0;
      let elapsedSeconds = 0;
      let lastHudUpdate = 0;

      let animId = 0;
      let running = false;
      const clock = new THREE.Clock();

      const animate = () => {
        if (!running) return;
        animId = requestAnimationFrame(animate);
        const delta = Math.min(clock.getDelta(), 0.1);

        yaw += (arrowLook.yawLeft - arrowLook.yawRight) * KEY_LOOK_SPEED * delta;
        pitch += (arrowLook.pitchUp - arrowLook.pitchDown) * KEY_LOOK_SPEED * delta;
        pitch = Math.max(-PITCH_LIMIT, Math.min(PITCH_LIMIT, pitch));
        camera.rotation.y = yaw;
        camera.rotation.x = pitch;

        // Always walk forward along -z, independent of where the player is looking -
        // like a travelator: you can turn your head, but your feet carry you straight ahead.
        const speed = reducedMotion ? PACE_SPEED[paceRef.current] * 0.35 : PACE_SPEED[paceRef.current];
        camera.position.z -= speed * delta;
        distanceMeters += speed * delta;
        elapsedSeconds += delta;

        const groundY = sampleGroundHeight(camera.position.x, camera.position.z);
        const bobPhase = distanceMeters * BOB_FREQUENCY * 0.6;
        const bob = reducedMotion ? 0 : Math.sin(bobPhase * Math.PI * 2) * 0.045;
        camera.position.y = groundY + EYE_HEIGHT + bob;

        // Recycle any tile that's fallen far enough behind the camera back out ahead of it.
        for (let i = 0; i < tiles.length; i++) {
          const tile = tiles[i];
          if (tile.centerZ - camera.position.z > TILE_LENGTH * 1.5) {
            const minCenterZ = Math.min(...tiles.map((t) => t.centerZ));
            const newCenterZ = minCenterZ - TILE_LENGTH;
            repositionTerrainTile(THREE, tile, newCenterZ);
            scatterRocksForTile(THREE, rockField, i, newCenterZ);
          }
        }

        if (!reducedMotion) updateDustField(dust, camera.position.x, camera.position.z, delta);
        sky.position.set(camera.position.x, 0, camera.position.z);
        hills.position.set(camera.position.x, camera.position.y - EYE_HEIGHT, camera.position.z);

        const now = Date.now();
        if (now - lastHudUpdate > 200) {
          lastHudUpdate = now;
          setDistanceLabel(formatDistance(distanceMeters));
          const mins = Math.floor(elapsedSeconds / 60);
          const secs = Math.floor(elapsedSeconds % 60);
          setElapsedLabel(`${mins}:${secs.toString().padStart(2, "0")}`);
        }

        renderer.render(scene, camera);
      };

      const startLoop = () => {
        if (running) return;
        running = true;
        clock.getDelta();
        animId = requestAnimationFrame(animate);
      };
      const stopLoop = () => {
        running = false;
        if (animId) cancelAnimationFrame(animId);
      };

      const io = new IntersectionObserver(
        (entries) => {
          const visible = entries[0]?.isIntersecting;
          if (visible) {
            attachKeys();
            startLoop();
          } else {
            detachKeys();
            stopLoop();
          }
        },
        { threshold: 0.05 }
      );
      io.observe(container);

      const ro = new ResizeObserver(() => {
        const w = container.clientWidth;
        const h = container.clientHeight;
        if (w === 0 || h === 0) return;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      });
      ro.observe(container);

      cleanupFns.push(() => {
        io.disconnect();
        ro.disconnect();
        detachKeys();
        stopLoop();
        renderer.domElement.removeEventListener("pointerdown", onPointerDown);
        window.removeEventListener("pointermove", onPointerMove);
        window.removeEventListener("pointerup", onPointerUp);
        renderer.dispose();
        if (renderer.domElement.parentElement === container) {
          container.removeChild(renderer.domElement);
        }
        tiles.forEach((tile) => {
          tile.mesh.geometry.dispose();
          (tile.mesh.material as ThreeNS.Material).dispose();
        });
        rockField.slabs.geometry.dispose();
        (rockField.slabs.material as ThreeNS.Material).dispose();
        rockField.boulders.geometry.dispose();
        (rockField.boulders.material as ThreeNS.Material).dispose();
        rockField.pebbles.geometry.dispose();
        (rockField.pebbles.material as ThreeNS.Material).dispose();
        dust.points.geometry.dispose();
        (dust.points.material as ThreeNS.Material).dispose();
        (sky.material as ThreeNS.MeshBasicMaterial).map?.dispose();
        sky.geometry.dispose();
        (sky.material as ThreeNS.Material).dispose();
        hills.geometry.dispose();
        (hills.material as ThreeNS.Material).dispose();
      });

      if (disposed) cleanupFns.forEach((fn) => fn());
    };

    initScene().catch((e) => console.error("MarsWalk init failed:", e));

    return () => {
      disposed = true;
      cleanupFns.forEach((fn) => fn());
    };
  }, []);

  return (
    <div
      style={{
        position: "relative",
        width: "100%",
        height: "clamp(360px, 62vh, 640px)",
        overflow: "hidden",
        borderRadius: "12px",
        background: `#${FOG_COLOR.toString(16).padStart(6, "0")}`,
        userSelect: "none",
        WebkitUserSelect: "none",
        WebkitTouchCallout: "none",
        cursor: "grab",
      }}
    >
      <div ref={containerRef} style={{ width: "100%", height: "100%" }} />

      <div
        style={{
          position: "absolute",
          top: 14,
          left: 16,
          color: "rgba(255,235,215,0.92)",
          fontFamily: "monospace",
          fontSize: "0.72rem",
          letterSpacing: "0.06em",
          textTransform: "uppercase",
          textShadow: "0 0 8px rgba(0,0,0,0.6)",
          pointerEvents: "none",
        }}
      >
        <div style={{ fontSize: "0.95rem", fontWeight: 700 }}>{distanceLabel}</div>
        <div style={{ opacity: 0.8, marginTop: 2 }}>elapsed {elapsedLabel}</div>
      </div>

      <div
        style={{
          position: "absolute",
          top: 14,
          right: 16,
          display: "flex",
          gap: 6,
          pointerEvents: "auto",
        }}
      >
        {(["walk", "jog", "run"] as Pace[]).map((p) => (
          <button
            key={p}
            onClick={() => setPace(p)}
            style={{
              fontFamily: "monospace",
              fontSize: "0.68rem",
              letterSpacing: "0.06em",
              textTransform: "uppercase",
              padding: "5px 10px",
              borderRadius: 6,
              border: pace === p ? "1px solid rgba(255,210,160,0.9)" : "1px solid rgba(255,210,160,0.25)",
              background: pace === p ? "rgba(255,210,160,0.22)" : "rgba(0,0,0,0.25)",
              color: "rgba(255,235,215,0.92)",
              cursor: "pointer",
            }}
          >
            {PACE_LABEL[p]}
          </button>
        ))}
      </div>

      <div
        style={{
          position: "absolute",
          bottom: 14,
          left: 16,
          color: "rgba(255,235,215,0.85)",
          fontFamily: "monospace",
          fontSize: "0.66rem",
          letterSpacing: "0.05em",
          textShadow: "0 0 8px rgba(0,0,0,0.6)",
          opacity: hasInteracted ? 0.4 : 0.9,
          transition: "opacity 0.6s ease",
          pointerEvents: "none",
        }}
      >
        drag to look around · arrow keys also work
        <div style={{ opacity: 0.75, marginTop: 2 }}>you keep walking forward, no matter which way you look</div>
      </div>
    </div>
  );
}
