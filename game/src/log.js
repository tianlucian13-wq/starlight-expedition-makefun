// Starlight Expedition — the discovery log: every charted world, relic
// and find, stamped with mission time, kept newest-first for the HUD panel.

export function createLog() {
  return { entries: [] };
}

/** Stamp an entry with the mission clock, e.g. "T+02:14". */
export function logEntry(log, time, text, kind = 'find') {
  const total = Math.floor(time);
  const mm = String(Math.floor(total / 60)).padStart(2, '0');
  const ss = String(total % 60).padStart(2, '0');
  log.entries.unshift({ stamp: `T+${mm}:${ss}`, text, kind });
  if (log.entries.length > 40) log.entries.length = 40;
}

/** The newest entries, for the side panel. */
export function recentEntries(log, count = 6) {
  return log.entries.slice(0, count);
}
