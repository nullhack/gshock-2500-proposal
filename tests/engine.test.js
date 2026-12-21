'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { WatchEngine, STOPWATCH_MAX_MS, helpers } = require('../watch-engine.js');

const { wallMsFromDateParts } = helpers;

function makeEngine(parts, misalignment) {
  let t = 1_000_000;
  const engine = new WatchEngine({
    now: () => t,
    clockMs: wallMsFromDateParts(parts),
    misalignment
  });
  return {
    engine,
    advance(ms) { t += ms; return engine.getDisplay(t); },
    now() { return t; }
  };
}

test('C cycles between Timekeeping and idle Stopwatch; window shows ST briefly', () => {
  const { engine, advance } = makeEngine({ year: 2026, month: 12, day: 21, hour: 10, minute: 8, second: 30 });

  let res = engine.tap('C');
  assert.equal(res.action, 'enter-stopwatch');
  let d = advance(100);
  assert.equal(d.mode, 'stopwatch');
  assert.deepEqual([d.wheel.top, d.wheel.center, d.wheel.bottom], ['•', 'ST', '•']);

  d = advance(1400); // ST flash has elapsed, date returns while idle
  assert.equal(d.mode, 'stopwatch');
  assert.equal(d.wheel.kind, 'date');
  assert.equal(d.wheel.center, '21');

  res = engine.tap('C');
  assert.equal(res.action, 'enter-timekeeping');
  d = advance(50);
  assert.equal(d.mode, 'timekeeping');
  assert.equal(d.clock.second, 31);
  assert.equal(Math.round(d.hands.second), 31 * 6);
});

test('Stopwatch: D starts, stops, resumes; A resets only when stopped; 30-minute limit', () => {
  const { engine, advance } = makeEngine({ year: 2026, month: 12, day: 21, hour: 10, minute: 8, second: 0 });
  engine.tap('C');

  assert.equal(engine.tap('D').action, 'stopwatch-start');
  let d = advance(3200);
  assert.equal(d.stopwatch.running, true);
  assert.equal(d.stopwatch.seconds, 3);
  assert.equal(d.hands.second, 18);

  // A is ignored while running
  let res = engine.tap('A');
  assert.equal(res.ok, false);
  assert.equal(advance(10).stopwatch.started, true);

  // C tap is ignored while timing; hold C exits and resets
  assert.equal(engine.tap('C').ok, false);
  assert.equal(engine.tap('D').action, 'stopwatch-stop');
  d = advance(500);
  assert.equal(d.stopwatch.running, false);
  assert.equal(d.stopwatch.seconds, 3);
  assert.equal(d.hands.second, 18);

  assert.equal(engine.tap('D').action, 'stopwatch-resume');
  d = advance(1100);
  assert.equal(d.stopwatch.seconds, 4);
  assert.equal(engine.tap('D').action, 'stopwatch-stop');
  assert.equal(engine.tap('A').action, 'stopwatch-reset');
  d = advance(20);
  assert.equal(d.stopwatch.started, false);
  assert.equal(d.wheel.kind, 'date');

  // Start and push past the 30-minute range
  engine.tap('D');
  d = advance(STOPWATCH_MAX_MS + 5000);
  assert.equal(d.stopwatch.running, false);
  assert.equal(d.stopwatch.atMax, true);
  assert.equal(d.stopwatch.elapsedMs, STOPWATCH_MAX_MS);
  assert.equal(d.stopwatch.minutes, 30);
  assert.equal(d.stopwatch.seconds, 0);

  // Exit and reset with 1-second hold on C
  res = engine.hold('C', 1);
  assert.equal(res.action, 'stopwatch-exit-reset');
  d = advance(500);
  assert.equal(d.mode, 'timekeeping');
  assert.equal(engine.stopwatch.started, false);
  assert.equal(d.stopwatch, null);
});

