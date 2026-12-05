// Calendar: the sleigh in the snow at night (ported from the prototype's renderCalendar,
// sleighHtml, giftSvg, firSvg, flakes, finishDay, throwGift, puffAt and the pointer
// handlers) and the day-24 ride (rideOpen branch of sleighHtml, bigSanta). The ⋯ menu is in menu.js.

import { LAST_DAY, daysUntilStart, phase } from '../dates.js';
import { GIFT, MISSED_SCALE, READY_POS, READY_SCALE, SLEIGH, TODAY_SCALE, flick, sceneLayout, snowbank, throwDuration } from '../scene.js';
import { icon } from '../icons.js';
import { santaBig, santaSmall } from '../santa.js';
import { handleMenuAction, menuHtml } from './menu.js';

export const reducedMotion = () => Boolean(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

export function flakes(n, o) {
  const r = Math.random;
  let out = '';
  for (let i = 0; i < n; i += 1) {
    const size = (o.min + r() * o.range).toFixed(1);
    out += `<div class="fn-flake" style="left:${(r() * 100).toFixed(1)}%;width:${size}px;height:${size}px;`
      + `opacity:${(o.op + r() * o.opRange).toFixed(2)};--dx:${((r() - 0.5) * 50).toFixed(0)}px;`
      + `animation-duration:${(o.dur + r() * o.durRange).toFixed(1)}s;animation-delay:-${(r() * 14).toFixed(1)}s"></div>`;
  }
  return out;
}

// Present colours: [box, ribbon]. Loaded and ready presents take the colour of the mode done that day.
const MODE_GIFT = {
  moderate: ['var(--elf-moderate)', 'var(--character-white)'],
  recovery: ['var(--elf-recovery)', 'var(--character-white)'],
  both: ['url(#gift-both)', 'var(--character-white)'], // left half orange, right half lavender (see GIFT_DEFS)
};
// The two-colour box: one gradient with a hard stop at 50 %, in the box's own coordinates.
const GIFT_DEFS = `<defs><linearGradient id="gift-both" x1="0" x2="1" y1="0" y2="0">
      <stop offset=".5" style="stop-color: var(--elf-moderate)"/><stop offset=".5" style="stop-color: var(--elf-recovery)"/></linearGradient></defs>`;
function giftColors(day, state, modes) {
  if (state === 'today') return ['var(--moonlight)', 'var(--ink-secondary)'];
  if (state === 'missed') return ['var(--window-missed)', 'var(--window-missed-frame)'];
  return MODE_GIFT[modes[day] || (day % 2 ? 'moderate' : 'recovery')];
}

function giftSvg(i18n, modes, day, x, y, state, rot = 0, s = 1) {
  const [c, r] = giftColors(day, state, modes);
  const w = GIFT.w * s;
  const h = GIFT.h * s;
  const ready = state === 'ready';
  const label = ready ? i18n.t('readyLabel', { day }) : `${i18n.t('day', { day })}, ${i18n.t(`state.${state}`)}`;
  const glow = state === 'today' || ready
    ? `<circle class="glow" cx="${x + w / 2}" cy="${y + h / 2}" r="${34 * Math.sqrt(s)}" fill="var(--moonlight)" opacity=".16"/>` : '';
  return `<g class="gift gift-${state}"${ready ? '' : ' data-act="open"'} data-day="${day}" role="button" tabindex="0" aria-label="${label}"${rot ? ` transform="rotate(${rot} ${x + w / 2} ${y + h / 2})"` : ''}>
      ${glow}<rect class="box" x="${x}" y="${y}" width="${w}" height="${h}" rx="3" fill="${c}"/>
      <rect x="${x + w / 2 - 3 * s}" y="${y}" width="${6 * s}" height="${h}" fill="${r}"/><rect x="${x}" y="${y + h * 0.42}" width="${w}" height="${4 * s}" fill="${r}"/>
      <path d="M${x + w / 2} ${y} q${-8 * s} ${-8 * s} ${-11 * s} ${-2 * s} q${4 * s} ${4 * s} ${11 * s} ${2 * s} q${8 * s} ${-8 * s} ${11 * s} ${-2 * s} q${-4 * s} ${4 * s} ${-11 * s} ${2 * s}" fill="${r}"/>
      <circle cx="${x + w - 8 * s}" cy="${y + h - 8 * s}" r="${7.5 * s}" fill="var(--character-white)"/>
      <text x="${x + w - 8 * s}" y="${y + h - 5 * s}" text-anchor="middle" font-family="Figtree, sans-serif" font-weight="800" font-size="${9 * s}" fill="var(--sky)">${day}</text></g>`;
}

function throwHint(i18n, x, y, s = 1) {
  // The arrow points up at the sleigh; the label goes under the present so it never covers the sleigh.
  const cx = x + (GIFT.w * s) / 2;
  return `<g class="throw-hint" aria-hidden="true"><path d="M${cx} ${y - 14} l0 -22 M${cx - 7} ${y - 29} l7 -7 l7 7" fill="none" stroke="var(--moonlight)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
      <text x="${cx}" text-anchor="middle" y="${y + GIFT.h * s + 18}" font-family="Figtree, sans-serif" font-weight="700" font-size="12" fill="var(--moonlight)" stroke="var(--sky)" stroke-width="4" stroke-linejoin="round" paint-order="stroke">${i18n.t('swipeHint')}</text></g>`;
}

const FIRS = [[20, 300, 96], [52, 300, 64], [334, 296, 104], [300, 300, 70]];
function firSvg(x, base, h) {
  // Trunk first, so the lowest branches overlap its top. It reaches down to the hill
  // (the ground curve M-200 330 Q180 296 560 330), so the tree stands on the snow.
  const tw = h * 0.09;
  const t = (x + 200) / 760;
  const ground = 330 - 68 * t * (1 - t);
  const top = base - h * 0.06;
  let out = `<rect x="${x - tw / 2}" y="${top}" width="${tw}" height="${ground - top}" fill="var(--scene-fir-trunk)"/>`;
  for (let i = 0; i < 3; i += 1) {
    const top = base - h + i * h * 0.26;
    const bot = base - h * 0.62 + i * h * 0.3;
    const ww = h * 0.55 * (0.55 + i * 0.25);
    out += `<path d="M${x} ${top} L${x + ww / 2} ${bot} L${x - ww / 2} ${bot} Z" fill="var(--scene-fir)"/>`;
  }
  return out;
}

// Scandinavian folk sleigh (img/sleigh.svg, viewBox 0 0 310 110), front to the right.
// Presents stack on its flat deck (y 50, x 40–262); see slotPos in scene.js.
const SLEIGH_BODY = 'M8 82 L8 22 Q8 10 20 10 L28 10 Q40 10 40 22 L40 50 L262 50 Q276 50 282 40 Q288 30 295 32 Q301 36 295 44 Q289 54 289 70 Q289 82 279 82 Z';
const LEAVES = [57, 83, 109, 135, 161, 187, 213, 239];
const FLOWERS = [70, 122, 174, 226];
const SLEIGH_RUNNERS = `<g fill="none" stroke="var(--sleigh-runner)" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">
        <path d="M12 104 L274 104 Q304 104 304 88 Q304 78 296 79"/><path d="M12 104 Q3 104 5 96"/><path d="M30 82 V104 M100 82 V104 M170 82 V104 M240 82 V104"/></g>`;
const SLEIGH_FRONT = `<path fill="var(--sleigh-red)" d="${SLEIGH_BODY}"/>
      <path fill="var(--sleigh-red-deep)" d="M8 75 L289 75 Q289 82 279 82 L8 82 Z"/>
      <path fill="none" stroke="var(--sleigh-red-deep)" stroke-width="2" d="M40 56 H286"/>
      <path fill="var(--sleigh-snow)" d="M8 22 Q8 10 20 10 L28 10 Q40 10 40 22 Q36 17 31 18 Q25 14 19 18 Q13 16 8 22 Z"/>
      <path fill="var(--sleigh-folk)" d="M24 44 C13 36 15 27 20 27 C22 27 24 29 24 31 C24 29 26 27 28 27 C33 27 35 36 24 44 Z"/>
      ${LEAVES.map((x) => `<ellipse cx="${x}" cy="66" rx="6" ry="2.2" fill="var(--sleigh-leaf)"/>`).join('')}
      ${FLOWERS.map((x) => `<circle cx="${x}" cy="66" r="4.5" fill="var(--sleigh-folk)"/><circle cx="${x}" cy="66" r="1.6" fill="var(--sleigh-flower)"/>`).join('')}`;
const sleighAt = (inner) => `<g transform="translate(${SLEIGH.x} ${SLEIGH.y})">${inner}</g>`;

/**
 * The scene. `opts.ride`: day 24 waits (big Santa next to the sleigh, sleigh pulses in brass and
 * is a button). `opts.takeoff`: Santa rides on the sleigh, no waiting presents.
 */
export function sleighSvg(i18n, L, modes, pending, opts = {}) {
  const { ride = false, takeoff = false } = opts;
  const pile = L.loaded
    .filter((d) => d !== pending?.day)
    .map((d) => giftSvg(i18n, modes, d, ...L.pos[d], 'done')).join('');
  let ground = L.missed.map((d, i) => {
    const [x, y] = L.pos[d];
    return `<g transform="translate(${x} ${y}) scale(${MISSED_SCALE}) translate(${-x} ${-y})">${giftSvg(i18n, modes, d, x, y, 'missed', i % 2 ? 4 : -4)}</g>`;
  }).join('');
  if (L.today !== null && !takeoff) ground += giftSvg(i18n, modes, L.today, ...L.pos[L.today], 'today', 0, TODAY_SCALE);
  if (pending && !takeoff) ground += giftSvg(i18n, modes, pending.day, ...pending.from, 'ready', 0, pending.scale) + throwHint(i18n, ...pending.from, pending.scale);
  const rideAttrs = ride ? ` data-act="ride" role="button" tabindex="0" aria-label="${i18n.t('rideLabel')}"` : '';
  let front = '';
  if (ride && !takeoff) front = `<g class="ride-santa" data-act="ride">${santaBig(262, 378, 46)}</g>`;
  return `<svg class="sl-svg" viewBox="0 140 360 360" preserveAspectRatio="xMidYMax meet" role="group" aria-label="${i18n.t('tagline')}">
      <!-- Ground: the hill continues along its slope past the viewBox so it fills wide screens. -->
      ${GIFT_DEFS}
      <path d="M-3000 580.5 L-200 330 Q180 296 560 330 L3360 580.5 L3360 700 L-3000 700 Z" fill="var(--track)"/>
      ${FIRS.map(([x, b, h]) => firSvg(x, b, h)).join('')}
      <g class="sl-ride${ride ? ' ride' : ''}"${rideAttrs}>
        ${ride ? sleighAt(`<path class="ride-glow" d="${SLEIGH_BODY}" fill="none" stroke="var(--brass)" stroke-width="10" stroke-linejoin="round" opacity=".6"/>`) : ''}
        ${takeoff ? santaSmall(294, 340, 0.62, true) : ''}
        ${sleighAt(SLEIGH_RUNNERS + SLEIGH_FRONT)}
        <g class="pile">${pile}</g>
      </g>
      <g class="ground${pending && !takeoff ? ' ground--dim' : ''}">${ground}</g>
      ${front}
      <g class="puff"></g>
    </svg>`;
}

function countdown(i18n, now) {
  const days = daysUntilStart(now);
  const line = days <= 1 ? i18n.t('preCountTomorrow') : i18n.t('preCount', { days });
  return `<div class="pre-note" role="status"><div class="pre-days">${days}</div>
      <div class="pre-title">${i18n.t('preTitle')}</div><div class="fn-meta">${line}</div></div>`;
}

/**
 * A workout is finished: the day counts as done right away (saved). If it's newly done
 * (days 1–23), its present waits big in the middle of the snow, in its mode colour, to be thrown onto the
 * sleigh (`app.pending`). Leaving the calendar drops `pending`; the present is loaded anyway.
 */
export function finishDay(app, day, mode) {
  const isNew = app.storage.markDone(day, day < LAST_DAY ? mode : undefined);
  app.pending = null;
  if (isNew && day < LAST_DAY) readyToThrow(app, day);
}

/** The present of `day` waits to be thrown when the calendar shows next (today's or a missed one: always big in the middle). */
export function readyToThrow(app, day) {
  app.pending = { day, from: [...READY_POS], scale: READY_SCALE };
}

function puffAt(root, cx, cy) {
  const puff = root.querySelector('.puff');
  if (!puff) return;
  for (let i = 0; i < 9; i += 1) {
    const ang = Math.PI * (1 + i / 8);
    const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    c.setAttribute('cx', cx); c.setAttribute('cy', cy); c.setAttribute('r', 3); c.setAttribute('fill', 'var(--ink)');
    puff.appendChild(c);
    c.animate([{ transform: 'translate(0,0)', opacity: 0.8 }, { transform: `translate(${Math.cos(ang) * 22}px, ${Math.sin(ang) * 12}px)`, opacity: 0 }],
      { duration: 600, easing: 'ease-out', fill: 'forwards' }).onfinish = () => c.remove();
  }
}

/** Throw the waiting present onto the sleigh. It always lands; a stronger flick only makes a higher arc. */
function throwGift(root, app, g, dx, dy, power) {
  if (!app.pending || g.dataset.thrown) return; // never double-load
  g.dataset.thrown = '1';
  const { day, from, scale } = app.pending;
  const to = sceneLayout(app.now(), { done: app.storage.done }).pos[day];
  const reduced = reducedMotion();
  let landed = false;
  const land = () => {
    if (landed) return;
    landed = true;
    if (app.pending?.day !== day || !g.isConnected) return; // left the calendar mid-flight: already loaded
    app.pending = null;
    app.go({ name: 'calendar', focusDay: day });
    if (reduced) return;
    puffAt(root, to[0] + GIFT.w / 2, to[1] + GIFT.h);
  };
  if (reduced) { land(); return; } // no flight: it appears on the sleigh

  root.querySelector('.throw-hint')?.remove();
  // Centre to centre: the present shrinks from `scale` to slot size on the way.
  const tx = to[0] + GIFT.w / 2 - (from[0] + (GIFT.w * scale) / 2);
  const ty = to[1] + GIFT.h / 2 - (from[1] + (GIFT.h * scale) / 2);
  const k = 1 / scale;
  const mid = (1 + k) / 2;
  const lift = 50 + 70 * Math.min(1, power);
  const duration = throwDuration(power);
  g.style.transformBox = 'fill-box';
  g.style.transformOrigin = 'center';
  const a = g.animate([
    { transform: `translate(${dx}px, ${dy}px) rotate(0deg) scale(1)` },
    { transform: `translate(${(dx + tx) * 0.5}px, ${Math.min(dy, ty) - lift}px) rotate(-18deg) scale(${mid})`, offset: 0.5 },
    { transform: `translate(${tx}px, ${ty - 6}px) rotate(4deg) scale(${k})`, offset: 0.86 },
    { transform: `translate(${tx}px, ${ty + 3}px) rotate(0deg) scale(${k})`, offset: 0.94 },
    { transform: `translate(${tx}px, ${ty}px) rotate(0deg) scale(${k})` },
  ], { duration, easing: 'cubic-bezier(.3,.1,.3,1)', fill: 'forwards' });
  a.onfinish = land;
  setTimeout(land, duration + 200); // safety net if onfinish doesn't fire (tab hidden etc.)
}

// Drag on the ready present (pointer events cover touch, pen and mouse).
let drag = null;

function bindThrow(root, app) {
  root.onpointerdown = (e) => {
    const g = e.target.closest?.('.gift-ready');
    if (!g) return;
    e.preventDefault();
    try { g.setPointerCapture(e.pointerId); } catch { /* lost or synthetic pointer: root listeners still track it */ }
    const k = 1 / g.ownerSVGElement.getScreenCTM().a; // screen px -> scene units
    drag = { g, x0: e.clientX, y0: e.clientY, k, dx: 0, dy: 0, moved: false, hist: [[performance.now(), 0]] };
  };
  root.onpointermove = (e) => {
    if (!drag) return;
    drag.dx = (e.clientX - drag.x0) * drag.k;
    drag.dy = (e.clientY - drag.y0) * drag.k;
    if (Math.hypot(drag.dx, drag.dy) > 4) drag.moved = true;
    drag.g.style.transform = `translate(${drag.dx}px, ${Math.min(drag.dy, 16)}px)`;
    drag.hist.push([performance.now(), drag.dy]);
    if (drag.hist.length > 6) drag.hist.shift();
  };
  const end = () => {
    if (!drag) return;
    const d = drag;
    drag = null;
    const [t0, y0] = d.hist[0];
    const [t1, y1] = d.hist[d.hist.length - 1];
    const vy = (y1 - y0) / Math.max(1, t1 - t0); // units per ms, negative = upwards
    const f = flick({ moved: d.moved, dy: d.dy, vy });
    if (f.throw) { throwGift(root, app, d.g, d.moved ? d.dx : 0, d.moved ? Math.min(d.dy, 16) : 0, f.power); return; }
    d.g.animate([{ transform: d.g.style.transform }, { transform: 'translate(0px, 0px)' }], { duration: 250, easing: 'ease-out' });
    d.g.style.transform = '';
  };
  root.onpointerup = end;
  root.onpointercancel = end;
}

/** The open menu is a modal dialog: Tab / Shift+Tab wrap around inside it. */
function keepFocusInMenu(root, e) {
  const items = [...root.querySelectorAll('.fn-menu button')].filter((b) => !b.disabled && b.offsetParent !== null);
  if (!items.length) return;
  const first = items[0];
  const last = items[items.length - 1];
  const inside = root.querySelector('.fn-menu').contains(document.activeElement);
  if (e.shiftKey && (document.activeElement === first || !inside)) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && (document.activeElement === last || !inside)) { e.preventDefault(); first.focus(); }
}

