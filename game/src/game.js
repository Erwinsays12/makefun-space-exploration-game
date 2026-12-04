// Astral Tide — the game itself: states, scanning, surveying, docking, fuel scooping,
// hazards, and the win/lose conditions. The renderer only draws what this file decides.

import { SHIP, SURVEY, SURVEY_TARGET } from './config.js';
import { bounceShip, isStranded, newShip, steerShip } from './ship.js';
import { cameraFor, driftAsteroids, siteInRange } from './world.js';
import { logLine, recentLog } from './log.js';
import { createLog } from './log.js';
import { sfx, toggleMute, isMuted } from './audio.js';
import { clamp, dist } from './random.js';

export function createGame(sector) {
  const game = {
    sector,
    phase: 'title', // title | playing | paused | won | lost
    ship: newShip(),
    time: 0,
    data: 0,
    surveyed: 0,
    log: createLog(),
    toasts: [],
    cam: { x: 0, y: 0 },
    scanPulse: null,
    scanCooldown: 0,
    survey: null, // { site, progress }
    waypoint: null, // { x, y } in world coordinates
    docked: false,
    charts: false, // Hollow Ark reward: scan cooldown halved
    loseReason: '',
    hint: '',
    eventRng: Math.random,
  };
  game.cam = cameraFor(game.ship.x, game.ship.y, 1280, 720);
  return game;
}

function toast(game, text, color = '#eef3fb', seconds = 3.2) {
  game.toasts.push({ text, color, until: game.time + seconds });
  if (game.toasts.length > 3) game.toasts.shift();
}

function surveyedCount(sector) {
  return sector.sites.filter((s) => s.surveyed && s.kind !== 'station').length;
}

function objectiveFor(game) {
  const left = SURVEY_TARGET - game.surveyed;
  if (game.surveyed >= SURVEY_TARGET) return 'ALL SITES SURVEYED — return to Port Meridian to complete the mission.';
  return `Survey the sector: ${left} site${left === 1 ? '' : 's'} left. Scan (E) to learn what a world hides.`;
}

function nearestUnsurveyed(game) {
  let best = null;
  let bestD = Infinity;
  for (const s of game.sector.sites) {
    if (s.kind === 'station' || s.surveyed) continue;
    const d = dist(game.ship.x, game.ship.y, s.x, s.y);
    if (d < bestD) { best = s; bestD = d; }
  }
  return best;
}

// ---- actions ----

function doScan(game) {
  if (game.scanCooldown > 0 || game.phase !== 'playing') return;
  game.scanCooldown = game.charts ? SURVEY.scanCooldownSeconds / 2 : SURVEY.scanCooldownSeconds;
  const ship = game.ship;
  game.scanPulse = { x: ship.x, y: ship.y, r: 20, maxR: SURVEY.scanRange, active: true };
  sfx.scan();
  // The scan answers: the nearest site inside the pulse reports its hint.
  let found = null;
  let bestD = Infinity;
  for (const s of game.sector.sites) {
    if (s.surveyed) continue;
    const d = dist(ship.x, ship.y, s.x, s.y);
    if (d < SURVEY.scanRange && d < bestD) { found = s; bestD = d; }
  }
  if (found) {
    found.scanned = true;
    logLine(game.log, game.time, `Scan: ${found.name} — ${found.hint}`);
    toast(game, `SCAN: ${found.name} — ${found.hint}`, '#7dffa8', 4);
  } else {
    logLine(game.log, game.time, 'Scan: nothing new in range. Fly further out.');
    toast(game, 'SCAN: nothing new in range', '#c8d6e8', 3);
  }
}

function startSurvey(game, site) {
  game.survey = { site, progress: 0 };
  logLine(game.log, game.time, `Surveying ${site.name}… hold position.`);
}

