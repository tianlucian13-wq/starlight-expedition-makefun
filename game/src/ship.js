// Starlight Expedition — the ship: thrust, drift, fuel, hull and the
// actions that change the run: scanning a world, docking to refuel, and
// picking up what drifts in the dark.

import {
  ARTIFACT_SALVAGE, ARTIFACT_SCORE, ASTEROID_HIT_DAMAGE, CHART_SCORE,
  CRYSTAL_FUEL, CRYSTAL_SALVAGE, FUEL_BURN_IDLE, FUEL_BURN_THRUST, FUEL_MAX,
  HULL_MAX, SCAN_FUEL_COST, SCAN_TIME, SHIP_DRAG, SHIP_MAX_SPEED,
  SHIP_RADIUS, SHIP_THRUST, SHIP_TURN, STAR_HEAT_RANGE, SYSTEMS_TO_CHART,
  WIN_BONUS_PER_FUEL,
} from './config.js';
import {
  EVENT_ARTIFACT, EVENT_CHARTED, EVENT_CRYSTAL, EVENT_DOCKED, EVENT_HIT,
  EVENT_OVER, EVENT_WIN, dockableStation, scannableWorld,
} from './galaxy.js';

export { SHIP_RADIUS };

/** One fixed step of flight: thrust, drag, speed cap, position. */
export function stepShip(run, galaxy, input, dt) {
  const ship = run.ship;
  if (ship.dead || run.won || run.over) return [];

  const events = [];
  let thrustX = 0;
  let thrustY = 0;

  // Keyboard thrust: eight directions, the nose chases the thrust.
  if (input.thrustX !== 0 || input.thrustY !== 0) {
    thrustX = input.thrustX;
    thrustY = input.thrustY;
  } else if (run.navTarget && ship.fuel > 0) {
    // Autopilot: steer toward the clicked nav target and arrive gently —
    // it chases a desired velocity that shrinks as the target nears, so it
    // coasts most of the way instead of burning fuel the whole trip.
    const dx = run.navTarget.x - ship.x;
    const dy = run.navTarget.y - ship.y;
    const d = Math.hypot(dx, dy);
    if (d < 34) {
      run.navTarget = null;
    } else {
      const desired = Math.min(SHIP_MAX_SPEED * 0.8, d * 0.9);
      const dvx = (dx / d) * desired - ship.vx;
      const dvy = (dy / d) * desired - ship.vy;
      const dv = Math.hypot(dvx, dvy);
      if (dv > 24) { thrustX = dvx / dv; thrustY = dvy / dv; }
    }
  } else if (input.pointerThrust) {
    const dx = input.pointerX - ship.x;
    const dy = input.pointerY - ship.y;
    const d = Math.hypot(dx, dy);
    if (d > 24) { thrustX = dx / d; thrustY = dy / d; }
  }

  const thrusting = (thrustX !== 0 || thrustY !== 0) && ship.fuel > 0;
  ship.thrusting = thrusting;
  if (thrusting) {
    const want = Math.atan2(thrustY, thrustX);
    ship.angle = turnToward(ship.angle, want, SHIP_TURN * dt);
    ship.vx += Math.cos(ship.angle) * SHIP_THRUST * dt;
    ship.vy += Math.sin(ship.angle) * SHIP_THRUST * dt;
    ship.fuel = Math.max(0, ship.fuel - FUEL_BURN_THRUST * dt);
    spawnExhaust(run);
  } else {
    ship.fuel = Math.max(0, ship.fuel - FUEL_BURN_IDLE * dt);
  }

  // Drag and the soft speed cap keep the drift honest.
  const drag = Math.max(0, 1 - SHIP_DRAG * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP_MAX_SPEED) {
    ship.vx = (ship.vx / speed) * SHIP_MAX_SPEED;
    ship.vy = (ship.vy / speed) * SHIP_MAX_SPEED;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  ship.x = Math.max(40, Math.min(5600 - 40, ship.x));
  ship.y = Math.max(40, Math.min(3800 - 40, ship.y));

  // Worlds keep orbiting their stars while you fly.
  for (const system of galaxy.systems) {
    for (const world of system.worlds) {
      world.angle += world.speed * dt;
      world.x = system.x + Math.cos(world.angle) * world.orbit;
      world.y = system.y + Math.sin(world.angle) * world.orbit;
    }
    for (const rock of system.asteroids) {
      rock.orbitAngle += rock.speed * dt;
      rock.x = system.x + Math.cos(rock.orbitAngle) * rock.orbit;
      rock.y = system.y + Math.sin(rock.orbitAngle) * rock.orbit;
      rock.angle += rock.spin * dt;
    }
  }

  // Stars cook a hull that flies too close.
  for (const system of galaxy.systems) {
    const d = Math.hypot(system.x - ship.x, system.y - ship.y);
    if (d < system.starRadius + STAR_HEAT_RANGE) {
      hurtHull(run, 9 * dt, events);
      if (!run.heatWarned) {
        run.heatWarned = true;
        events.push({ type: 'toast', text: 'WARNING — stellar heat! Pull away from the star.' });
      }
    } else if (d > system.starRadius + STAR_HEAT_RANGE + 120) {
      run.heatWarned = false;
    }
  }

  // Asteroids: a bump costs hull and knocks you sideways.
  for (const system of galaxy.systems) {
    for (const rock of system.asteroids) {
      const dx = ship.x - rock.x;
      const dy = ship.y - rock.y;
      const d = Math.hypot(dx, dy);
      if (d < rock.radius + SHIP_RADIUS && d > 0.01) {
        hurtHull(run, ASTEROID_HIT_DAMAGE, events);
        ship.vx = (dx / d) * 190;
        ship.vy = (dy / d) * 190;
        spawnSparks(run, rock.x, rock.y);
        events.push({ type: EVENT_HIT, text: 'Hull impact — asteroid strike!' });
      }
    }
  }

  // Helium-3 pods: drift over one to scoop fuel and salvage.
  for (const pod of galaxy.crystals) {
    if (pod.taken) continue;
    const d = Math.hypot(pod.x - ship.x, pod.y - ship.y);
    if (d < SHIP_RADIUS + 16) {
      pod.taken = true;
      ship.fuel = Math.min(FUEL_MAX, ship.fuel + CRYSTAL_FUEL);
      ship.salvage += CRYSTAL_SALVAGE;
      run.score += CRYSTAL_SALVAGE;
      events.push({ type: EVENT_CRYSTAL, text: `Scooped a Helium-3 pod: +${CRYSTAL_FUEL} fuel, +${CRYSTAL_SALVAGE} salvage` });
    }
  }

  // The three relics, waiting far from the lanes.
  for (const relic of galaxy.artifacts) {
    if (relic.found) continue;
    const d = Math.hypot(relic.x - ship.x, relic.y - ship.y);
    if (d < SHIP_RADIUS + 20) {
      relic.found = true;
      ship.artifacts += 1;
      ship.salvage += ARTIFACT_SALVAGE;
      run.score += ARTIFACT_SCORE;
      events.push({ type: EVENT_ARTIFACT, text: `RELIC FOUND — ${relic.name}! +${ARTIFACT_SALVAGE} salvage` });
    }
  }

  // Docking: rest against a station and the tanks fill.
  const station = dockableStation(galaxy, ship);
  if (station) {
    if (!ship.docked) {
      ship.docked = true;
      events.push({ type: EVENT_DOCKED, text: `Docked at ${station.stationName} — refuelling…` });
    }
    ship.fuel = Math.min(FUEL_MAX, ship.fuel + 34 * dt);
    ship.vx *= 0.9;
    ship.vy *= 0.9;
  } else {
    ship.docked = false;
  }

  // Scanning: hold position near an uncharted world and press E.
  if (input.scanPressed) {
    const near = scannableWorld(galaxy, ship);
    if (near && !run.scanTarget) {
      if (ship.fuel >= SCAN_FUEL_COST) {
        run.scanTarget = near.world;
        run.scanProgress = 0;
        ship.fuel -= SCAN_FUEL_COST;
        events.push({ type: 'toast', text: `Scanning ${near.world.name}… hold steady.` });
      } else {
        events.push({ type: 'toast', text: 'Not enough fuel to run a scan.' });
      }
    } else if (!near) {
      events.push({ type: 'toast', text: 'Nothing in scan range — fly closer to a world.' });
    }
  }
  if (run.scanTarget) {
    const target = run.scanTarget;
    const d = Math.hypot(target.x - ship.x, target.y - ship.y);
    if (d > 200 || ship.dead) {
      run.scanTarget = null; // broke range: the scan aborts
      events.push({ type: 'toast', text: 'Scan aborted — out of range.' });
    } else {
      run.scanProgress += dt / SCAN_TIME;
      if (run.scanProgress >= 1) {
        run.scanTarget = null;
        chartWorld(run, galaxy, target, events);
      }
    }
  }

  // Stranded with empty tanks and no dock in reach: the run ends.
  if (ship.fuel <= 0 && !station && speed < 12) {
    endRun(run, false, 'Out of fuel — the Kestrel drifts dark in the Reach.', events);
  }
  if (ship.hull <= 0) {
    endRun(run, false, 'Hull breach — the Kestrel is lost.', events);
  }
  return events;
}

/** A finished scan charts the world and may chart its whole system. */
function chartWorld(run, galaxy, world, events) {
  world.charted = true;
  run.ship.salvage += 40;
  run.score += CHART_SCORE;
  const system = galaxy.systems.find((s) => s.worlds.includes(world));
  let systemDone = false;
  if (world.beacon && system) {
    run.systemsCharted += 1;
    systemDone = true;
  }
  events.push({
    type: EVENT_CHARTED,
    text: `Charted ${world.name} (${world.blurb}) — +40 salvage`,
    systemDone,
    systemName: system ? system.name : '',
  });
  // Survey complete: the win is bringing it home to Meridian Gate. A
  // tanker drone meets you with an emergency reserve, so the trip home is
  // always possible — the challenge was the survey, not the drive back.
  if (run.systemsCharted >= SYSTEMS_TO_CHART) {
    run.ship.fuel = Math.min(FUEL_MAX, run.ship.fuel + 40);
    events.push({ type: 'toast', text: 'SURVEY COMPLETE — tanker drone delivered +40 emergency fuel. Return to Meridian Gate!' });
  }
  if (systemDone && run.systemsCharted >= SYSTEMS_TO_CHART) {
    const home = galaxy.systems[0];
    const d = Math.hypot(home.x - run.ship.x, home.y - run.ship.y);
    if (d < 200) finishRun(run, events);
  }
}

/** Docking home with a finished survey files the charts and wins. */
export function checkHomecoming(run, galaxy) {
  if (run.won || run.over || run.systemsCharted < SYSTEMS_TO_CHART) return null;
  const home = galaxy.systems[0];
  const d = Math.hypot(home.x - run.ship.x, home.y - run.ship.y);
  if (d < 120) {
    const events = [];
    finishRun(run, events);
    return events;
  }
  return null;
}

function finishRun(run, events) {
  run.won = true;
  const fuelBonus = Math.round(run.ship.fuel) * WIN_BONUS_PER_FUEL;
  run.score += fuelBonus;
  run.winStats = {
    score: run.score,
    salvage: run.ship.salvage,
    artifacts: run.ship.artifacts,
    time: run.time,
    fuelLeft: Math.round(run.ship.fuel),
    fuelBonus,
  };
  events.push({ type: EVENT_WIN, text: `Survey filed at Meridian Gate! Final score ${run.score}.` });
}

function endRun(run, won, reason, events) {
  run.over = true;
  run.won = won;
  run.overReason = reason;
  run.ship.dead = true;
  events.push({ type: EVENT_OVER, text: reason });
}

function hurtHull(run, amount, events) {
  const ship = run.ship;
  if (ship.dead || run.won || run.over) return;
  ship.hull = Math.max(0, ship.hull - amount);
  if (ship.hull <= 0) {
    endRun(run, false, 'Hull breach — the Kestrel is lost.', events);
  }
}

function turnToward(angle, want, maxStep) {
  let diff = want - angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  if (Math.abs(diff) <= maxStep) return want;
  return angle + Math.sign(diff) * maxStep;
}

function spawnExhaust(run) {
  const ship = run.ship;
  const back = ship.angle + Math.PI;
  run.particles.push({
    x: ship.x + Math.cos(back) * 16 + (Math.random() - 0.5) * 6,
    y: ship.y + Math.sin(back) * 16 + (Math.random() - 0.5) * 6,
    vx: Math.cos(back) * 60 + (Math.random() - 0.5) * 30,
    vy: Math.sin(back) * 60 + (Math.random() - 0.5) * 30,
    life: 0.5, maxLife: 0.5, size: 3.5, color: '#ffb347',
  });
  if (run.particles.length > 320) run.particles.splice(0, run.particles.length - 320);
}

function spawnSparks(run, x, y) {
  for (let i = 0; i < 14; i++) {
    const a = Math.random() * Math.PI * 2;
    run.particles.push({
      x, y,
      vx: Math.cos(a) * 160, vy: Math.sin(a) * 160,
      life: 0.4, maxLife: 0.4, size: 2.5, color: '#ff5a3c',
    });
  }
}

/** Particles drift and fade; toasts age out. */
export function stepEffects(run, dt) {
  for (const p of run.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.96;
    p.vy *= 0.96;
    p.life -= dt;
  }
  run.particles = run.particles.filter((p) => p.life > 0);
  for (const t of run.toasts) t.life -= dt;
  run.toasts = run.toasts.filter((t) => t.life > 0);
}

/** Push a toast banner (a discovery landing) onto the run. */
export function pushToast(run, text, kind = 'info') {
  run.toasts.push({ text, life: 3.2, kind });
  if (run.toasts.length > 3) run.toasts.shift();
}

export { HULL_MAX };
