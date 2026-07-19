# Mars Walk (archived experiment)

> **Heads up: this isn't very good, and it's archived here instead of live on the site
> because of that.** It's a procedurally generated, infinite-walk Mars surface built with
> Three.js inside a Next.js page. The goal was "hyper-realistic," and it never got there.
> Concretely:
>
> - The look never escaped "video game terrain" territory. Real photorealism at this level
>   needs actual textures, normal/bump maps, or photogrammetry data - a low-poly mesh with
>   only per-vertex color (no real material detail) has a hard ceiling, and repeated tuning
>   passes kept hitting it.
> - Several outright bugs shipped before being caught by re-checking against real rover
>   photos: a "planet curvature" horizon that was actually the ground plane's edge showing
>   through fog, rocks rendering solid black from a material/vertexColors mismatch, and the
>   camera initially facing backward relative to the walking direction.
> - Getting the ground to read as genuinely rock-covered ("rocks on rocks on rocks," not
>   sand with rocks scattered on it) needed a large density/coverage push that made the
>   scene noticeably more artificial-looking in other ways, and was reverted.
>
> Kept here as source, not as something to be proud of.

## What it is

A first-person "walk forward forever" scene: the camera moves at a fixed pace (walk/jog/run,
tuned to real human speeds) along a straight line, while terrain tiles, scattered rock
instances, a hill-silhouette ring, dust, and a sky dome are procedurally generated and
recycled ahead of the camera so the walk never runs out of ground.

## Structure

- `components/MarsWalk.tsx` - the scene: camera/look controls, lighting, animation loop, HUD
- `components/marsWalk/noise.ts` - seeded value-noise / fbm for terrain height and color
- `components/marsWalk/terrain.ts` - recyclable displaced-plane terrain tiles
- `components/marsWalk/rocks.ts` - instanced rock scatter (slabs/boulders/pebbles)
- `components/marsWalk/hills.ts` - distant horizon ridge silhouette
- `components/marsWalk/sky.ts` - canvas-gradient sky dome
- `components/marsWalk/dust.ts` - ambient drifting dust particles
- `components/snowCrashCity/rng.ts` - shared seeded PRNG (`mulberry32`), pulled in as-is from
  the source project rather than reimplemented
- `app/mars-walk/page.tsx`, `app/mars-walk/layout.tsx` - the Next.js route it lived at

## Running it

This was extracted from a larger Next.js 15 / React 19 app (App Router, `"use client"`
pages, inline styles, no Tailwind) and isn't set up to run standalone. To reuse it, drop
`components/MarsWalk.tsx` and `components/marsWalk/` into a Next.js project with `three`
installed, fix the `../snowCrashCity/rng` import path, and render `<MarsWalk />` from a
client page.

Dependency: `three` (built and last tested against `^0.182.0`).