// Esc closes the menu wherever focus is (also on <body> after a tap on plain text).
let escape = null;
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && escape && document.querySelector('.fn-menu')) { e.preventDefault(); escape(); }
});

/**
 * Renders the calendar into `root`. Focus goes to `view.focus` (a selector, used by the menu),
 * else to the ready present (unless the menu is open), else to `view.focusDay`
 * (e.g. coming back from that present). `view.menu` / `view.section`: see menu.js.
 */
export function renderCalendar(root, view, app) {
  const { i18n, storage } = app;
  const now = app.now();
  const progress = { done: storage.done };
  const modes = storage.modes;
  const pending = app.pending ?? null;
  const L = sceneLayout(now, progress);
  const bank = snowbank(now, progress, pending?.day ?? null);
  // Normal days: one line, the headline. Day 24 and after Christmas: the status, then the ride button or the repeat hint.
  const status = () => i18n.t(bank.status.key, bank.status.params);
  let bankHtml;
  if (bank.kind === 'ride') {
    bankHtml = `<div class="fn-snowbank fn-snowbank--ride">
        <p class="fn-snowbank__tagline">${status()}</p>
        <button class="fn-btn fn-btn--day24" data-act="ride">${i18n.t('rideHint')}</button>
      </div>`;
  } else if (bank.kind === 'after24') {
    bankHtml = `<div class="fn-snowbank">
        <p class="fn-snowbank__tagline">${status()}</p>
        <p class="fn-snowbank__status">${i18n.t('repeatHint')}</p>
      </div>`;
  } else {
    bankHtml = `<div class="fn-snowbank">
        <p class="fn-snowbank__tagline">${i18n.t(bank.headline.key)}</p>
      </div>`;
  }

  root.innerHTML = `
    <div class="fn-scene cal">
      <div class="snowlayer" aria-hidden="true">${reducedMotion() ? '' : flakes(26, { min: 2, range: 3, op: 0.2, opRange: 0.3, dur: 7, durRange: 7 })}</div>
      ${sleighSvg(i18n, L, modes, pending, { ride: bank.kind === 'ride' })}
      ${phase(now) === 'pre' ? countdown(i18n, now) : ''}
      ${storage.available ? '' : `<div class="storage-note">${icon('info')}<span>${i18n.t('storageNote')}</span></div>`}
      <button class="fn-menu-btn" data-act="menu" aria-label="${i18n.t('menu')}" aria-haspopup="dialog"
        aria-expanded="${Boolean(view.menu)}"${view.menu ? ' aria-controls="menu"' : ''}>${icon('ellipsis')}</button>
      ${menuHtml(view, i18n)}
      ${bankHtml}
    </div>`;

  // Re-doing a done day starts the workout in the mode chosen before; Back leads to the mode choice.
  // A day done as 'both' opens the mode choice (there's no single workout to repeat).
  const open = (el) => {
    const day = Number(el.dataset.day);
    const m = modes[day];
    app.go(m && m !== 'both' ? { name: 'workout', day, mode: m } : { name: 'mode', day });
  };
  const ride = () => app.go({ name: 'day24' });
  root.onclick = (e) => {
    const el = e.target.closest('[data-act]');
    if (!el || handleMenuAction(el, view, app)) return;
    if (el.dataset.act === 'open') open(el);
    if (el.dataset.act === 'ride') ride();
  };
  escape = view.menu ? () => app.go({ name: 'calendar', focus: '.fn-menu-btn' }) : null;
  root.onkeydown = (e) => {
    if (e.key === 'Tab' && view.menu) { keepFocusInMenu(root, e); return; }
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const ready = e.target.closest?.('.gift-ready');
    // Native buttons handle Enter/Space themselves; only the SVG buttons need this.
    const el = ready || e.target.closest?.('g[data-act="open"], g[data-act="ride"]');
    if (!el) return;
    e.preventDefault();
    if (ready) throwGift(root, app, ready, 0, 0, 0.3);
    else if (el.dataset.act === 'ride') ride();
    else open(el);
  };
  bindThrow(root, app);

  const focus = (view.focus && root.querySelector(view.focus))
    || (!view.menu && root.querySelector('.gift-ready'))
    || (view.focusDay && root.querySelector(`.gift[data-day="${view.focusDay}"]`));
  focus?.focus({ preventScroll: true });
}
