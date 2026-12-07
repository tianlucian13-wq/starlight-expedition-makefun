// Starlight Expedition — sound, synthesized live with WebAudio: no audio
// files, nothing fetched. Every call is guarded, so a browser without audio
// (or a headless screenshot run) simply stays silent.

export function createAudio() {
  const audio = { ctx: null, muted: false, thrustNodes: null };
  return audio;
}

function ensureContext(audio) {
  if (audio.ctx) return audio.ctx;
  try {
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    audio.ctx = new Ctor();
    return audio.ctx;
  } catch {
    return null;
  }
}

/** A short tone with an exponential decay. */
export function blip(audio, freq, seconds = 0.12, type = 'sine', gain = 0.08) {
  if (audio.muted) return;
  const ctx = ensureContext(audio);
  if (!ctx || ctx.state === 'suspended') return;
  try {
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    amp.gain.setValueAtTime(gain, ctx.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + seconds);
    osc.connect(amp);
    amp.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + seconds);
  } catch {
    // Audio is decoration; never let it break the game.
  }
}

export function playScanPing(audio) {
  blip(audio, 880, 0.18, 'sine', 0.07);
  setTimeout(() => blip(audio, 1320, 0.22, 'sine', 0.06), 90);
}

export function playDiscovery(audio) {
  [523, 659, 784, 1047].forEach((f, i) => {
    setTimeout(() => blip(audio, f, 0.25, 'triangle', 0.07), i * 90);
  });
}

export function playPickup(audio) {
  blip(audio, 660, 0.1, 'sine', 0.06);
  setTimeout(() => blip(audio, 990, 0.14, 'sine', 0.05), 70);
}

export function playAlarm(audio) {
  blip(audio, 180, 0.25, 'square', 0.05);
}

export function playDock(audio) {
  blip(audio, 392, 0.2, 'sine', 0.06);
  setTimeout(() => blip(audio, 523, 0.3, 'sine', 0.06), 120);
}

/** A soft engine hum while thrusting, started and stopped by the loop. */
export function setThrustHum(audio, on) {
  if (audio.muted) on = false;
  const ctx = ensureContext(audio);
  if (!ctx) return;
  try {
    if (on && !audio.thrustNodes) {
      const osc = ctx.createOscillator();
      const amp = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.value = 52;
      amp.gain.value = 0.018;
      osc.connect(amp);
      amp.connect(ctx.destination);
      osc.start();
      audio.thrustNodes = { osc, amp };
    } else if (!on && audio.thrustNodes) {
      audio.thrustNodes.osc.stop();
      audio.thrustNodes = null;
    }
  } catch {
    audio.thrustNodes = null;
  }
}
