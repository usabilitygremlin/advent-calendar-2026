import { test } from 'node:test';
import assert from 'node:assert/strict';
import { slotPos, missedPos, sceneLayout, statusLine, flick, throwDuration, SLOTS, TODAY_POS, READY_POS, READY_SCALE, GIFT } from '../js/scene.js';

const at = (month, day, h = 12) => new Date(2026, month - 1, day, h, 0);
const progress = (done = []) => ({ done });

test('23 slots stacked in rows of 6–5–5–4–3 on the deck, centred, bottom row first', () => {
  assert.equal(SLOTS, 23);
  const rows = {};
  for (let i = 0; i < SLOTS; i += 1) {
    const [x, y] = slotPos(i);
    (rows[y] ||= []).push(x);
  }
  const ys = Object.keys(rows).map(Number).sort((a, b) => b - a);
  assert.deepEqual(ys.map((y) => rows[y].length), [6, 5, 5, 4, 3]);
  assert.deepEqual(ys, [300, 269, 238, 207, 176]); // bottom row sits on the deck (y = 330)
  for (const y of ys) {
    const xs = rows[y];
    assert.equal(xs[0] + (xs.at(-1) + 36) - 170 * 2, 0, `row at ${y} is centred on x = 170`);
  }
  assert.deepEqual(slotPos(0), [59.5, 300]);
  assert.equal(slotPos(5)[0] + 36, 280.5, 'a row of 6 fills the deck (x 59–281)');
  assert.throws(() => slotPos(23), RangeError);
});

test('the present to throw waits big, centred in the middle of the scene', () => {
  assert.ok(READY_SCALE >= 2);
  assert.equal(READY_POS[0] + (GIFT.w * READY_SCALE) / 2, 180);
});

test('missed presents: rows of 7', () => {
  assert.deepEqual(missedPos(0), [8, 396]);
  assert.deepEqual(missedPos(6), [218, 396]);
  assert.deepEqual(missedPos(7), [8, 427]);
});

test('pile fills in loading order: a late-loaded missed day goes on top, never into a gap', () => {
  const L = sceneLayout(at(12, 7), progress([1, 2, 4, 3]));
  assert.deepEqual(L.loaded, [1, 2, 4, 3]);
  assert.deepEqual(L.pos[3], slotPos(3));
  assert.deepEqual(L.missed, [5, 6]);
  assert.equal(L.today, 7);
  assert.deepEqual(L.pos[7], [...TODAY_POS]);
});

test('30 Nov: nothing on the sleigh, nothing missed, no present today', () => {
  const L = sceneLayout(at(11, 30, 23), progress());
  assert.deepEqual([L.loaded, L.missed, L.today], [[], [], null]);
});

test('today already done: no waiting present', () => {
  const L = sceneLayout(at(12, 7), progress([7]));
  assert.equal(L.today, null);
  assert.deepEqual(L.pos[7], slotPos(0));
});

test('day 24 is never a present: not today, not missed, not in the pile', () => {
  const dec24 = sceneLayout(at(12, 24), progress([24]));
  assert.equal(dec24.today, null);
  assert.deepEqual(dec24.loaded, []);
  const dec27 = sceneLayout(at(12, 27), progress([1, 2]));
  assert.equal(dec27.today, null);
  assert.equal(dec27.missed.length, 21);
  assert.ok(!dec27.missed.includes(24));
});

test('status line covers every prototype variant', () => {
  const s = (now, done, pending) => statusLine(now, progress(done), pending);
  assert.deepEqual(s(at(11, 30, 23)), { key: 'statusPre', params: {} });
  assert.deepEqual(s(at(12, 7), [1, 2]), { key: 'statusOpen', params: { day: 7, count: 2 } });
  assert.deepEqual(s(at(12, 7), [1, 7], 7), { key: 'statusReady', params: { day: 7 } });
  assert.deepEqual(s(at(12, 7), [1, 7]), { key: 'statusDone', params: { day: 7 } });
  assert.deepEqual(s(at(12, 24), [1]), { key: 'status24Open', params: {} });
  assert.deepEqual(s(at(12, 24), [1, 24]), { key: 'status24Done', params: {} });
  assert.deepEqual(s(at(12, 27), [1, 2]), { key: 'status24Open', params: {} });
  assert.deepEqual(s(at(12, 27), [1, 2, 24]), { key: 'statusAfter', params: { count: 2 } });
});

