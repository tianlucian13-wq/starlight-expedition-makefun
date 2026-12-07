// Starlight Expedition — the renderer: one canvas, everything painted by
// hand. The starfield, the seven systems, the ship, the HUD with its
// resource figures, the discovery log, the minimap and every screen.

import {
  ARTIFACTS_TOTAL, REGION_NAME, SHIP_NAME, SYSTEMS_TO_CHART, VIEW_H, VIEW_W,
  WORLD_H, WORLD_W,
} from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

const ACCENT = '#7fe3d0';
const AMBER = '#ffb347';
const RED = '#ff5a3c';
const INK = '#dfe9ff';
const DIM = '#8fa3c0';
const PANEL = 'rgba(6, 12, 26, 0.78)';
const PANEL_LINE = 'rgba(127, 227, 208, 0.35)';

/** Build the renderer and its seeded background stars. */
export function createRenderer(canvas, random) {
  const ctx = canvas.getContext('2d');
  // Background stars live in one screen-sized tile and wrap with parallax,
  // so the sky is full wherever the camera flies.
  const stars = [];
  for (let i = 0; i < 420; i++) {
    stars.push({
      x: random.range(0, VIEW_W),
      y: random.range(0, VIEW_H),
      r: random.range(0.6, 2.1),
      tw: random.range(0, Math.PI * 2),
      layer: random.pick([0.2, 0.45, 0.8]),
    });
  }
  const nebulae = [];
  const nebColors = ['rgba(90, 60, 160, 0.16)', 'rgba(30, 110, 130, 0.14)', 'rgba(160, 60, 90, 0.12)'];
  for (let i = 0; i < 12; i++) {
    nebulae.push({
      x: random.range(0, VIEW_W),
      y: random.range(0, VIEW_H),
      r: random.range(220, 520),
      color: nebColors[i % nebColors.length],
      layer: 0.12,
    });
  }
  return { ctx, stars, nebulae };
}

/** The camera follows the ship and never leaves the Reach. */
export function cameraFor(ship, panX = 0, panY = 0) {
  const x = Math.max(0, Math.min(WORLD_W - VIEW_W, ship.x - VIEW_W / 2 + panX));
  const y = Math.max(0, Math.min(WORLD_H - VIEW_H, ship.y - VIEW_H / 2 + panY));
  return { x, y };
}

/** Paint one frame: world, then HUD, then the screen overlay. */
export function draw(renderer, state) {
  const { ctx } = renderer;
  const { galaxy, run, log, screen, best, muted, time } = state;
  const camera = state.camera;
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#04060f';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  drawBackground(renderer, camera, time);
  ctx.save();
  ctx.translate(-camera.x, -camera.y);
  drawSystems(renderer, galaxy, camera, time);
  drawCrystals(renderer, galaxy, time);
  drawArtifacts(renderer, galaxy, time);
  drawParticles(renderer, run);
  if (screen !== SCREEN_TITLE) drawShip(renderer, run, time);
  drawNavTarget(renderer, run, time);
  drawScan(renderer, run, galaxy, time);
  ctx.restore();

  if (screen === SCREEN_TITLE) {
    drawTitle(renderer, state);
    return;
  }
  drawHud(renderer, state);
  drawLogPanel(renderer, log);
  drawMinimap(renderer, galaxy, run, camera);
  drawObjective(renderer, state);
  drawToasts(renderer, run);
  if (screen === SCREEN_PAUSED) drawPaused(renderer);
  if (screen === SCREEN_OVER) drawGameOver(renderer, state);
  if (screen === SCREEN_WIN) drawVictory(renderer, state);
  void best;
  void muted;
}

