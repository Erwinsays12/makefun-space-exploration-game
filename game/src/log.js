// Astral Tide — the discovery log. Every scan, survey and event writes one line
// with the mission clock, so the log is the story of what was found.

export function createLog() {
  return { entries: [] };
}

// Add a line. timeSeconds is the mission clock; text is the discovery.
export function logLine(log, timeSeconds, text) {
  const mm = String(Math.floor(timeSeconds / 60)).padStart(2, '0');
  const ss = String(Math.floor(timeSeconds % 60)).padStart(2, '0');
  log.entries.push({ time: `${mm}:${ss}`, text });
  if (log.entries.length > 40) log.entries.shift();
}

// The last n lines, oldest first, for the HUD panel.
export function recentLog(log, n = 6) {
  return log.entries.slice(-n);
}
