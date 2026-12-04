// Astral Tide — configuration: the sector, its sites, and the numbers that tune the game.
// Every value here is a design decision: fuel that makes a route a decision, survey
// times that make a stop a commitment, and hazards that make a shortcut a gamble.

export const VIEW_W = 1280;
export const VIEW_H = 720;

export const WORLD_W = 3600;
export const WORLD_H = 2600;

// Fixed sector seed: the same sector every run, so screenshots and playtests agree.
export const SECTOR_SEED = 20261204;

// The ship.
export const SHIP = {
  accel: 300, // px/s^2 while thrusting
  boostAccel: 540, // px/s^2 while holding Shift
  drag: 0.35, // 1/s velocity decay, the drift you can feel
  maxSpeed: 430,
  radius: 14,
  thrustFuelPerSec: 6,
  boostFuelPerSec: 15,
  startFuel: 100,
  maxFuel: 100,
  startHull: 100,
  maxHull: 100,
};

// What a survey costs and pays.
export const SURVEY = {
  channelSeconds: 2.5,
  scanCooldownSeconds: 4,
  scanRange: 900,
  dockRefuelPerSec: 14,
  dockRepairPerSec: 7,
  dockDataCostPerSec: 2,
  scoopFuelPerSec: 11,
  scoopHullPerSec: 1.6,
  starHeatRange: 320,
  starHeatPerSec: 3,
  asteroidDamage: 6,
};

// The star at the middle of the sector.
export const STAR = { name: 'Solara', x: 1800, y: 1250, radius: 120 };

// Sites worth reaching. kind drives the art and the survey event; data is the reward;
// hint is what a scan reports before you commit to the trip.
export const SITES = [
  {
    id: 'meridian', name: 'Port Meridian', kind: 'station',
    x: 620, y: 520, radius: 46,
    color: '#8fd3ff', glow: '#2f6fb2',
    data: 0,
    hint: 'Home station. Dock (F) to refuel and repair.',
    found: 'Docked at Port Meridian. Tanks full, hull patched, charts updated.',
  },
  {
    id: 'pyrrhos', name: 'Pyrrhos', kind: 'volcanic',
    x: 2950, y: 620, radius: 78,
    color: '#ff7a3c', glow: '#a83208',
    data: 18,
    hint: 'Volcanic world. Eruptions may batter the hull during survey.',
    found: 'Pyrrhos surveyed: basalt plains rich in rare metals. Eruption dodged.',
    hazard: { chance: 0.45, hull: 8, text: 'Eruption! Debris rakes the hull (-8).' },
  },
  {
    id: 'thalassa', name: 'Thalassa', kind: 'ocean',
    x: 2450, y: 1950, radius: 92,
    color: '#3fb7ff', glow: '#0b5e8a',
    data: 22,
    hint: 'Ocean world. Biosigns in the shallows — a calm survey.',
    found: 'Thalassa surveyed: microbial reefs under the ice shelf. First biosigns!',
    hazard: null,
  },
  {
    id: 'zephyrus', name: 'Zephyrus', kind: 'gas',
    x: 900, y: 2050, radius: 120,
    color: '#e8b96a', glow: '#8a6a2f',
    data: 15,
    hint: 'Gas giant. Skim its clouds to scoop fuel — radiation bites the hull.',
    found: 'Zephyrus surveyed: storm bands mapped. Scoop lane charted.',
    hazard: null,
  },
  {
    id: 'glacies', name: 'Glacies', kind: 'ice',
    x: 1500, y: 880, radius: 66,
    color: '#cfe9ff', glow: '#5f87a8',
    data: 16,
    hint: 'Ice world. Storms may freeze the intakes and drink fuel.',
    found: 'Glacies surveyed: deep ice cores, pure water. Fuel reserves noted.',
    hazard: { chance: 0.35, fuel: 10, text: 'Ice storm! Heaters burn extra fuel (-10).' },
  },
  {
    id: 'ark', name: 'Hollow Ark', kind: 'derelict',
    x: 3120, y: 1850, radius: 40,
    color: '#b9c4cc', glow: '#5a6670',
    data: 20,
    hint: 'A derelict ark, dark for a century. Salvage inside — and old charts.',
    found: 'Hollow Ark surveyed: salvage secured, and star charts that halve scan cooldown.',
    reward: 'charts',
  },
  {
    id: 'choir', name: 'The Choir', kind: 'anomaly',
    x: 2180, y: 1080, radius: 34,
    color: '#c78bff', glow: '#6a2fb2',
    data: 40,
    hint: 'An anomaly singing in radio. The biggest find — and the strangest.',
    found: 'The Choir surveyed: a signal with grammar. First contact, of a kind.',
    hazard: { chance: 0.5, hull: 10, text: 'Feedback surge! The signal bites back (-10 hull).' },
  },
];

// How many sites must be surveyed before the mission can end.
export const SURVEY_TARGET = SITES.filter((s) => s.kind !== 'station').length;

// Drifting rocks: count, speed range, size range.
export const ASTEROIDS = { count: 26, minSpeed: 6, maxSpeed: 22, minRadius: 9, maxRadius: 26 };

// Mission clock: the run is scored on data and time, never cut short by a timer.
export const MISSION = {
  shipName: 'SS Kestrel',
  sectorName: 'Veyra Sector',
  gameTitle: 'ASTRAL TIDE',
  subtitle: 'a survey voyage in the Veyra Sector',
};