test('Setting: hold A 2 s, 24-hour sweep, AM/PM flag at 0 s / 30 s, saved on A', () => {
  const { engine, advance } = makeEngine({ year: 2026, month: 12, day: 21, hour: 11, minute: 58, second: 30 });
  assert.equal(engine.hold('A', 2).action, 'enter-setting');

  let d = advance(100);
  assert.equal(d.mode, 'setting');
  assert.equal(d.phase, 'time');
  assert.equal(d.hands.second, 0); // 11:58 AM
  assert.equal(d.focus, 'setTime');

  engine.tap('D');
  d = advance(50);
  assert.equal(d.setting.draft.minuteOfDay, 11 * 60 + 59);
  assert.equal(d.hands.second, 0);

  engine.tap('D'); // 12:00 PM: seconds hand flips to 30 s (6 o'clock)
  d = advance(50);
  assert.equal(d.setting.draft.minuteOfDay, 12 * 60);
  assert.equal(d.hands.second, 180);
  assert.equal(d.hands.hour, 0);
  assert.equal(d.hands.minute, 0);

  engine.tap('B'); // back to 11:59 AM
  d = advance(50);
  assert.equal(d.hands.second, 0);
  engine.tap('D'); // 12:00 PM
  assert.equal(engine.tap('C').phase, 'yearTens');
  d = advance(10);
  assert.deepEqual([d.wheel.top, d.wheel.center, d.wheel.bottom], ['3', '2', '1']); // 2026 tens digit 2

  assert.equal(engine.tap('C').phase, 'yearOnes');
  assert.equal(engine.tap('C').phase, 'month');
  assert.equal(engine.tap('C').phase, 'day');
  assert.equal(engine.tap('C').ok, false); // day is the last field

  const res = engine.tap('A');
  assert.equal(res.action, 'finish-setting');
  d = advance(10);
  assert.equal(d.mode, 'timekeeping');
  assert.equal(d.clock.hour, 12);
  assert.equal(d.clock.minute, 0);
  assert.equal(d.clock.second, 0);
  assert.equal(d.clock.year, 2026);
  assert.equal(d.clock.month, 12);
  assert.equal(d.clock.day, 21);
});

test('Setting: B/D adjust year, month and day with wrapping and date clamping', () => {
  const { engine, advance } = makeEngine({ year: 2026, month: 12, day: 31, hour: 9, minute: 0, second: 0 });
  engine.hold('A', 2);
  engine.tap('C'); // year tens
  engine.tap('D'); // 2036
  let d = advance(10);
  assert.equal(d.setting.draft.year, 2036);
  engine.tap('C'); // year ones
  engine.tap('B'); // 2035
  engine.tap('B'); // 2034
  engine.tap('B'); // 2033 (not a leap year)
  d = advance(10);
  assert.equal(d.setting.draft.year, 2033);
  engine.tap('C'); // month
  engine.tap('D'); // January
  engine.tap('D'); // February 2033
  d = advance(10);
  assert.equal(d.setting.draft.month, 2);
  assert.equal(d.setting.draft.day, 28, '31 Dec clamps to 28 Feb in a non-leap year');
  engine.tap('C'); // day
  engine.tap('D'); // 28 -> 1
  d = advance(10);
  assert.equal(d.setting.draft.day, 1);
  engine.tap('B'); // 1 -> 28
  d = advance(10);
  assert.equal(d.setting.draft.day, 28);
  // A saves 28 February 2033
  engine.tap('A');
  d = advance(10);
  assert.equal(d.clock.year, 2033);
  assert.equal(d.clock.month, 2);
  assert.equal(d.clock.day, 28);
});

test('Setting: holding C for 1 second cancels without changing the clock', () => {
  const { engine, advance } = makeEngine({ year: 2026, month: 12, day: 21, hour: 11, minute: 58, second: 30 });
  engine.hold('A', 2);
  engine.tap('D');
  engine.tap('D'); // 12:00 PM draft
  const res = engine.hold('C', 1);
  assert.equal(res.action, 'cancel-to-timekeeping');
  const d = advance(10);
  assert.equal(d.mode, 'timekeeping');
  assert.equal(d.clock.hour, 11);
  assert.equal(d.clock.minute, 58);
});