function drawBackground(renderer, camera, time) {
  const { ctx, stars, nebulae } = renderer;
  const wrap = (v, m) => ((v % m) + m) % m;
  for (const n of nebulae) {
    const px = wrap(n.x - camera.x * n.layer, VIEW_W);
    const py = wrap(n.y - camera.y * n.layer, VIEW_H);
    const g = ctx.createRadialGradient(px, py, 0, px, py, n.r);
    g.addColorStop(0, n.color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(px - n.r, py - n.r, n.r * 2, n.r * 2);
  }
  for (const s of stars) {
    const sx = wrap(s.x - camera.x * s.layer, VIEW_W);
    const sy = wrap(s.y - camera.y * s.layer, VIEW_H);
    const twinkle = 0.55 + 0.45 * Math.sin(time * 1.7 + s.tw);
    ctx.globalAlpha = twinkle;
    ctx.fillStyle = '#e8f2ff';
    ctx.beginPath();
    ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawSystems(renderer, galaxy, camera, time) {
  const { ctx } = renderer;
  for (const system of galaxy.systems) {
    if (!onScreen(system.x, system.y, camera, 700)) continue;
    // Orbit paths, faint, so routes read at a glance.
    ctx.strokeStyle = 'rgba(143, 163, 192, 0.18)';
    ctx.lineWidth = 1;
    for (const world of system.worlds) {
      ctx.beginPath();
      ctx.arc(system.x, system.y, world.orbit, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Star: corona, then core.
    const corona = ctx.createRadialGradient(system.x, system.y, system.starRadius * 0.4, system.x, system.y, system.starRadius * 3.2);
    corona.addColorStop(0, hexA(system.starColor, 0.5));
    corona.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = corona;
    ctx.beginPath();
    ctx.arc(system.x, system.y, system.starRadius * 3.2, 0, Math.PI * 2);
    ctx.fill();
    const core = ctx.createRadialGradient(system.x - 6, system.y - 6, 2, system.x, system.y, system.starRadius);
    core.addColorStop(0, '#ffffff');
    core.addColorStop(0.45, system.starColor);
    core.addColorStop(1, shade(system.starColor, -40));
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(system.x, system.y, system.starRadius, 0, Math.PI * 2);
    ctx.fill();
    // System name under its star.
    ctx.fillStyle = DIM;
    ctx.font = '600 13px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(system.name.toUpperCase(), system.x, system.y + system.starRadius + 22);
    // Station: a ringed dock with a blinking beacon.
    if (system.hasStation) {
      const blink = 0.5 + 0.5 * Math.sin(time * 3);
      ctx.strokeStyle = `rgba(127, 227, 208, ${0.5 + blink * 0.5})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(system.x, system.y, system.starRadius + 26, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = ACCENT;
      ctx.font = '600 12px "Segoe UI", Arial, sans-serif';
      ctx.fillText(`⬡ ${system.stationName}`, system.x, system.y - system.starRadius - 34);
    }
    for (const world of system.worlds) {
      drawWorld(renderer, world, system, time);
    }
    for (const rock of system.asteroids) {
      drawAsteroid(renderer, rock);
    }
  }
}

function drawWorld(renderer, world, system, time) {
  const { ctx } = renderer;
  const g = ctx.createRadialGradient(world.x - world.radius * 0.35, world.y - world.radius * 0.35, 2, world.x, world.y, world.radius);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.25, world.color);
  g.addColorStop(1, shade(world.color, -70));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(world.x, world.y, world.radius, 0, Math.PI * 2);
  ctx.fill();
  if (world.kind === 'gas') {
    ctx.strokeStyle = 'rgba(223, 233, 255, 0.55)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(world.x, world.y, world.radius * 1.7, world.radius * 0.5, -0.35, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (world.kind === 'ocean' || world.kind === 'ice') {
    ctx.strokeStyle = 'rgba(160, 220, 255, 0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(world.x, world.y, world.radius + 3, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (world.kind === 'crystal') {
    ctx.strokeStyle = `rgba(127, 227, 208, ${0.5 + 0.4 * Math.sin(time * 2 + world.x)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(world.x, world.y, world.radius + 5, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Label: name, and whether it is charted or still a beacon worth reaching.
  ctx.font = '600 13px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  const label = world.charted ? `✓ ${world.name}` : world.beacon ? `◆ ${world.name}` : world.name;
  ctx.fillStyle = world.charted ? '#8fd8a8' : world.beacon ? AMBER : INK;
  ctx.fillText(label, world.x, world.y - world.radius - 10);
  if (!world.charted && world.beacon) {
    const pulse = 1 + 0.18 * Math.sin(time * 3);
    ctx.strokeStyle = 'rgba(255, 179, 71, 0.7)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(world.x, world.y, (world.radius + 12) * pulse, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawAsteroid(renderer, rock) {
  const { ctx } = renderer;
  ctx.save();
  ctx.translate(rock.x, rock.y);
  ctx.rotate(rock.angle);
  ctx.fillStyle = '#6d6a72';
  ctx.strokeStyle = '#8d8a96';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i < rock.vertices.length; i++) {
    const a = (i / rock.vertices.length) * Math.PI * 2;
    const r = rock.radius * rock.vertices[i];
    if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawCrystals(renderer, galaxy, time) {
  const { ctx } = renderer;
  for (const pod of galaxy.crystals) {
    if (pod.taken) continue;
    const bob = Math.sin(time * 2 + pod.phase) * 3;
    const glow = 0.5 + 0.4 * Math.sin(time * 2.4 + pod.phase);
    ctx.save();
    ctx.translate(pod.x, pod.y + bob);
    ctx.rotate(time * 0.8 + pod.phase);
    ctx.fillStyle = `rgba(90, 220, 255, ${glow})`;
    ctx.shadowColor = '#5adcff';
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.moveTo(0, -9);
    ctx.lineTo(6, 0);
    ctx.lineTo(0, 9);
    ctx.lineTo(-6, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

function drawArtifacts(renderer, galaxy, time) {
  const { ctx } = renderer;
  for (const relic of galaxy.artifacts) {
    if (relic.found) continue;
    const pulse = 1 + 0.15 * Math.sin(time * 2.5);
    ctx.save();
    ctx.translate(relic.x, relic.y);
    ctx.rotate(time * 0.4);
    ctx.strokeStyle = 'rgba(255, 214, 120, 0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 26 * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffd678';
    ctx.shadowColor = '#ffd678';
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.moveTo(0, -12);
    ctx.lineTo(8, 0);
    ctx.lineTo(0, 12);
    ctx.lineTo(-8, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#ffe9ad';
    ctx.font = '600 12px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('? relic signal', relic.x, relic.y - 34);
  }
}

function drawParticles(renderer, run) {
  const { ctx } = renderer;
  for (const p of run.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawShip(renderer, run, time) {
  const { ctx } = renderer;
  const ship = run.ship;
  if (ship.dead) return;
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);
  // Engine flame, flickering while thrusting.
  if (ship.thrusting) {
    const flick = 16 + Math.sin(time * 40) * 5 + Math.random() * 6;
    const flame = ctx.createLinearGradient(-14, 0, -14 - flick, 0);
    flame.addColorStop(0, 'rgba(255, 200, 90, 0.95)');
    flame.addColorStop(1, 'rgba(255, 90, 60, 0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-12, -5);
    ctx.lineTo(-14 - flick, 0);
    ctx.lineTo(-12, 5);
    ctx.closePath();
    ctx.fill();
  }
  // The Kestrel: a dart silhouette you know at a glance.
  ctx.fillStyle = '#e8f2ff';
  ctx.strokeStyle = '#7fe3d0';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(-10, -11);
  ctx.lineTo(-6, -4);
  ctx.lineTo(-6, 4);
  ctx.lineTo(-10, 11);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#17324a';
  ctx.beginPath();
  ctx.arc(6, 0, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Docked ring.
  if (ship.docked) {
    ctx.strokeStyle = 'rgba(127, 227, 208, 0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(ship.x, ship.y, 26, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawNavTarget(renderer, run, time) {
  const { ctx } = renderer;
  if (!run.navTarget) return;
  const t = run.navTarget;
  const ship = run.ship;
  ctx.save();
  ctx.setLineDash([8, 8]);
  ctx.strokeStyle = 'rgba(127, 227, 208, 0.55)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(ship.x, ship.y);
  ctx.lineTo(t.x, t.y);
  ctx.stroke();
  ctx.setLineDash([]);
  const pulse = 8 + 3 * Math.sin(time * 4);
  ctx.strokeStyle = ACCENT;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(t.x, t.y, pulse, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawScan(renderer, run, galaxy, time) {
  const { ctx } = renderer;
  if (!run.scanTarget) return;
  const w = run.scanTarget;
  const ship = run.ship;
  // A beam from the ship, and the scan ring closing in on the world.
  ctx.strokeStyle = 'rgba(127, 227, 208, 0.7)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(ship.x, ship.y);
  ctx.lineTo(w.x, w.y);
  ctx.stroke();
  const ringR = w.radius + 26 - run.scanProgress * 12;
  ctx.strokeStyle = ACCENT;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(w.x, w.y, ringR, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * run.scanProgress);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(127, 227, 208, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(w.x, w.y, ringR, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = ACCENT;
  ctx.font = '700 13px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`SCANNING ${w.name}… ${Math.round(run.scanProgress * 100)}%`, w.x, w.y - w.radius - 26);
  void time;
}

// ---- HUD ----

function drawHud(renderer, state) {
  const { ctx } = renderer;
  const { run } = state;
  const ship = run.ship;
  ctx.fillStyle = PANEL;
  ctx.fillRect(0, 0, VIEW_W, 48);
  ctx.strokeStyle = PANEL_LINE;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, 48.5);
  ctx.lineTo(VIEW_W, 48.5);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = ACCENT;
  ctx.font = '700 17px "Segoe UI", Arial, sans-serif';
  ctx.fillText('STARLIGHT EXPEDITION', 16, 30);

  bar(ctx, 252, 14, 150, 12, ship.fuel / 100, '#ffb347', 'FUEL');
  bar(ctx, 442, 14, 150, 12, ship.hull / 100, ship.hull < 30 ? RED : '#7fd08a', 'HULL');
  ctx.fillStyle = INK;
  ctx.font = '700 15px "Segoe UI", Arial, sans-serif';
  ctx.fillText(`◆ SALVAGE ${ship.salvage}`, 632, 30);
  ctx.fillText(`✦ RELICS ${ship.artifacts}/${ARTIFACTS_TOTAL}`, 800, 30);
  ctx.fillStyle = AMBER;
  ctx.fillText(`SYSTEMS ${run.systemsCharted}/${SYSTEMS_TO_CHART}`, 950, 30);
  ctx.fillStyle = DIM;
  ctx.font = '14px "Segoe UI", Arial, sans-serif';
  const mm = String(Math.floor(run.time / 60)).padStart(2, '0');
  const ss = String(Math.floor(run.time % 60)).padStart(2, '0');
  ctx.fillText(`SCORE ${run.score}   T+${mm}:${ss}`, 1090, 30);
}

function bar(ctx, x, y, w, h, frac, color, label) {
  ctx.fillStyle = DIM;
  ctx.font = '700 11px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x, y + 10);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(x + 42, y, w - 42, h);
  ctx.fillStyle = color;
  ctx.fillRect(x + 42, y, (w - 42) * Math.max(0, Math.min(1, frac)), h);
  ctx.fillStyle = INK;
  ctx.font = '700 11px "Segoe UI", Arial, sans-serif';
  ctx.fillText(`${Math.round(frac * 100)}`, x + w + 6, y + 10);
}

function drawLogPanel(renderer, log) {
  const { ctx } = renderer;
  const x = 1000;
  const y = 196;
  const w = 264;
  const entries = log.entries.slice(0, 6);
  const h = 34 + entries.length * 30 + 8;
  ctx.fillStyle = PANEL;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = PANEL_LINE;
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w, h);
  ctx.fillStyle = ACCENT;
  ctx.font = '700 13px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('▤ DISCOVERY LOG', x + 12, y + 22);
  ctx.font = '12px "Segoe UI", Arial, sans-serif';
  entries.forEach((e, i) => {
    const ey = y + 44 + i * 30;
    ctx.fillStyle = e.kind === 'relic' ? '#ffd678' : e.kind === 'chart' ? '#8fd8a8' : DIM;
    ctx.fillText(e.stamp, x + 12, ey);
    ctx.fillStyle = INK;
    ctx.fillText(truncate(ctx, e.text, w - 86), x + 68, ey);
  });
  if (entries.length === 0) {
    ctx.fillStyle = DIM;
    ctx.fillText('No discoveries yet — fly to a world', x + 12, y + 48);
    ctx.fillText('and press E to scan it.', x + 12, y + 66);
  }
}

function drawMinimap(renderer, galaxy, run, camera) {
  const { ctx } = renderer;
  const x = 1070;
  const y = 56;
  const w = 198;
  const h = 128;
  const sx = w / WORLD_W;
  const sy = h / WORLD_H;
  ctx.fillStyle = PANEL;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = PANEL_LINE;
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w, h);
  ctx.fillStyle = ACCENT;
  ctx.font = '700 11px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('MAP — THE VEIL REACH', x + 8, y + 15);
  // Camera viewport.
  ctx.strokeStyle = 'rgba(223, 233, 255, 0.35)';
  ctx.strokeRect(x + camera.x * sx, y + 16 + camera.y * sy, VIEW_W * sx, VIEW_H * sy);
  for (const system of galaxy.systems) {
    const px = x + system.x * sx;
    const py = y + 16 + system.y * sy;
    const charted = system.worlds.some((wd) => wd.beacon && wd.charted);
    ctx.fillStyle = charted ? '#8fd8a8' : system.starColor;
    ctx.beginPath();
    ctx.arc(px, py, charted ? 4 : 3, 0, Math.PI * 2);
    ctx.fill();
    if (system.hasStation) {
      ctx.strokeStyle = ACCENT;
      ctx.beginPath();
      ctx.arc(px, py, 6, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  for (const relic of galaxy.artifacts) {
    if (relic.found) continue;
    ctx.fillStyle = '#ffd678';
    ctx.fillRect(x + relic.x * sx - 2, y + 16 + relic.y * sy - 2, 4, 4);
  }
  const ship = run.ship;
  ctx.fillStyle = '#ffffff';
  ctx.save();
  ctx.translate(x + ship.x * sx, y + 16 + ship.y * sy);
  ctx.rotate(ship.angle);
  ctx.beginPath();
  ctx.moveTo(6, 0);
  ctx.lineTo(-4, -4);
  ctx.lineTo(-4, 4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawObjective(renderer, state) {
  const { ctx } = renderer;
  const { run } = state;
  ctx.textAlign = 'left';
  ctx.fillStyle = PANEL;
  const text = run.systemsCharted >= SYSTEMS_TO_CHART
    ? '✓ Survey complete — return to Meridian Gate and dock to file the charts!'
    : `OBJECTIVE — Chart the beacon world of each system (${run.systemsCharted}/${SYSTEMS_TO_CHART}). Fly close, press E to scan. Fuel burns while you thrust; dock at a station ⬡ to refuel.`;
  ctx.font = '13px "Segoe UI", Arial, sans-serif';
  const w = Math.min(880, ctx.measureText(text).width + 24);
  ctx.fillRect(16, VIEW_H - 40, w, 26);
  ctx.strokeStyle = PANEL_LINE;
  ctx.strokeRect(16.5, VIEW_H - 39.5, w, 26);
  ctx.fillStyle = run.systemsCharted >= SYSTEMS_TO_CHART ? '#8fd8a8' : INK;
  ctx.fillText(text, 28, VIEW_H - 22);
}

function drawToasts(renderer, run) {
  const { ctx } = renderer;
  ctx.textAlign = 'center';
  run.toasts.forEach((t, i) => {
    const alpha = Math.min(1, t.life);
    const y = 66 + i * 34;
    ctx.globalAlpha = alpha;
    ctx.font = '700 15px "Segoe UI", Arial, sans-serif';
    const w = ctx.measureText(t.text).width + 28;
    ctx.fillStyle = t.kind === 'warn' ? 'rgba(80, 20, 10, 0.85)' : 'rgba(6, 18, 30, 0.85)';
    ctx.fillRect(VIEW_W / 2 - w / 2, y, w, 26);
    ctx.strokeStyle = t.kind === 'warn' ? RED : ACCENT;
    ctx.strokeRect(VIEW_W / 2 - w / 2 + 0.5, y + 0.5, w, 26);
    ctx.fillStyle = t.kind === 'warn' ? '#ffb3a0' : '#d9fff6';
    ctx.fillText(t.text, VIEW_W / 2, y + 18);
    ctx.globalAlpha = 1;
  });
}

// ---- Screens ----

function drawTitle(renderer, state) {
  const { ctx } = renderer;
  const { best } = state;
  ctx.fillStyle = 'rgba(2, 4, 12, 0.68)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = ACCENT;
  ctx.font = '700 15px "Segoe UI", Arial, sans-serif';
  ctx.fillText('A SURVEY OF THE UNKNOWN  •  ' + REGION_NAME.toUpperCase(), VIEW_W / 2, 150);
  ctx.fillStyle = '#f2f7ff';
  ctx.font = '700 72px "Segoe UI", Arial, sans-serif';
  ctx.fillText('STARLIGHT', VIEW_W / 2, 235);
  ctx.fillText('EXPEDITION', VIEW_W / 2, 310);
  ctx.fillStyle = DIM;
  ctx.font = '17px "Segoe UI", Arial, sans-serif';
  ctx.fillText('You are Captain of the survey vessel Kestrel. Seven systems wait, uncharted.', VIEW_W / 2, 350);
  ctx.fillText('Scan their beacon worlds, scoop Helium-3, dodge the belts — and bring the survey home.', VIEW_W / 2, 376);
  ctx.fillStyle = INK;
  ctx.font = '15px "Segoe UI", Arial, sans-serif';
  const lines = [
    'WASD / ARROW KEYS — thrust (your engine burns fuel; drift is free)',
    'MOUSE CLICK — set a nav target, the autopilot flies you there',
    'E — scan a nearby world (costs 2 fuel)    ⬡ — dock at a station to refuel',
    'P — pause      M — mute      R — restart',
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW_W / 2, 440 + i * 28));
  const blink = 0.6 + 0.4 * Math.sin(state.time * 3);
  ctx.globalAlpha = blink;
  ctx.fillStyle = AMBER;
  ctx.font = '700 22px "Segoe UI", Arial, sans-serif';
  ctx.fillText('▶  PRESS ENTER OR CLICK TO LAUNCH', VIEW_W / 2, 600);
  ctx.globalAlpha = 1;
  if (best > 0) {
    ctx.fillStyle = DIM;
    ctx.font = '14px "Segoe UI", Arial, sans-serif';
    ctx.fillText(`Best survey score: ${best}`, VIEW_W / 2, 640);
  }
  ctx.fillStyle = 'rgba(143, 163, 192, 0.8)';
  ctx.font = '12px "Segoe UI", Arial, sans-serif';
  ctx.fillText('An original game — no network, no downloads, everything drawn in code.', VIEW_W / 2, 760);
  void SHIP_NAME;
}

function drawPaused(renderer) {
  const { ctx } = renderer;
  ctx.fillStyle = 'rgba(2, 4, 12, 0.6)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = INK;
  ctx.font = '700 44px "Segoe UI", Arial, sans-serif';
  ctx.fillText('PAUSED', VIEW_W / 2, VIEW_H / 2 - 10);
  ctx.fillStyle = DIM;
  ctx.font = '16px "Segoe UI", Arial, sans-serif';
  ctx.fillText('Press P to resume — the Reach will wait.', VIEW_W / 2, VIEW_H / 2 + 28);
}

function drawGameOver(renderer, state) {
  const { ctx } = renderer;
  const { run } = state;
  ctx.fillStyle = 'rgba(20, 4, 6, 0.62)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = RED;
  ctx.font = '700 46px "Segoe UI", Arial, sans-serif';
  ctx.fillText('THE EXPEDITION ENDS', VIEW_W / 2, 300);
  ctx.fillStyle = INK;
  ctx.font = '18px "Segoe UI", Arial, sans-serif';
  ctx.fillText(run.overReason, VIEW_W / 2, 344);
  ctx.fillStyle = DIM;
  ctx.font = '16px "Segoe UI", Arial, sans-serif';
  ctx.fillText(`Systems charted ${run.systemsCharted}/${SYSTEMS_TO_CHART}   •   Salvage ${run.ship.salvage}   •   Relics ${run.ship.artifacts}/${ARTIFACTS_TOTAL}   •   Score ${run.score}`, VIEW_W / 2, 400);
  ctx.fillStyle = AMBER;
  ctx.font = '700 20px "Segoe UI", Arial, sans-serif';
  ctx.fillText('Press R to fly again', VIEW_W / 2, 460);
}

function drawVictory(renderer, state) {
  const { ctx } = renderer;
  const { run } = state;
  const s = run.winStats;
  ctx.fillStyle = 'rgba(2, 12, 10, 0.62)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = ACCENT;
  ctx.font = '700 48px "Segoe UI", Arial, sans-serif';
  ctx.fillText('THE REACH IS CHARTED', VIEW_W / 2, 260);
  ctx.fillStyle = INK;
  ctx.font = '18px "Segoe UI", Arial, sans-serif';
  ctx.fillText('Seven systems, one survey, filed at Meridian Gate. The Kestrel comes home.', VIEW_W / 2, 304);
  if (s) {
    ctx.fillStyle = '#f2f7ff';
    ctx.font = '700 26px "Segoe UI", Arial, sans-serif';
    ctx.fillText(`FINAL SCORE  ${s.score}`, VIEW_W / 2, 372);
    ctx.fillStyle = DIM;
    ctx.font = '16px "Segoe UI", Arial, sans-serif';
    const mm = String(Math.floor(s.time / 60)).padStart(2, '0');
    const ss = String(Math.floor(s.time % 60)).padStart(2, '0');
    ctx.fillText(`Salvage ${s.salvage}   •   Relics ${s.artifacts}/${ARTIFACTS_TOTAL}   •   Mission time T+${mm}:${ss}`, VIEW_W / 2, 410);
    ctx.fillText(`Fuel remaining ${s.fuelLeft} — homecoming bonus +${s.fuelBonus}`, VIEW_W / 2, 438);
  }
  ctx.fillStyle = AMBER;
  ctx.font = '700 20px "Segoe UI", Arial, sans-serif';
  ctx.fillText('Press R to chart it again', VIEW_W / 2, 500);
}

// ---- helpers ----

function onScreen(x, y, camera, margin) {
  return x > camera.x - margin && x < camera.x + VIEW_W + margin
    && y > camera.y - margin && y < camera.y + VIEW_H + margin;
}

function truncate(ctx, text, maxWidth) {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let t = text;
  while (t.length > 4 && ctx.measureText(t + '…').width > maxWidth) t = t.slice(0, -1);
  return t + '…';
}

function hexA(hex, alpha) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function shade(hex, amount) {
  const r = Math.max(0, Math.min(255, parseInt(hex.slice(1, 3), 16) + amount));
  const g = Math.max(0, Math.min(255, parseInt(hex.slice(3, 5), 16) + amount));
  const b = Math.max(0, Math.min(255, parseInt(hex.slice(5, 7), 16) + amount));
  return `rgb(${r}, ${g}, ${b})`;
}
