// Astral Tide — screenshot staging. ?shot=start|play|survey|end puts the game into a
// fixed, deterministic scene so the screenshots show the game at its best: the title
// over the sector, a mid-flight scan, a survey in progress, and the mission complete.
// Nothing here runs during normal play; it only stages state, then the renderer draws it.

import { logLine } from './log.js';
import { cameraFor } from './world.js';

function setShip(game, x, y, vx, vy, angle, fuel, hull) {
  game.ship.x = x;
  game.ship.y = y;
  game.ship.vx = vx;
  game.ship.vy = vy;
  game.ship.angle = angle;
  game.ship.fuel = fuel;
  game.ship.hull = hull;
  game.ship.trail = [];
  for (let i = 0; i < 14; i++) {
    game.ship.trail.push({ x: x - Math.sin(angle) * (16 + i * 7), y: y + Math.cos(angle) * (16 + i * 7), life: 0.45 - i * 0.02 });
  }
  game.ship.thrusting = true;
}

function siteById(game, id) {
  return game.sector.sites.find((s) => s.id === id);
}

function surveySite(game, id, atTime) {
  const s = siteById(game, id);
  s.surveyed = true;
  s.scanned = true;
}

// Stage one named shot. Returns true when a shot was staged.
export function stageShot(game, name) {
  const g = game;
  if (name === 'start') {
    g.phase = 'title';
    g.time = 12;
    // Ship parked bottom-right, station upper-left: the title text owns the centre.
    setShip(g, 1150, 950, 0, 0, -Math.PI / 2, 100, 100);
    g.ship.thrusting = false;
    g.ship.trail = [];
    g.cam = cameraFor(900, 700, 1280, 720);
    return true;
  }
  if (name === 'play') {
    g.phase = 'playing';
    g.time = 284; // T+04:44 into the voyage
    setShip(g, 2250, 1750, 90, -40, -0.5, 68, 92);
    g.ship.thrusting = true;
    g.data = 34;
    surveySite(g, 'glacies', 284);
    surveySite(g, 'zephyrus', 284);
    g.surveyed = 2;
    siteById(g, 'thalassa').scanned = true;
    g.scanPulse = { x: 2250, y: 1750, r: 420, maxR: 900, active: true };
    g.waypoint = { x: 2450, y: 1950 };
    g.scanCooldown = 0;
    logLine(g.log, 201, 'Glacies surveyed: deep ice cores, pure water.');
    logLine(g.log, 262, 'Zephyrus surveyed: storm bands mapped.');
    logLine(g.log, 278, 'Scan: Thalassa — Ocean world. Biosigns in the shallows.');
    logLine(g.log, 284, 'Course set for Thalassa. Fuel 68 — enough, if we do not dawdle.');
    g.cam = cameraFor(g.ship.x, g.ship.y, 1280, 720);
    return true;
  }
  if (name === 'survey') {
    g.phase = 'playing';
    g.time = 512; // T+08:32
    setShip(g, 2950, 760, 12, -8, Math.PI / 2, 41, 84);
    g.ship.thrusting = false;
    g.ship.trail = [];
    g.data = 56;
    surveySite(g, 'glacies', 512);
    surveySite(g, 'thalassa', 512);
    surveySite(g, 'zephyrus', 512);
    g.surveyed = 3;
    const pyrrhos = siteById(g, 'pyrrhos');
    pyrrhos.scanned = true;
    pyrrhos.nearShip = true;
    g.survey = { site: pyrrhos, progress: 0.65 };
    g.scanPulse = { x: 2950, y: 760, r: 120, maxR: 900, active: true };
    logLine(g.log, 402, 'Thalassa surveyed: microbial reefs. First biosigns!');
    logLine(g.log, 468, 'Zephyrus scoop: tanks 41 — radiation cost us 6 hull.');
    logLine(g.log, 505, 'Scan: Pyrrhos — Volcanic world. Eruptions may batter the hull.');
    logLine(g.log, 512, 'Surveying Pyrrhos… hold position.');
    g.cam = cameraFor(g.ship.x, g.ship.y, 1280, 720);
    return true;
  }
  if (name === 'end') {
    g.phase = 'won';
    g.time = 1187; // T+19:47
    // Kestrel home at last, parked clear of the end screen's centre text.
    setShip(g, 1150, 950, 0, 0, -Math.PI / 2, 52, 88);
    g.ship.thrusting = false;
    g.ship.trail = [];
    g.data = 131;
    for (const s of g.sector.sites) {
      if (s.kind !== 'station') { s.surveyed = true; s.scanned = true; }
    }
    g.surveyed = 6;
    logLine(g.log, 1044, 'The Choir surveyed: a signal with grammar.');
    logLine(g.log, 1102, 'Hollow Ark surveyed: salvage secured, old charts found.');
    logLine(g.log, 1158, 'All sites surveyed! Return to Port Meridian.');
    logLine(g.log, 1187, 'Mission complete. Charts delivered to Port Meridian.');
    g.cam = cameraFor(900, 700, 1280, 720);
    return true;
  }
  return false;
}
