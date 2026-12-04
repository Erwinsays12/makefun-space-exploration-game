// Astral Tide — the sector itself: starfield layers, nebula clouds, planets, the
// derelict, the anomaly, and the drifting asteroids. Built once from the fixed seed,
// so the map you learn is the map you keep.

import { ASTEROIDS, SECTOR_SEED, SITES, STAR, WORLD_H, WORLD_W } from './config.js';
import { clamp, mulberry32, range } from './random.js';

// Build the whole sector: returns stars, nebulae, sites (with runtime state attached),
// asteroids and the star. Nothing here touches the DOM or the game loop.
export function buildSector() {
  const rng = mulberry32(SECTOR_SEED);

  // Two parallax star layers: far stars are dim and slow, near stars bright and fast.
  const stars = [];
  for (let layer = 0; layer < 2; layer++) {
    const count = layer === 0 ? 340 : 190;
    for (let i = 0; i < count; i++) {
      stars.push({
        x: rng() * WORLD_W,
        y: rng() * WORLD_H,
        layer,
        r: layer === 0 ? range(rng, 0.5, 1.1) : range(rng, 1.0, 1.9),
        twinkle: range(rng, 0, Math.PI * 2),
        warm: rng() < 0.22,
      });
    }
  }

  // Soft nebula clouds, each a coloured glow the renderer paints once to an offscreen
  // canvas so the per-frame cost stays flat.
  const nebulae = [];
  const nebulaColors = ['#173a6e', '#4a2358', '#0d4a4a', '#5a2a1a', '#243a5e'];
  for (let i = 0; i < 9; i++) {
    nebulae.push({
      x: rng() * WORLD_W,
      y: rng() * WORLD_H,
      r: range(rng, 260, 560),
      color: nebulaColors[i % nebulaColors.length],
    });
  }

  // Sites: the config's definitions plus the runtime state a survey changes.
  const sites = SITES.map((s) => ({
    ...s,
    surveyed: false,
    scanned: false,
    // Deterministic surface detail: crater/band seeds, drawn the same every frame.
    detailSeed: Math.floor(rng() * 1e9),
  }));

  // Asteroids: slow drifters placed away from the station and the star so the
  // opening minute is a flight, not a collision.
  const asteroids = [];
  let guard = 0;
  while (asteroids.length < ASTEROIDS.count && guard < 400) {
    guard++;
    const x = range(rng, 80, WORLD_W - 80);
    const y = range(rng, 80, WORLD_H - 80);
    const nearStation = Math.hypot(x - 620, y - 520) < 260;
    const nearStar = Math.hypot(x - STAR.x, y - STAR.y) < STAR.radius + 220;
    const nearSite = sites.some((s) => Math.hypot(x - s.x, y - s.y) < s.radius + 90);
    if (nearStation || nearStar || nearSite) continue;
    const angle = rng() * Math.PI * 2;
    const speed = range(rng, ASTEROIDS.minSpeed, ASTEROIDS.maxSpeed);
    asteroids.push({
      x, y,
      r: range(rng, ASTEROIDS.minRadius, ASTEROIDS.maxRadius),
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      rot: rng() * Math.PI * 2,
      rotSpeed: range(rng, -0.25, 0.25),
      jagged: Math.floor(rng() * 1e9),
    });
  }

  return { stars, nebulae, sites, asteroids, star: STAR };
}

// Move the asteroids one step, bouncing off the sector's edges.
export function driftAsteroids(sector, dt) {
  for (const a of sector.asteroids) {
    a.x += a.vx * dt;
    a.y += a.vy * dt;
    a.rot += a.rotSpeed * dt;
    if (a.x < a.r) { a.x = a.r; a.vx = Math.abs(a.vx); }
    if (a.x > WORLD_W - a.r) { a.x = WORLD_W - a.r; a.vx = -Math.abs(a.vx); }
    if (a.y < a.r) { a.y = a.r; a.vy = Math.abs(a.vy); }
    if (a.y > WORLD_H - a.r) { a.y = WORLD_H - a.r; a.vy = -Math.abs(a.vy); }
  }
}

// The site nearest a point, within its interaction ring (radius + margin), or null.
export function siteInRange(sites, x, y, margin = 90) {
  let best = null;
  let bestD = Infinity;
  for (const s of sites) {
    const d = Math.hypot(x - s.x, y - s.y) - s.radius;
    if (d < margin && d < bestD) { best = s; bestD = d; }
  }
  return best;
}

// Keep a camera centred on a point inside the world, in view-sized steps.
export function cameraFor(focusX, focusY, viewW, viewH) {
  return {
    x: clamp(focusX - viewW / 2, 0, Math.max(0, WORLD_W - viewW)),
    y: clamp(focusY - viewH / 2, 0, Math.max(0, WORLD_H - viewH)),
  };
}