function finishSurvey(game, site) {
  site.surveyed = true;
  game.data += site.data;
  game.surveyed = surveyedCount(game.sector);
  logLine(game.log, game.time, site.found);
  toast(game, `DISCOVERED: ${site.name} (+${site.data} data)`, '#7dffa8', 4);
  sfx.discovered();
  if (site.reward === 'charts') {
    game.charts = true;
    logLine(game.log, game.time, 'Charts installed: scan recharges twice as fast.');
  }
  if (site.hazard && game.eventRng() < site.hazard.chance) {
    if (site.hazard.hull) {
      game.ship.hull = Math.max(0, game.ship.hull - site.hazard.hull);
      logLine(game.log, game.time, site.hazard.text);
      toast(game, site.hazard.text, '#ff6a4d', 4);
      sfx.alarm();
    }
    if (site.hazard.fuel) {
      game.ship.fuel = Math.max(0, game.ship.fuel - site.hazard.fuel);
      logLine(game.log, game.time, site.hazard.text);
      toast(game, site.hazard.text, '#ff6a4d', 4);
    }
  }
  if (game.surveyed >= SURVEY_TARGET) {
    logLine(game.log, game.time, 'All sites surveyed! Return to Port Meridian.');
    toast(game, 'ALL SITES SURVEYED — return home!', '#ffd76a', 5);
  }
}

function doInteract(game) {
  if (game.phase !== 'playing') return;
  const site = siteInRange(game.sector.sites, game.ship.x, game.ship.y);
  if (!site) {
    toast(game, 'Nothing in range — fly closer to a world or the station.', '#c8d6e8', 2.5);
    return;
  }
  if (site.kind === 'station') {
    // Docking is a toggle: press F again to undock.
    game.docked = !game.docked;
    if (game.docked) {
      logLine(game.log, game.time, 'Docked at Port Meridian — refuelling and repairs.');
      sfx.docked();
    } else {
      logLine(game.log, game.time, 'Undocked. Fly safe, Kestrel.');
    }
    return;
  }
  if (site.surveyed) {
    toast(game, `${site.name} already surveyed.`, '#c8d6e8', 2.5);
    return;
  }
  if (game.survey) return; // already surveying
  startSurvey(game, site);
}

// ---- per-frame update ----

