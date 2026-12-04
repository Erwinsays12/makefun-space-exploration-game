// Astral Tide — the ship: position, velocity, fuel, hull, and the thrust that burns
// fuel to buy speed. Inertia is the whole feel: you steer a drift, not a car.

import { SHIP } from './config.js';
import { clamp } from './random.js';

// A fresh ship, parked beside Port Meridian with full tanks.
export function newShip() {
  return {
    x: 620, y: 640,
    vx: 0, vy: 0,
    angle: -Math.PI / 2, // nose up, away from the station
    fuel: SHIP.startFuel,
    hull: SHIP.startHull,
    thrusting: false,
    boosting: false,
    // Thruster exhaust, for the renderer: recent particle positions.
    trail: [],
  };
}

// Steer one step. input is {up, down, left, right, boost} booleans; dt in seconds.
// Returns the fuel burned this step so the caller can log a sputter at empty.
export function steerShip(ship, input, dt) {
  const boosting = input.boost && ship.fuel > 0;
  const accel = boosting ? SHIP.boostAccel : SHIP.accel;
  let ax = 0;
  let ay = 0;
  if (input.up) ay -= accel;
  if (input.down) ay += accel;
  if (input.left) ax -= accel;
  if (input.right) ax += accel;

  ship.thrusting = ax !== 0 || ay !== 0;
  ship.boosting = boosting && ship.thrusting;

  if (ship.thrusting) {
    const len = Math.hypot(ax, ay);
    ax /= len;
    ay /= len;
    // Nose follows the thrust direction, so the ship always points where it pushes.
    ship.angle = Math.atan2(ay, ax) + Math.PI / 2;
    ship.vx += ax * accel * dt;
    ship.vy += ay * accel * dt;
  }

  // Drag: the drift decays, but never snaps to a stop.
  const decay = Math.exp(-SHIP.drag * dt);
  ship.vx *= decay;
  ship.vy *= decay;

  // Cap the speed; a boost can briefly pass it, then drag pulls it back.
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed * 1.25) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed * 1.25;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed * 1.25;
  }

  ship.x = clamp(ship.x + ship.vx * dt, 20, 3580);
  ship.y = clamp(ship.y + ship.vy * dt, 20, 2580);

  // Fuel: thrust drinks, boost gulps; at zero the ship coasts on what it has.
  let burned = 0;
  if (ship.thrusting && ship.fuel > 0) {
    burned = (boosting ? SHIP.boostFuelPerSec : SHIP.thrustFuelPerSec) * dt;
    ship.fuel = Math.max(0, ship.fuel - burned);
  }

  // Exhaust trail: remember where the tail was, so the renderer can draw the burn.
  if (ship.thrusting) {
    const tx = ship.x - Math.sin(ship.angle) * 16;
    const ty = ship.y + Math.cos(ship.angle) * 16;
    ship.trail.push({ x: tx, y: ty, life: 0.45 });
  }
  for (const p of ship.trail) p.life -= dt;
  ship.trail = ship.trail.filter((p) => p.life > 0);
  if (ship.trail.length > 40) ship.trail.splice(0, ship.trail.length - 40);

  return burned;
}

// Push the ship away from a point (asteroid bounce) and take hull damage.
export function bounceShip(ship, fromX, fromY, damage) {
  const dx = ship.x - fromX;
  const dy = ship.y - fromY;
  const d = Math.hypot(dx, dy) || 1;
  const push = 190;
  ship.vx += (dx / d) * push;
  ship.vy += (dy / d) * push;
  ship.hull = Math.max(0, ship.hull - damage);
}

// True when the ship is effectively dead in the water with empty tanks.
export function isStranded(ship) {
  return ship.fuel <= 0 && Math.hypot(ship.vx, ship.vy) < 6;
}
