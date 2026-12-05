// Calendar scene layout and status line (pure logic, ported from the prototype's
// slotPos, missedPos, layout and statusLine). Coordinates are in the scene's SVG
// units (viewBox 0 140 360 360).

import { LAST_DAY, phase, todayDoor, winState } from './dates.js';

export const GIFT = Object.freeze({ w: 36, h: 30 });
/** 23 slots on the sleigh, bottom row first. */
export const ROWS = Object.freeze([6, 5, 5, 4, 3]);
export const SLOTS = ROWS.reduce((a, b) => a + b, 0);
/** Where the sleigh drawing (img: viewBox 0 0 310 110) sits in the scene: its top-left corner. */
export const SLEIGH = Object.freeze({ x: 19, y: 280 });
/** The sleigh's flat loading deck in scene units: top edge and centre (deck spans x 40–262 of the drawing). */
const DECK_TOP = SLEIGH.y + 50;
const DECK_CX = SLEIGH.x + 151;
/** Gap between stacked presents (a row of 6 just fills the 222-unit deck). */
const GAP = 1;
/** Where today's present waits (top-left corner), right of the presents in the snow. */
export const TODAY_POS = Object.freeze([280, 420]);
/** Today's present (waiting, or done and waiting to be thrown) is drawn this much bigger. */
export const TODAY_SCALE = 1.5;
/** A finished present waits to be thrown here, always: really big, in the middle of the snow (top-left corner). */
export const READY_SCALE = 2.4;
export const READY_POS = Object.freeze([180 - (GIFT.w * READY_SCALE) / 2, 420 - (GIFT.h * READY_SCALE) / 2]);
/** Missed presents lie in the snow at 80 % size. */
export const MISSED_SCALE = 0.8;

/** Top-left corner of slot `i` (0 = first loaded) on the sleigh: stacked in a pyramid on the deck. */
export function slotPos(i) {
  if (!Number.isInteger(i) || i < 0 || i >= SLOTS) throw new RangeError(`Slot must be 0–${SLOTS - 1}, got ${i}`);
  let row = 0;
  let k = i;
  while (k >= ROWS[row]) { k -= ROWS[row]; row += 1; }
  const n = ROWS[row];
  const step = GIFT.w + GAP;
  return [DECK_CX - (n * step - GAP) / 2 + k * step, DECK_TOP - GIFT.h - row * (GIFT.h + GAP)];
}

/** Top-left corner of the `i`-th missed present in the snow: rows of 7, left of today's present. */
export function missedPos(i) {
  return [8 + (i % 7) * 35, 396 + Math.floor(i / 7) * 31];
}

/**
 * What the scene shows at `now` for `progress` ({ done: [...] } in loading order):
 * loaded days 1–23 (on the sleigh, in loading order), missed days 1–23 (in the snow, by day),
 * today's day if it waits (1–23 only; day 24 is the ride) and the position of each.
 */
export function sceneLayout(now, progress) {
  const loaded = progress.done.filter((d) => d !== LAST_DAY);
  const missed = [];
  for (let d = 1; d < LAST_DAY; d += 1) if (winState(d, now, progress) === 'missed') missed.push(d);
  const td = todayDoor(now);
  const today = td !== null && td !== LAST_DAY && winState(td, now, progress) === 'today' ? td : null;

  const pos = {};
  loaded.forEach((d, i) => { pos[d] = slotPos(i); });
  missed.forEach((d, i) => { pos[d] = missedPos(i); });
  if (today !== null) pos[today] = [...TODAY_POS];
  return { loaded, missed, today, pos };
}

/**
 * What a drag on the ready present does (prototype's endDrag). `dy` is in scene units
 * (negative = up), `vy` in scene units per ms. It can't fail: a tap throws, any upward
 * flick throws; only a small or downward drag snaps back.
 */
export function flick({ moved, dy, vy }) {
  if (!moved) return { throw: true, power: 0.3 };
  if (dy < -30 || vy < -0.35) return { throw: true, power: Math.min(1, Math.max(-vy, -dy / 120)) };
  return { throw: false, power: 0 };
}

/** Flight time in ms: 0.9 s for a gentle throw up to 1.2 s for a strong one. */
export function throwDuration(power) {
  return 900 + 300 * Math.min(1, Math.max(0, power));
}

/**
 * Today's state on the snow bank as { key, params }. On day 24 and after Christmas it is
 * line 1 (status24Open, status24Done, statusAfter); otherwise only its key picks the
 * headline (statusPre, statusOpen, statusReady, statusDone have no text of their own).
 * `pending` is the day whose present waits to be thrown (done moment), if any.
 */
export function statusLine(now, progress, pending = null) {
  const { done } = progress;
  const p = phase(now);
  if (p === 'pre') return { key: 'statusPre', params: {} };
  if (p === 'after') {
    return done.includes(LAST_DAY)
      ? { key: 'statusAfter', params: { count: done.filter((d) => d !== LAST_DAY).length } }
      : { key: 'status24Open', params: {} };
  }
  const today = todayDoor(now);
  if (pending === today) return { key: 'statusReady', params: { day: today } };
  if (today === LAST_DAY && !done.includes(LAST_DAY)) return { key: 'status24Open', params: {} };
  if (done.includes(today)) {
    return today === LAST_DAY ? { key: 'status24Done', params: {} } : { key: 'statusDone', params: { day: today } };
  }
  return { key: 'statusOpen', params: { day: today, count: done.length } };
}

/** Day 24 waits as the ride (Santa in front of the sleigh) on 24 Dec and, if missed, afterwards. */
export function rideOpen(now, progress) {
  const s = winState(LAST_DAY, now, progress);
  return s === 'today' || s === 'missed';
}

/**
 * What the snow bank shows:
 * - 'ride'   : day 24 waits; line 1 is the status ("Santa is here"), plus the "Tap to ride" button, no tagline
 * - 'after24': day 24 is done; line 1 is the status (Merry Christmas…), line 2 invites to repeat any workout
 * - 'normal' : one line, a headline that fits today's state
 */
export function snowbank(now, progress, pending = null) {
  const status = statusLine(now, progress, pending);
  if (rideOpen(now, progress)) return { kind: 'ride', status };
  if (progress.done.includes(LAST_DAY)) return { kind: 'after24', status };
  return { kind: 'normal', headline: { key: headlineKey(status.key, progress, pending) }, status };
}

// Line 1 of the normal snow bank. The tagline explains the idea, so it shows only on a
// first visit (before 1 Dec, or nothing done yet); after that, line 1 says what's next today.
const HEADLINES = { statusOpen: 'headlineOpen', statusReady: 'headlineReady', statusDone: 'headlineDone' };
function headlineKey(statusKey, progress, pending) {
  const firstVisit = statusKey === 'statusPre' || (progress.done.length === 0 && pending === null);
  if (firstVisit) return 'tagline';
  if (!HEADLINES[statusKey]) throw new Error(`No snow-bank headline for status "${statusKey}"`);
  return HEADLINES[statusKey];
}