export function updateGame(game, input, dt) {
  // Edge-triggered keys work in every phase.
  if (input.pressedMute) {
    const muted = toggleMute();
    toast(game, muted ? 'Sound muted.' : 'Sound on.', '#c8d6e8', 1.5);
  }
  if (game.phase === 'title') {
    if (input.pressedStart || input.waypoint) {
      game.phase = 'playing';
      input.waypoint = null;
      logLine(game.log, 0, 'SS Kestrel launched from Port Meridian.');
      logLine(game.log, 0, 'Mission: survey 6 sites, then come home.');
      sfx.docked();
    }
    // The title screen drifts slowly over the sector for a living backdrop.
    game.time += dt;
    game.cam = cameraFor(620 + Math.sin(game.time * 0.05) * 260, 520 + Math.cos(game.time * 0.04) * 160, 1280, 720);
    return;
  }
  if (game.phase === 'paused') {
    if (input.pressedPause || input.pressedStart) game.phase = 'playing';
    if (input.pressedRestart) restartGame(game);
    return;
  }
  if (game.phase === 'won' || game.phase === 'lost') {
    if (input.pressedRestart) restartGame(game);
    return;
  }

  // --- playing ---
  game.time += dt;
  if (game.scanCooldown > 0) game.scanCooldown = Math.max(0, game.scanCooldown - dt);

  if (input.pressedRestart) {
    restartGame(game);
    return;
  }
  if (input.pressedPause) {
    game.phase = 'paused';
    return;
  }
  if (input.pressedScan) doScan(game);
  if (input.pressedInteract) doInteract(game);

  // Click sets a waypoint; steering toward it is autopilot, any manual key cancels it.
  if (input.waypoint) {
    const rect = { x: input.waypoint.screenX, y: input.waypoint.screenY };
    game.waypoint = { x: game.cam.x + rect.x, y: game.cam.y + rect.y };
    input.waypoint = null;
  }
  const manual = input.up || input.down || input.left || input.right;
  if (manual) game.waypoint = null;

  let steer = { up: input.up, down: input.down, left: input.left, right: input.right, boost: input.boost };
  if (game.waypoint && !manual) {
    const d = dist(game.ship.x, game.ship.y, game.waypoint.x, game.waypoint.y);
    if (d < 26) {
      game.waypoint = null;
    } else {
      const dx = (game.waypoint.x - game.ship.x) / d;
      const dy = (game.waypoint.y - game.ship.y) / d;
      steer = {
        up: dy < -0.35, down: dy > 0.35, left: dx < -0.35, right: dx > 0.35,
        boost: d > 700,
      };
    }
  }

  // Docked ships do not drift: the station holds them.
  if (game.docked) {
    game.ship.vx = 0;
    game.ship.vy = 0;
    const ship = game.ship;
    const before = ship.fuel;
    ship.fuel = Math.min(SHIP.maxFuel, ship.fuel + SURVEY.dockRefuelPerSec * dt);
    ship.hull = Math.min(SHIP.maxHull, ship.hull + SURVEY.dockRepairPerSec * dt);
    if (game.data > 0) game.data = Math.max(0, game.data - SURVEY.dockDataCostPerSec * dt);
    if (ship.fuel >= SHIP.maxFuel && ship.hull >= SHIP.maxHull && before < SHIP.maxFuel) {
      logLine(game.log, game.time, 'Tanks full, hull patched. Ready when you are.');
    }
    // Leaving the station's ring undocks.
    const station = game.sector.sites[0];
    if (dist(ship.x, ship.y, station.x, station.y) > station.radius + 120) game.docked = false;
    // Completing the mission: all sites surveyed and home again.
    if (game.surveyed >= SURVEY_TARGET) {
      winGame(game);
      return;
    }
  } else {
    steerShip(game.ship, steer, dt);
  }

  driftAsteroids(game.sector, dt);

  // Scan pulse expands and fades.
  if (game.scanPulse && game.scanPulse.active) {
    game.scanPulse.r += 520 * dt;
    if (game.scanPulse.r >= game.scanPulse.maxR) game.scanPulse.active = false;
  }

  // Survey channel: hold still-ish inside the ring to fill it.
  if (game.survey) {
    const site = game.survey.site;
    const inRange = dist(game.ship.x, game.ship.y, site.x, site.y) < site.radius + 90;
    const speed = Math.hypot(game.ship.vx, game.ship.vy);
    if (!inRange || speed > 150) {
      game.survey = null;
      toast(game, 'Survey interrupted — hold position inside the ring.', '#ff6a4d', 2.5);
    } else {
      game.survey.progress += dt / SURVEY.channelSeconds;
      if (Math.random() < dt * 2) sfx.surveyTick();
      if (game.survey.progress >= 1) {
        game.survey = null;
        finishSurvey(game, site);
      }
    }
  }

  // Gas-giant scoop: free fuel at the cost of hull, while inside the cloud ring.
  const gas = game.sector.sites.find((s) => s.kind === 'gas');
  if (gas && !gas.surveyed) {
    // Scooping works whether surveyed or not; the ring is the cloud layer.
  }
  if (gas) {
    const d = dist(game.ship.x, game.ship.y, gas.x, gas.y);
    if (d < gas.radius + 120 && d > gas.radius - 10) {
      game.ship.fuel = Math.min(SHIP.maxFuel, game.ship.fuel + SURVEY.scoopFuelPerSec * dt);
      game.ship.hull = Math.max(0, game.ship.hull - SURVEY.scoopHullPerSec * dt);
      game.hint = 'SCOOPING FUEL — radiation is eating the hull. Pull away when full.';
    } else {
      game.hint = '';
    }
  }

  // The star cooks anything that flies too close.
  const star = game.sector.star;
  if (dist(game.ship.x, game.ship.y, star.x, star.y) < SURVEY.starHeatRange) {
    game.ship.hull = Math.max(0, game.ship.hull - SURVEY.starHeatPerSec * dt);
    game.hint = 'WARNING — Solara heat is cooking the hull. Pull away!';
    if (Math.random() < dt * 1.5) sfx.alarm();
  } else if (!game.hint.startsWith('SCOOPING')) {
    game.hint = '';
  }

  // Asteroid collisions: damage, bounce, and a shake of the log.
  for (const a of game.sector.asteroids) {
    const d = dist(game.ship.x, game.ship.y, a.x, a.y);
    if (d < a.r + SHIP.radius - 2) {
      bounceShip(game.ship, a.x, a.y, SURVEY.asteroidDamage);
      logLine(game.log, game.time, `Asteroid strike! Hull -${SURVEY.asteroidDamage}.`);
      toast(game, `ASTEROID STRIKE — hull -${SURVEY.asteroidDamage}`, '#ff6a4d', 3);
      sfx.hit();
      // Nudge the rock away so one hit does not chain into five.
      a.x += (a.x - game.ship.x) * 0.4;
      a.y += (a.y - game.ship.y) * 0.4;
      break;
    }
  }

  // Context hint: what F would do right now.
  const near = siteInRange(game.sector.sites, game.ship.x, game.ship.y);
  if (near && !game.hint) {
    if (near.kind === 'station') game.hint = game.docked ? 'Docked — press F to undock.' : 'Press F to dock at Port Meridian.';
    else if (near.surveyed) game.hint = `${near.name} already surveyed.`;
    else game.hint = `Press F to survey ${near.name} — hold still inside the ring.`;
  } else if (!near && !game.hint) {
    const next = nearestUnsurveyed(game);
    if (next) game.hint = '';
  }
  for (const s of game.sector.sites) {
    s.nearShip = near === s;
  }

  // Win: surveyed everything and came home (handled at dock), or fly home now.
  if (game.surveyed >= SURVEY_TARGET && near && near.kind === 'station') {
    winGame(game);
    return;
  }

  // Lose: hull gone, or tanks dry and drifting nowhere.
  if (game.ship.hull <= 0) {
    game.phase = 'lost';
    game.loseReason = 'Hull breached. The Kestrel is silent among the stars.';
    logLine(game.log, game.time, 'Hull breached. Mission lost.');
    sfx.lose();
    return;
  }
  if (isStranded(game.ship) && !game.docked) {
    game.phase = 'lost';
    game.loseReason = 'Out of fuel, adrift. The rescue beacon answers too late.';
    logLine(game.log, game.time, 'Fuel exhausted. The Kestrel drifts dark.');
    sfx.lose();
    return;
  }

  // Camera follows the ship.
  game.cam = cameraFor(game.ship.x, game.ship.y, 1280, 720);

  // Expire toasts.
  game.toasts = game.toasts.filter((t) => t.until > game.time);
}

