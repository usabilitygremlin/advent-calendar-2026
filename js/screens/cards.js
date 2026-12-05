// The workout: one card per exercise, swipeable, with Next/Back buttons. Timed exercises
// ("30 s", "2 Min.") get a countdown (start, pause, restart; see js/timer.js).
// (ported from the prototype's renderCards, onTrackScroll, updateCta and goToCard).
// The last card's button is "Done for today": it saves the day and goes to the done moment
// (days 1–23) or the take-off (day 24). Leaving earlier doesn't mark the day done.

import { LAST_DAY } from '../dates.js';
import { icon } from '../icons.js';
import { createCountdown, formatTime, parseSeconds } from '../timer.js';
import { finishDay, readyToThrow, reducedMotion } from './calendar.js';

const MODE_ICON = { moderate: 'flame', recovery: 'leaf', day24: 'star' };

function cardsFor(app, day, mode) {
  const { content, i18n } = app;
  if (day === LAST_DAY) {
    const r = content.day24(i18n.lang);
    if (!r) throw new Error('No content for day 24 yet');
    return { name: r.name, cards: r.cards.map((c) => ({ title: c.name, story: c.story, amount: c.move, easier: c.easier, harder: c.harder, images: c.images })) };
  }
  const r = content.routine(day, mode, i18n.lang);
  if (!r) throw new Error(`No ${mode} routine for day ${day} yet`);
  return { name: r.name, cards: r.exercises.map((ex) => ({ title: ex.name, desc: ex.description, amount: ex.amount, secs: parseSeconds(ex.amount), images: ex.images })) };
}

