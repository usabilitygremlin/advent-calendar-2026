import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseSeconds, formatTime, createCountdown } from '../js/timer.js';

test('timed amounts give seconds; counted amounts give null', () => {
  assert.equal(parseSeconds('30 s'), 30);
  assert.equal(parseSeconds('45 s pro Seite'), 45);
  assert.equal(parseSeconds('15 s per leg'), 15);
  assert.equal(parseSeconds('30 s, langsam'), 30);
  assert.equal(parseSeconds('2 Min.'), 120);
  assert.equal(parseSeconds('2 min'), 120);
  for (const a of ['10 Wdh.', '10 reps', '8 pro Bein', '5 each way per leg', 'je 10', '6 of each', '0 s', 'Squats']) {
    assert.equal(parseSeconds(a), null, a);
  }
});

test('every amount in the content is either a count or a time, the same in DE and EN', () => {
  const { days } = JSON.parse(readFileSync(new URL('../content/routines.json', import.meta.url)));
  let timed = 0;
  for (const [day, modes] of Object.entries(days)) {
    for (const [mode, r] of Object.entries(modes)) {
      for (const ex of r.exercises || []) {
        assert.equal(parseSeconds(ex.amount.de), parseSeconds(ex.amount.en), `day ${day} ${mode} ${ex.id}`);
        if (parseSeconds(ex.amount.de)) timed++;
      }
    }
  }
  assert.ok(timed > 0);
});

test('time is shown as m:ss', () => {
  assert.equal(formatTime(90), '1:30');
  assert.equal(formatTime(5), '0:05');
  assert.equal(formatTime(0), '0:00');
  assert.equal(formatTime(29.2), '0:30');
});

test('countdown starts, pauses, resumes, ends on 0 and restarts', () => {
  let t = 0;
  const c = createCountdown(30, () => t);
  assert.equal(c.state, 'idle');
  assert.equal(c.remaining, 30);
  c.start();
  t = 10_000;
  assert.equal(c.remaining, 20);
  c.pause();
  t = 50_000; // paused: time doesn't run
  assert.equal(c.state, 'paused');
  assert.equal(c.remaining, 20);
  c.start();
  t = 69_500;
  assert.equal(c.remaining, 1);
  t = 70_000;
  assert.equal(c.remaining, 0);
  assert.equal(c.state, 'done');
  c.start(); // no-op when done
  assert.equal(c.state, 'done');
  c.restart();
  assert.equal(c.state, 'running');
  assert.equal(c.remaining, 30);
  c.reset();
  assert.equal(c.state, 'idle');
  assert.equal(c.remaining, 30);
  assert.throws(() => createCountdown(0), RangeError);
});