function winGame(game) {
  game.phase = 'won';
  logLine(game.log, game.time, 'Mission complete. Charts delivered to Port Meridian.');
  sfx.win();
}

export function restartGame(game) {
  const fresh = createGame(game.sector);
  // Keep the same sector (the map is fixed); reset everything the run changed.
  for (const s of game.sector.sites) {
    s.surveyed = false;
    s.scanned = false;
    s.nearShip = false;
  }
  Object.assign(game, fresh);
  game.phase = 'playing';
  logLine(game.log, 0, 'SS Kestrel launched from Port Meridian.');
  logLine(game.log, 0, 'Mission: survey 6 sites, then come home.');
}

// The flat view the renderer reads each frame — one object, no digging.
export function viewState(game) {
  return {
    phase: game.phase,
    ship: game.ship,
    cam: game.cam,
    time: game.time,
    data: Math.floor(game.data),
    surveyed: game.surveyed,
    scanCooldown: game.scanCooldown,
    scanPulse: game.scanPulse,
    survey: game.survey,
    waypoint: game.waypoint,
    logEntries: recentLog(game.log, 6),
    toasts: game.toasts,
    objective: objectiveFor(game),
    hint: game.hint,
    loseReason: game.loseReason,
    muted: isMuted(),
  };
}

export { clamp };
