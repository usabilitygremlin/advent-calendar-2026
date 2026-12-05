// Countdown for timed exercises. The duration comes from the card's amount text
// ("30 s", "45 s pro Seite", "2 Min.", "2 min"); counted amounts ("10 Wdh.", "8 per leg") get no timer.
// "per side / per leg" amounts count down once; the user restarts for the other side.

/** Seconds for a timed amount, or null if the amount is a count. */
export function parseSeconds(amount) {
  const m = /^(\d+)\s*(s|min\.?)(?=$|[\s,])/i.exec(String(amount).trim());
  if (!m) return null;
  const n = Number(m[1]);
  if (!n) return null;
  return m[2].toLowerCase().startsWith('min') ? n * 60 : n;
}

/** 90 → "1:30", 5 → "0:05". */
export function formatTime(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/**
 * Countdown state without timers or DOM; `now()` gives milliseconds (injectable for tests).
 * state: 'idle' (never started) | 'running' | 'paused' | 'done' (reached 0).
 */
export function createCountdown(total, now = () => performance.now()) {
  if (!Number.isInteger(total) || total <= 0) throw new RangeError(`Countdown needs a positive whole number of seconds, got ${total}`);
  let left = total * 1000; // remaining ms while not running
  let endsAt = 0;
  let state = 'idle';
  const remainingMs = () => (state === 'running' ? Math.max(0, endsAt - now()) : left);
  return {
    total,
    get state() {
      if (state === 'running' && remainingMs() === 0) { state = 'done'; left = 0; }
      return state;
    },
    /** Seconds left, rounded up (shows 30 right after start, 0 only at the end). */
    get remaining() { this.state; return Math.ceil(remainingMs() / 1000); },
    start() { if (this.state === 'idle' || state === 'paused') { endsAt = now() + left; state = 'running'; } },
    pause() { if (this.state === 'running') { left = remainingMs(); state = 'paused'; } },
    /** Back to the full time and running. */
    restart() { left = total * 1000; endsAt = now() + left; state = 'running'; },
    /** Back to the full time, not running (e.g. when the card is left). */
    reset() { left = total * 1000; state = 'idle'; },
  };
}
