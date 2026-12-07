// Starlight Expedition — screenshot staging: ?shot=start|explore|scan|win
// (with &seed=N) puts the game into a real, playable state and paints it,
// so every screenshot is a render of the game's own code, never a mock.

import { createRun } from './galaxy.js';
import { logEntry } from './log.js';
import { SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';

/**
 * Stage one scene. Returns the screen to paint. The galaxy, run and log
 * are mutated into the staged state; the loop then paints it twice and
 * sets window.__shotReady.
 */
export function stageShot(name, galaxy, run, log) {
  const home = galaxy.systems[0];
  const alderfen = galaxy.systems[1];
  const choir = galaxy.systems[3];
  if (name === 'start') {
    // Title screen over Meridian, the Kestrel resting by the Gate. The star
    // sits right of the centred text so the title stays readable.
    run.ship.x = home.x + 150;
    run.ship.y = home.y + 60;
    return { screen: SCREEN_TITLE, camera: { x: home.x - 950, y: home.y - 400 } };
  }
  if (name === 'explore') {
    // Mid-flight in Alderfen: two systems charted, a nav line to Vireo,
    // pods scooped, the log already telling the story.
    const pyrrhos = home.worlds[0];
    const vireo = alderfen.worlds[0];
    pyrrhos.charted = true;
    run.systemsCharted = 1;
    run.ship.salvage = 96;
    run.score = 216;
    run.time = 134;
    run.ship.fuel = 71;
    run.ship.hull = 92;
    run.ship.x = alderfen.x - 260;
    run.ship.y = alderfen.y - 90;
    run.ship.vx = 120;
    run.ship.vy = 40;
    run.ship.angle = 0.3;
    run.ship.thrusting = true;
    run.navTarget = { x: vireo.x, y: vireo.y };
    for (const pod of galaxy.crystals.slice(0, 4)) pod.taken = true;
    logEntry(log, 42, 'Charted Pyrrhos (Ember world, rivers of cooling basalt) — +40 salvage', 'chart');
    logEntry(log, 61, 'Scooped a Helium-3 pod: +15 fuel, +8 salvage', 'find');
    logEntry(log, 88, 'Docked at Meridian Gate — refuelling…', 'find');
    logEntry(log, 121, 'Scooped a Helium-3 pod: +15 fuel, +8 salvage', 'find');
    logEntry(log, 134, 'Charted Vireo? No — beacon in range. Fly closer to scan.', 'find');
    log.entries[0].text = 'Beacon world Vireo in range — press E to scan';
    run.toasts.push({ text: 'Beacon world Vireo in range — press E to scan', life: 3.2, kind: 'info' });
    // A few exhaust puffs behind the ship so the thrust reads in a still.
    for (let i = 0; i < 10; i++) {
      run.particles.push({
        x: run.ship.x - 20 - i * 9, y: run.ship.y - 6 + i * 1.2,
        vx: -60, vy: 0, life: 0.4 - i * 0.03, maxLife: 0.5, size: 3.5, color: '#ffb347',
      });
    }
    return { screen: SCREEN_PLAY, camera: null };
  }
  if (name === 'scan') {
    // The scan landing on Canticle: ring half-closed, discovery toast up,
    // the log showing three charted worlds and a relic.
    const canticle = choir.worlds[0];
    const nadir = galaxy.systems[2].worlds[0];
    const vireo = alderfen.worlds[0];
    const pyrrhos = home.worlds[0];
    for (const w of [pyrrhos, vireo, nadir]) w.charted = true;
    run.systemsCharted = 3;
    run.ship.salvage = 214;
    run.ship.artifacts = 1;
    run.score = 542;
    run.time = 318;
    run.ship.fuel = 58;
    run.ship.hull = 88;
    run.ship.x = canticle.x - 130;
    run.ship.y = canticle.y + 90;
    run.ship.angle = 0.6;
    run.scanTarget = canticle;
    run.scanProgress = 0.62;
    galaxy.artifacts[0].found = true;
    logEntry(log, 96, 'Charted Pyrrhos (Ember world, rivers of cooling basalt) — +40 salvage', 'chart');
    logEntry(log, 187, 'Charted Vireo (Canopy world, chlorophyll seas) — +40 salvage', 'chart');
    logEntry(log, 244, 'RELIC FOUND — Astrolabe of the First Cartographers! +60 salvage', 'relic');
    logEntry(log, 301, 'Charted Nadir (One ocean, no shore) — +40 salvage', 'chart');
    logEntry(log, 318, 'Scanning Canticle… hold steady.', 'find');
    run.toasts.push({ text: 'RELIC FOUND — Astrolabe of the First Cartographers! +60 salvage', life: 3.2, kind: 'info' });
    return { screen: SCREEN_PLAY, camera: null };
  }
  if (name === 'win') {
    // Victory: all seven charted, the survey filed at Meridian Gate.
    for (const system of galaxy.systems) {
      for (const world of system.worlds) if (world.beacon) world.charted = true;
    }
    run.systemsCharted = 7;
    run.ship.salvage = 612;
    run.ship.artifacts = 3;
    run.score = 1480;
    run.time = 642;
    run.ship.fuel = 63;
    run.ship.hull = 81;
    run.won = true;
    run.winStats = {
      score: 1480, salvage: 612, artifacts: 3, time: 642, fuelLeft: 63, fuelBonus: 126,
    };
    run.ship.x = home.x + 120;
    run.ship.y = home.y + 40;
    for (const relic of galaxy.artifacts) relic.found = true;
    logEntry(log, 96, 'Charted Pyrrhos (Ember world, rivers of cooling basalt) — +40 salvage', 'chart');
    logEntry(log, 187, 'Charted Vireo (Canopy world, chlorophyll seas) — +40 salvage', 'chart');
    logEntry(log, 301, 'Charted Nadir (One ocean, no shore) — +40 salvage', 'chart');
    logEntry(log, 402, 'Charted Canticle (Crystal spires that chime in starlight) — +40 salvage', 'chart');
    logEntry(log, 511, 'Charted Cinder (Volcanic ash, harvestable heat) — +40 salvage', 'chart');
    logEntry(log, 598, 'Charted Eventide (Aurora skies at the edge of the Reach) — +40 salvage', 'chart');
    return { screen: SCREEN_WIN, camera: null };
  }
  // Unknown shot: a fresh title.
  return { screen: SCREEN_TITLE, camera: null };
}

export { createRun };