/** view: { name: 'workout', day, mode } (mode is ignored for day 24). */
export function renderCards(root, view, app) {
  const { i18n } = app;
  const { day } = view;
  const mode = day === LAST_DAY ? 'day24' : view.mode;
  const { name, cards } = cardsFor(app, day, mode);
  const n = cards.length;
  let index = 0;
  const timers = cards.map((c) => (c.secs ? createCountdown(c.secs) : null));

  const badge = `<span class="fn-badge fn-badge--${mode}">${icon(MODE_ICON[mode])}${mode === 'day24' ? i18n.t('d24Badge') : i18n.t(mode)}</span>`;
  const html = cards.map((c, i) => {
    const imgs = c.images.length
      ? `<div class="img-area img-area--${mode} n${c.images.length}">${c.images.map((img) => `<div class="img-slot"><img src="${img.src}" alt="${img.alt}"></div>`).join('')}</div>` : '';
    const dots = cards.map((_, k) => `<span class="fn-dot${k <= i ? ' fn-dot--on' : ''}"></span>`).join('');
    return `<section class="card" aria-label="${i18n.t('of', { current: i + 1, total: n })}"${i ? ' aria-hidden="true"' : ''}>
        ${imgs}
        <h2 class="ex-name">${c.title}</h2>
        ${c.story ? `<p class="story">${c.story}</p>` : ''}
        ${mode === 'day24' ? '' : `<div class="amt-row"><p class="amt-box amt-box--${mode}">${c.amount}</p>${c.secs ? `
          <div class="timer timer--${mode}" role="group" aria-label="${i18n.t('timer')}">
            <span class="timer__time" role="timer">${formatTime(c.secs)}</span>
            <button class="timer__btn timer__toggle" data-act="timer"></button>
            <button class="timer__btn timer__restart" data-act="timer-restart" aria-label="${i18n.t('timerRestart')}" hidden>${icon('rotate-ccw')}</button>
          </div>` : ''}</div>`}
        ${c.desc ? `<p class="fn-desc">${c.desc}</p>` : ''}
        <div class="card-foot">${mode === 'day24' ? `<span class="amt amt--${mode}">${c.amount}</span>` : ''}
          <span class="fn-dots fn-dots--${mode}" aria-hidden="true">${dots}<span class="fn-meta">${i18n.t('of', { current: i + 1, total: n })}</span></span></div>
        ${c.easier ? `<div class="opts"><div><strong>${i18n.t('easier')}</strong>${c.easier}</div><div><strong>${i18n.t('harder')}</strong>${c.harder}</div></div>` : ''}
      </section>`;
  }).join('');

  root.innerHTML = `
    <div class="cards">
      <div class="card-top"><button class="fn-link card-top__back" data-act="back">${icon('arrow-left')}${i18n.t('day', { day })}</button>${badge}</div>
      <div class="track" tabindex="0" role="group" aria-label="${name}">${html}</div>
      <div class="card-cta">
        <button class="fn-btn fn-btn--secondary card-back" data-act="prev" aria-label="${i18n.t('prevCard')}">${icon('arrow-left')}</button>
        <button class="fn-btn fn-btn--${mode} fn-btn--block card-next" data-act="next"></button>
      </div>
      <p class="fn-sr-only" aria-live="polite"></p>
    </div>`;

  const track = root.querySelector('.track');
  const next = root.querySelector('.card-next');
  const prev = root.querySelector('.card-back');
  const live = root.querySelector('[aria-live]');

  // Countdown on card i: shows the time and sets the buttons for its state.
  let tick = null;
  function paintTimer(i) {
    const t = timers[i];
    const el = track.children[i].querySelector('.timer');
    const state = t.state;
    el.querySelector('.timer__time').textContent = formatTime(t.remaining);
    el.dataset.state = state;
    const toggle = el.querySelector('.timer__toggle');
    const running = state === 'running';
    toggle.innerHTML = icon(running ? 'pause' : state === 'done' ? 'rotate-ccw' : 'play');
    toggle.setAttribute('aria-label', i18n.t(running ? 'timerPause' : state === 'done' ? 'timerRestart' : 'timerStart'));
    el.querySelector('.timer__restart').hidden = state === 'idle' || state === 'done';
    return state;
  }
  function runTimer(i) {
    clearInterval(tick);
    tick = setInterval(() => {
      if (!track.isConnected) { clearInterval(tick); return; } // screen left
      if (paintTimer(i) === 'done') {
        clearInterval(tick);
        live.textContent = i18n.t('timerDone');
      }
    }, 200);
    paintTimer(i);
  }
  function timerAction(act) {
    const t = timers[index];
    if (!t) return;
    if (act === 'timer-restart' || t.state === 'done') t.restart();
    else if (t.state === 'running') t.pause();
    else t.start();
    if (t.state === 'running') runTimer(index);
    else { clearInterval(tick); paintTimer(index); }
  }
  // Leaving a card pauses its countdown.
  function pauseTimers() {
    clearInterval(tick);
    timers.forEach((t, i) => { if (t?.state === 'running') { t.pause(); paintTimer(i); } });
  }

  function update(announce) {
    pauseTimers();
    const last = index === n - 1;
    next.innerHTML = last ? `${icon('check')}${i18n.t('finish')}` : `${i18n.t('next')}${icon('arrow-right')}`;
    next.dataset.act = last ? 'finish' : 'next';
    const wasFocused = document.activeElement === prev;
    prev.disabled = index === 0;
    if (wasFocused && prev.disabled) next.focus({ preventScroll: true }); // don't drop focus on a disabled button
    // Only the current card is exposed to screen readers; the others are off screen.
    [...track.children].forEach((card, k) => card.toggleAttribute('aria-hidden', k !== index));
    if (announce) live.textContent = `${i18n.t('of', { current: index + 1, total: n })} · ${cards[index].title}`;
  }
  // Buttons and arrow keys set the card right away; the scroll only follows.
  function goTo(i) {
    const target = Math.max(0, Math.min(n - 1, i));
    if (target !== index) { index = target; update(true); }
    track.scrollTo({ left: target * track.clientWidth, behavior: reducedMotion() ? 'auto' : 'smooth' });
  }
  // The optional stretch after Moderate (view.after === 'moderate') goes back to its offer, not to the mode choice.
  const back = () => app.go(day === LAST_DAY ? { name: 'day24' }
    : view.after === 'moderate' ? { name: 'stretch', day, isNew: view.isNew }
      : { name: 'mode', day, pick: mode });

  // Swiping: the card that has snapped into view becomes current.
  let settle = null;
  track.addEventListener('scroll', () => {
    clearTimeout(settle);
    settle = setTimeout(() => {
      if (!track.isConnected || !track.clientWidth) return; // screen already left
      const i = Math.max(0, Math.min(n - 1, Math.round(track.scrollLeft / track.clientWidth)));
      if (i !== index) { index = i; update(true); }
    }, 80); // after smooth scrolling and snapping settle, so a button press isn't undone mid-way
  }, { passive: true });

  root.onclick = (e) => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'timer' || act === 'timer-restart') timerAction(act);
    if (act === 'back') back();
    if (act === 'prev') goTo(index - 1);
    if (act === 'next') goTo(index + 1);
    if (act === 'finish') {
      if (mode === 'moderate') {
        // Saved right away; then the offer to stretch with the day's Recovery routine.
        app.go({ name: 'stretch', day, isNew: app.storage.markDone(day, 'moderate') });
      } else if (view.after === 'moderate') {
        app.storage.markDone(day, 'both'); // the stretch is done too: two-colour present
        if (view.isNew) readyToThrow(app, day);
        app.go({ name: 'calendar', focusDay: day });
      } else {
        finishDay(app, day, mode === 'day24' ? undefined : mode);
        app.go(day === LAST_DAY ? { name: 'celebration' } : { name: 'calendar', focusDay: day });
      }
    }
  };
  root.onkeydown = (e) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); goTo(index + 1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); goTo(index - 1); }
    if (e.key === 'Escape') { e.preventDefault(); back(); }
  };

  timers.forEach((t, i) => t && paintTimer(i));
  update(false);
  track.focus({ preventScroll: true });
}

// Keep the current card in place when the window size changes.
globalThis.addEventListener?.('resize', () => {
  const track = document.querySelector('.cards .track');
  if (!track) return;
  const i = [...track.children].findIndex((c) => !c.hasAttribute('aria-hidden'));
  track.scrollLeft = Math.max(0, i) * track.clientWidth;
});
