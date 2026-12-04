// Astral Tide — bootstrap. Builds the sector, wires input to the game loop, and
// renders every frame. With ?shot=<name> in the URL the game stages a fixed scene
// and freezes it, so screenshots are deterministic renders of the real game.

import { buildSector } from './world.js';
import { createGame, updateGame, viewState } from './game.js';
import { createInput } from './input.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');

const sector = buildSector();
const game = createGame(sector);
const input = createInput(canvas);
const { render } = createRenderer(canvas, sector);

// Screenshot mode: stage the scene and hold it still — no clock, no drift.
let frozen = false;
if (shotName) {
  frozen = stageShot(game, shotName);
  if (frozen) game.time = game.time; // the staged clock is the shot's clock
}

// Announce the state for screen readers (and for automated checks).
function announce() {
  const v = viewState(game);
  status.textContent = `Astral Tide: ${v.phase}. Data ${v.data}, surveyed ${v.surveyed} of 6, ` +
    `fuel ${Math.ceil(v.ship.fuel)}, hull ${Math.ceil(v.ship.hull)}. ${v.objective}`;
}

let last = performance.now();
let announcedAt = 0;

function frame(now) {
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;
  if (!frozen) {
    updateGame(game, input, dt);
    input.consumeEdges();
  }
  render(viewState(game));
  if (now - announcedAt > 2000) {
    announcedAt = now;
    announce();
  }
  requestAnimationFrame(frame);
}

// Expose a little read-only state for playtests and screenshots to inspect.
window.__astral = {
  game,
  state: () => viewState(game),
  shot: shotName,
  frozen,
};

requestAnimationFrame(frame);