test('Alignment: hold A 5 s, adjust targets with wrap-around, locks light during spin, A saves', () => {
  const { engine, advance } = makeEngine(
    { year: 2026, month: 12, day: 21, hour: 10, minute: 8, second: 30 },
    { second: 4, minutes: 3, day: 2 }
  );

  // From Timekeeping, a 5 s hold enters alignment. During the hand spin only C responds.
  assert.equal(engine.hold('A', 5).action, 'enter-aligning');
  let d = advance(100);
  assert.equal(d.mode, 'aligning');
  assert.equal(d.phase, 'second');
  assert.equal(engine.tap('B').action, 'locked', 'illumination/buttons other than C lock during the spin');
  assert.equal(engine.tap('C').phase, 'hands'); // C is always allowed

  // Fresh run for clean assertions
  const run = makeEngine(
    { year: 2026, month: 12, day: 21, hour: 10, minute: 8, second: 0 },
    { second: 4, minutes: 3, day: 2 }
  );
  run.engine.hold('A', 5);
  d = run.advance(1000);
  assert.deepEqual(d.aligning.offsets, { second: 4, minutes: 3, day: 2 });
  assert.equal(d.wheel.center, '•');
  assert.equal(d.hands.second, 24);

  // Roll forward 56 seconds (4 + 56 = 60) to reach 0 s
  for (let i = 0; i < 56; i++) run.engine.tap('D');
  d = run.advance(10);
  assert.equal(d.aligning.offsets.second, 0);
  assert.equal(d.aligning.aligned, false);
  assert.equal(d.hands.second, 0);

  run.engine.tap('C'); // hands
  for (let i = 0; i < 3; i++) run.engine.tap('B'); // 3 -> 0 minutes
  d = run.advance(10);
  assert.equal(d.aligning.offsets.minutes, 0);
  assert.equal(d.hands.hour, 0);
  assert.equal(d.hands.minute, 0);

  run.engine.tap('C'); // day
  // Day wheel has three stations: +2 and -1 are the same visual station.
  // Rolling D once from +2 (2 -> 3) centres HS.
  run.engine.tap('D');
  d = run.advance(10);
  assert.equal(d.wheel.center, 'HS');
  assert.deepEqual([d.wheel.top, d.wheel.center, d.wheel.bottom], ['•', 'HS', 'G']);
  assert.equal(d.aligning.aligned, true);

  const res = run.engine.tap('A');
  assert.equal(res.action, 'finish-aligning');
  assert.deepEqual(res.remaining, { second: false, hands: false, day: false });
  assert.equal(run.advance(10).mode, 'timekeeping');
});

test('Alignment: saving early reports the remaining offsets; B wraps the other way', () => {
  const { engine, advance } = makeEngine(
    { year: 2026, month: 12, day: 21, hour: 10, minute: 8, second: 0 },
    { second: 4, minutes: 3, day: 2 }
  );
  engine.hold('A', 5);
  advance(1000);
  engine.tap('C'); // skip the second hand
  engine.tap('B');
  engine.tap('B');
  engine.tap('B'); // hands aligned
  engine.tap('C'); // day
  engine.tap('B'); // 2 -> 1
  let d = advance(10);
  assert.equal(d.aligning.offsets.day, 1);
  engine.tap('B'); // 1 -> 0
  d = advance(10);
  assert.equal(d.aligning.offsets.day, 0);
  engine.tap('B'); // 0 -> -1, which is two clicks from centre
  d = advance(10);
  assert.equal(d.wheel.center, '•');
  assert.equal(d.aligning.offsets.day, 2);
  const res = engine.tap('A');
  assert.deepEqual(res.remaining, { second: true, hands: false, day: true });
  assert.equal(advance(10).mode, 'timekeeping');
});

