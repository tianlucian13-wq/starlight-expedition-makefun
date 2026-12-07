// Starlight Expedition — the galaxy: seven systems, their worlds, the
// asteroid belts, the drifting salvage and the three lost relics. The map
// is built once from a seed, then the worlds orbit their stars as you fly.

import {
  ARTIFACT_DEFS, CRYSTAL_FUEL, SYSTEM_DEFS, WORLD_H, WORLD_W,
} from './config.js';

export const EVENT_CHARTED = 'charted';
export const EVENT_ARTIFACT = 'artifact';
export const EVENT_CRYSTAL = 'crystal';
export const EVENT_DOCKED = 'docked';
export const EVENT_HIT = 'hit';
export const EVENT_OVER = 'over';
export const EVENT_WIN = 'win';

/** Build the whole Reach from a seeded random source. */
export function createGalaxy(random) {
  const systems = SYSTEM_DEFS.map((def) => {
    const worlds = def.worlds.map((w) => ({
      ...w,
      x: def.x + Math.cos(w.angle) * w.orbit,
      y: def.y + Math.sin(w.angle) * w.orbit,
      charted: false,
      scanProgress: 0,
    }));
    const asteroids = [];
    if (def.asteroids) {
      for (let i = 0; i < def.asteroids.count; i++) {
        const a = random.range(0, Math.PI * 2);
        const r = def.asteroids.orbit + random.range(-def.asteroids.spread, def.asteroids.spread);
        asteroids.push({
          x: def.x + Math.cos(a) * r,
          y: def.y + Math.sin(a) * r,
          radius: random.range(7, 16),
          angle: random.range(0, Math.PI * 2),
          spin: random.range(-0.6, 0.6),
          speed: random.range(0.02, 0.05) * (random.next() < 0.5 ? 1 : -1),
          orbit: r,
          orbitAngle: a,
          vertices: Array.from({ length: 8 }, () => random.range(0.7, 1.25)),
        });
      }
    }
    return {
      name: def.name, x: def.x, y: def.y,
      starColor: def.star.color, starRadius: def.star.radius,
      worlds, asteroids, hasStation: !!def.station,
      stationName: def.station ? (def.name === 'Meridian' ? 'Meridian Gate' : 'Wayfarer Anchorage') : null,
    };
  });

  // Drifting Helium-3 pods: fuel and salvage for a pilot who goes looking.
  const crystals = [];
  for (let i = 0; i < 42; i++) {
    crystals.push({
      x: random.range(200, WORLD_W - 200),
      y: random.range(200, WORLD_H - 200),
      phase: random.range(0, Math.PI * 2),
      taken: false,
    });
  }

  const artifacts = ARTIFACT_DEFS.map((a) => ({ ...a, found: false }));

  return { systems, crystals, artifacts, fuelPods: CRYSTAL_FUEL };
}

/** A fresh run: ship at Meridian Gate, full tanks, an empty log. */
export function createRun(galaxy) {
  const home = galaxy.systems[0];
  return {
    ship: {
      x: home.x + 150, y: home.y + 60, vx: 0, vy: 0, angle: -Math.PI / 2,
      hull: 100, fuel: 100, salvage: 0, artifacts: 0,
      thrusting: false, docked: false, dead: false,
    },
    systemsCharted: 0,
    score: 0,
    time: 0,
    scanTarget: null,      // world currently being scanned
    scanProgress: 0,
    navTarget: null,       // { x, y } the autopilot steers toward, or null
    toasts: [],             // short-lived discovery banners
    particles: [],         // engine exhaust and impact sparks
    heatWarned: false,
    won: false,
    over: false,
    overReason: '',
    winStats: null,
  };
}

/** All worlds, flattened, for the renderer and the scanner. */
export function allWorlds(galaxy) {
  return galaxy.systems.flatMap((s) => s.worlds.map((w) => ({ ...w, system: s.name })));
}

/** The nearest unscanned world within scan range of the ship, if any. */
export function scannableWorld(galaxy, ship) {
  let best = null;
  let bestD = Infinity;
  for (const system of galaxy.systems) {
    for (const world of system.worlds) {
      if (world.charted) continue;
      const d = Math.hypot(world.x - ship.x, world.y - ship.y);
      if (d < bestD) { bestD = d; best = { world, system, d }; }
    }
  }
  return best && bestD < 170 ? best : null;
}

/** The nearest station within docking range of the ship, if any. */
export function dockableStation(galaxy, ship) {
  for (const system of galaxy.systems) {
    if (!system.hasStation) continue;
    const d = Math.hypot(system.x - ship.x, system.y - ship.y);
    if (d < 90) return system;
  }
  return null;
}