test('throwing never fails: a tap or any upward flick throws, only small/downward drags snap back', () => {
  assert.deepEqual(flick({ moved: false, dy: 0, vy: 0 }), { throw: true, power: 0.3 });
  assert.equal(flick({ moved: true, dy: -31, vy: 0 }).throw, true); // dragged up far enough
  assert.equal(flick({ moved: true, dy: -5, vy: -0.4 }).throw, true); // short but fast flick
  assert.equal(flick({ moved: true, dy: -20, vy: -0.1 }).throw, false); // small slow nudge
  assert.equal(flick({ moved: true, dy: 16, vy: 0.5 }).throw, false); // downward
  assert.equal(flick({ moved: true, dy: -400, vy: -5 }).power, 1); // capped
  assert.equal(flick({ moved: true, dy: -60, vy: -0.1 }).power, 0.5);
});

test('flight takes 0.9–1.2 s, stronger flicks fly longer', () => {
  assert.equal(throwDuration(0), 900);
  assert.equal(throwDuration(0.3), 990);
  assert.equal(throwDuration(1), 1200);
  assert.equal(throwDuration(7), 1200);
  assert.equal(throwDuration(-1), 900);
});

test('the ride is open on 24 Dec and stays open (missed) until day 24 is done', async () => {
  const { rideOpen } = await import('../js/scene.js');
  assert.equal(rideOpen(at(12, 23, 23), progress()), false);
  assert.equal(rideOpen(at(12, 24, 0), progress()), true);
  assert.equal(rideOpen(at(12, 27), progress([1, 2])), true); // Santa keeps waiting
  assert.equal(rideOpen(at(12, 24), progress([24])), false);
  assert.equal(rideOpen(at(12, 27), progress([24])), false);
});

test('snow bank: ride, after day 24 and normal', async () => {
  const { snowbank } = await import('../js/scene.js');
  assert.deepEqual(snowbank(at(12, 24), progress([1])), { kind: 'ride', status: { key: 'status24Open', params: {} } });
  assert.deepEqual(snowbank(at(12, 27), progress([1])), { kind: 'ride', status: { key: 'status24Open', params: {} } });
  assert.deepEqual(snowbank(at(12, 24), progress([1, 24])), { kind: 'after24', status: { key: 'status24Done', params: {} } });
  assert.deepEqual(snowbank(at(12, 27), progress([1, 24])), { kind: 'after24', status: { key: 'statusAfter', params: { count: 1 } } });
  assert.equal(snowbank(at(12, 7), progress([1])).kind, 'normal');
  assert.equal(snowbank(at(11, 30), progress()).kind, 'normal');
});

test('snow bank headline: tagline on a first visit, then what is next today', async () => {
  const { snowbank } = await import('../js/scene.js');
  const h = (now, done, pending = null) => snowbank(now, progress(done), pending).headline.key;
  assert.equal(h(at(11, 30), []), 'tagline', 'before 1 Dec');
  assert.equal(h(at(12, 5), []), 'tagline', 'nothing done yet');
  assert.equal(h(at(12, 5), [], 5), 'headlineReady', 'first workout just finished');
  assert.equal(h(at(12, 5), [1, 2]), 'headlineOpen', 'workout to do');
  assert.equal(h(at(12, 5), [1, 5], 5), 'headlineReady', 'present waits to be thrown');
  assert.equal(h(at(12, 5), [1, 5]), 'headlineDone', 'nothing more today');
  assert.equal(snowbank(at(12, 24), progress([1])).headline, undefined, 'day 24 keeps its own lines');
});
