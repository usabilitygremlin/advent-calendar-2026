// After a Moderate workout: offer that day's Recovery routine as an optional stretch.
// "Yes" runs the Recovery cards and the day becomes 'both' (two-colour present);
// "Done" goes back to the calendar with the orange present. The day is already saved as Moderate.

import { icon } from '../icons.js';
import { readyToThrow } from './calendar.js';
import { fitArt } from './mode.js';

/** view: { name: 'stretch', day, isNew } (isNew: the Moderate workout just loaded this day for the first time) */
export function renderStretch(root, view, app) {
  const { i18n, content } = app;
  const { day, isNew } = view;
  const r = content.routine(day, 'recovery', i18n.lang);
  if (!r) throw new Error(`No Recovery routine for day ${day}`);

  root.innerHTML = `
    <div class="mode stretch">
      <div class="mode__body">
        <p class="fn-meta">${i18n.t('day', { day })} · ${i18n.formatDay(day)}</p>
        <h1 class="mode__title">${i18n.t('stretchTitle')}</h1>
        <div class="fn-tile mode-tile">
          <div class="mode-img"><div class="mode-art img-area--recovery"><img src="img/elves/recovery.svg" alt="${i18n.t('elfAlt.recovery')}"></div></div>
          <p class="stretch__q">${i18n.t('stretchQ')}</p>
          <p class="pick-routine pick-routine--recovery">${icon('leaf')}<b>${r.name}</b></p>
          <p class="fn-meta">${i18n.t('modeMeta', { mode: i18n.t('recovery'), count: r.exercises.length })}</p>
          <button class="fn-btn fn-btn--block fn-btn--recovery stretch__yes" data-act="stretch">${i18n.t('stretchYes')}</button>
          <button class="fn-link stretch__no" data-act="done">${i18n.t('stretchNo')}</button>
        </div>
      </div>
    </div>`;

  const done = () => {
    if (isNew) readyToThrow(app, day);
    app.go({ name: 'calendar', focusDay: day });
  };
  root.onclick = (e) => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'stretch') app.go({ name: 'workout', day, mode: 'recovery', after: 'moderate', isNew });
    if (act === 'done') done();
  };
  root.onkeydown = (e) => {
    if (e.key === 'Escape') { e.preventDefault(); done(); }
  };

  fitArt(root);
  root.querySelector('.stretch__yes').focus({ preventScroll: true });
}
