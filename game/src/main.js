// Starlight Expedition — boot and the one loop: input is read every frame,
// the run advances in fixed 1/60 s steps, and the renderer paints what is
// there. Screens: title, play, paused, game over, victory.
//
// ?seed=N fixes the map. ?shot=start|explore|scan|win (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.

import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createGalaxy, createRun } from './galaxy.js';
import {
  checkHomecoming, pushToast, stepEffects, stepShip,
} from './ship.js';
import { createLog, logEntry } from './log.js';
import {
  ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART, ACTION_SCAN,
  createInput, endFrameInput,
} from './input.js';
import {
  createAudio, playAlarm, playDiscovery, playDock, playPickup,
  setThrustHum,
} from './audio.js';
import {
  SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN,
  cameraFor, createRenderer, draw,
} from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const random = createRandom(seed);
const galaxy = createGalaxy(random);
let run = createRun(galaxy);
const log = createLog();
const renderer = createRenderer(canvas, random);
const input = createInput(canvas);
const audio = createAudio();

let screen = SCREEN_TITLE;
let time = 0;
let camera = cameraFor(run.ship);
let best = readBest();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off: the best score then lasts this visit only.
  }
}

function startGame() {
  run = createRun(galaxy);
  log.entries.length = 0;
  screen = SCREEN_PLAY;
  camera = cameraFor(run.ship);
  logEntry(log, 0, 'Launched from Meridian Gate — chart the seven beacon worlds.', 'find');
  pushToast(run, 'Chart the beacon world of each system — fly close, press E to scan.');
}

function restart() {
  // A fresh run on the same map: the Reach stays put, the Kestrel relaunches.
  const fresh = createRun(galaxy);
  run = fresh;
  log.entries.length = 0;
  screen = SCREEN_PLAY;
  camera = cameraFor(run.ship);
}

/** Turn a simulation event into a log line, a toast and a sound. */
function handleEvent(event) {
  switch (event.type) {
    case 'charted':
      logEntry(log, run.time, event.text, 'chart');
      pushToast(run, event.text);
      playDiscovery(audio);
      if (event.systemDone) {
        logEntry(log, run.time, `System ${event.systemName} charted — ${run.systemsCharted}/7 systems.`, 'chart');
      }
      break;
    case 'artifact':
      logEntry(log, run.time, event.text, 'relic');
      pushToast(run, event.text);
      playDiscovery(audio);
      break;
    case 'crystal':
      logEntry(log, run.time, event.text, 'find');
      playPickup(audio);
      break;
    case 'docked':
      logEntry(log, run.time, event.text, 'find');
      playDock(audio);
      break;
    case 'hit':
      playAlarm(audio);
      break;
    case 'over':
      if (run.score > best) { best = run.score; saveBest(best); }
      break;
    case 'win':
      logEntry(log, run.time, event.text, 'chart');
      if (run.score > best) { best = run.score; saveBest(best); }
      playDiscovery(audio);
      break;
    default:
      if (event.type === 'toast') pushToast(run, event.text, event.kind || 'info');
  }
}

function step(dt) {
  time += dt;
  if (screen !== SCREEN_PLAY) {
    // The title screen drifts slowly over Meridian so it never sits still.
    if (screen === SCREEN_TITLE) {
      camera.x = Math.max(0, Math.min(5600 - 1280, galaxy.systems[0].x - 640 + Math.sin(time * 0.05) * 120));
      camera.y = Math.max(0, Math.min(3800 - 800, galaxy.systems[0].y - 400 + Math.cos(time * 0.04) * 60));
    }
    stepEffects(run, dt);
    return;
  }
  run.time += dt;

  // Click: set the autopilot's nav target to the clicked point in the world.
  if (input.clicked) {
    run.navTarget = {
      x: camera.x + input.pointerX,
      y: camera.y + input.pointerY,
    };
  }
  if (input.pressed.has(ACTION_SCAN)) input.scanPressed = true;

  const events = stepShip(run, galaxy, input, dt);
  for (const event of events) handleEvent(event);
  const homeEvents = checkHomecoming(run, galaxy);
  if (homeEvents) for (const event of homeEvents) handleEvent(event);
  stepEffects(run, dt);
  setThrustHum(audio, run.ship.thrusting);

  // The camera chases the ship; screens follow the run.
  const target = cameraFor(run.ship);
  camera.x += (target.x - camera.x) * Math.min(1, dt * 5);
  camera.y += (target.y - camera.y) * Math.min(1, dt * 5);
  if (run.won) screen = SCREEN_WIN;
  else if (run.over) screen = SCREEN_OVER;
}

function frame(now) {
  const dt = Math.min(MAX_FRAME, (now - last) / 1000 || STEP);
  last = now;
  let remaining = dt;
  while (remaining > 0) {
    const slice = Math.min(STEP, remaining);
    step(slice);
    remaining -= slice;
  }
  draw(renderer, { galaxy, run, log, screen, best, muted: audio.muted, time, camera });
  if (input.pressed.has(ACTION_CONFIRM) && screen === SCREEN_TITLE) startGame();
  if (input.pressed.has(ACTION_PAUSE) && (screen === SCREEN_PLAY || screen === SCREEN_PAUSED)) {
    screen = screen === SCREEN_PLAY ? SCREEN_PAUSED : SCREEN_PLAY;
  }
  if (input.pressed.has(ACTION_MUTE)) {
    audio.muted = !audio.muted;
    if (audio.muted) setThrustHum(audio, false);
    pushToast(run, audio.muted ? 'Sound muted.' : 'Sound on.');
  }
  if (input.pressed.has(ACTION_RESTART) && (screen === SCREEN_OVER || screen === SCREEN_WIN || screen === SCREEN_PLAY)) {
    restart();
  }
  if (input.clicked && screen === SCREEN_TITLE) startGame();
  endFrameInput(input);
  requestAnimationFrame(frame);
}

let last = performance.now();

if (shot) {
  // Screenshot mode: stage the scene, paint it twice, signal readiness.
  const staged = stageShot(shot, galaxy, run, log);
  screen = staged.screen;
  if (staged.camera) camera = staged.camera;
  else camera = cameraFor(run.ship);
  run.time = run.time || 0;
  let painted = 0;
  function paint() {
    draw(renderer, { galaxy, run, log, screen, best, muted: true, time: time + painted, camera });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
} else {
  requestAnimationFrame(frame);
}