test('Second-hand sleep: hold D 3 s in Timekeeping, persists across modes, cancelled by D', () => {
  const { engine, advance } = makeEngine({ year: 2026, month: 12, day: 21, hour: 10, minute: 8, second: 12 });
  assert.equal(engine.hold('D', 3).action, 'sleep-on');
  let d = advance(1500);
  assert.equal(d.mode, 'timekeeping');
  assert.equal(d.sleep, true);
  assert.equal(Math.round(d.hands.second), 180); // parked at 30 s
  assert.equal(d.clock.second, 13); // time still advances

  // Entering Stopwatch: second hand works normally for the stopwatch
  engine.tap('C');
  d = advance(400);
  assert.equal(d.mode, 'stopwatch');
  assert.equal(d.hands.second, 0);
  engine.tap('D'); // start
  d = advance(3000);
  assert.equal(d.stopwatch.running, true);
  engine.hold('C', 1); // exit + reset
  d = advance(600);
  assert.equal(d.mode, 'timekeeping');
  assert.equal(d.sleep, true, 'sleep remains set until cancelled with D in Timekeeping');
  assert.equal(Math.round(d.hands.second), 180);

  // D 3 s is ignored as a sleep toggle while in Stopwatch
  engine.tap('C');
  advance(1500);
  assert.equal(engine.hold('D', 3).action, 'stopwatch-start');
  engine.hold('C', 1);
  advance(500);

  // Cancel in Timekeeping: the hand follows the live seconds again
  assert.equal(engine.hold('D', 3).action, 'sleep-off');
  d = advance(100);
  assert.equal(d.sleep, false);
  assert.equal(d.hands.second, d.clock.second * 6);
});

test('LED light: B lights for ~1.5 s in Timekeeping and Stopwatch; locked during fast hands; adjusts in setting', () => {
  const { engine, advance } = makeEngine({ year: 2026, month: 12, day: 21, hour: 10, minute: 8, second: 0 });
  let res = engine.tap('B');
  assert.equal(res.action, 'light');
  let d = advance(500);
  assert.equal(d.lightOn, true);
  d = advance(1100);
  assert.equal(d.lightOn, false);

  engine.tap('C');
  assert.equal(engine.tap('B').action, 'light');
  assert.equal(advance(100).lightOn, true);

  // Back to Timekeeping via 1 s hold resets a running stopwatch and locks briefly
  engine.tap('D');
  advance(500);
  engine.hold('C', 1);
  advance(50);
  assert.equal(engine.tap('B').action, 'locked');
  d = advance(450);
  assert.equal(engine.tap('B').action, 'light');

  // Inside setting, B adjusts rather than lighting
  d = advance(1600); // let light expire and lock clear
  engine.hold('A', 2);
  const before = engine.getDisplay().setting.draft.minuteOfDay;
  res = engine.tap('B');
  assert.equal(res.action, 'adjust');
  d = advance(50);
  assert.equal(d.lightOn, false);
  assert.equal(d.setting.draft.minuteOfDay, before - 1);
});

test('Hand shift: B+C chord in Stopwatch; mode change restores hands; ignored in Timekeeping', () => {
  const { engine, advance } = makeEngine({ year: 2026, month: 12, day: 21, hour: 10, minute: 8, second: 0 });
  assert.equal(engine.toggleShift().ok, false);
  engine.tap('C');
  assert.equal(engine.toggleShift().action, 'shift-on');
  let d = advance(100);
  assert.equal(d.shifted, true);
  assert.equal(d.hands.hour, 312);
  assert.equal(d.hands.minute, 336);
  assert.equal(engine.toggleShift().action, 'shift-off');
  d = advance(100);
  assert.equal(d.shifted, false);

  engine.toggleShift(); // shift again, then leave via C while idle
  assert.equal(engine.tap('C').action, 'enter-timekeeping');
  d = advance(100);
  assert.equal(d.mode, 'timekeeping');
  assert.equal(d.shifted, false);
});

test('Fast hands: buttons other than C are ignored right after a stopwatch exit/reset', () => {
  const { engine } = makeEngine({ year: 2026, month: 12, day: 21, hour: 10, minute: 8, second: 0 });
  engine.tap('C');
  engine.tap('D');
  engine.hold('C', 1);
  assert.equal(engine.tap('A').action, 'locked');
  assert.equal(engine.tap('B').action, 'locked');
  assert.equal(engine.tap('D').action, 'locked');
  // C still responds (and is harmless in Timekeeping)
  assert.equal(engine.tap('C').action, 'enter-stopwatch');
});
