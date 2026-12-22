'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { WatchEngine, helpers, PROPOSAL_MODES, SYNODIC_MONTH_DAYS, ALARM_SOUND_MS, PROPOSAL_SPIN_MS, PROPOSAL_INDEX_MS, PROPOSAL_SETTLE_MS } = require('../watch-engine.js');

const { wallMsFromDateParts, moonInfo, weekdayNumber } = helpers;

function makeProposal(parts, options) {
  let t = 2_000_000;
  const engine = new WatchEngine(Object.assign({
    now: () => t,
    firmware: 'proposal',
    clockMs: wallMsFromDateParts(parts)
  }, options || {}));
  return {
    engine,
    advance(ms) { t += ms; return engine.getDisplay(t); },
    now() { return t; }
  };
}

test('Proposal: official firmware is unchanged and keeps second-hand sleep', () => {
  const official = new WatchEngine({
    now: () => 1000,
    clockMs: wallMsFromDateParts({ year: 2026, month: 12, day: 21, hour: 10, minute: 8, second: 12 })
  });
  assert.equal(official.hold('D', 3).action, 'sleep-on');
  assert.equal(official.getDisplay(1500).sleep, true);
  assert.equal(official.getDisplay(1500).proposal, null);
});

test('Proposal: D hold 3 s cycles all seven modes in order and wraps; sleep is gone', () => {
  const { engine, advance } = makeProposal({ year: 2026, month: 12, day: 21, hour: 10, minute: 8, second: 30 });
  const seen = [engine.getDisplay().proposal.modeId];
  for (let i = 0; i < PROPOSAL_MODES.length; i++) {
    const t = engine._lastNow;
    const res = engine.hold('D', 3, t + 2000);
    assert.equal(res.action, 'cycle-seconds-mode');
    assert.equal(res.mode, (i % 7) + 2 > 7 ? 1 : i + 2);
    assert.equal(res.spin, true);
    engine.getDisplay(t + 4000);
    const d = engine.getDisplay(t + 4000);
    assert.equal(d.sleep, false);
    assert.equal(d.mode, 'timekeeping');
    assert.equal(d.proposal.modeTotal, 7);
    seen.push(d.proposal.modeId);
  }
  assert.deepEqual(seen, ['seconds', 'ampm', 'weekday', 'moon', 'battery', 'gmt', 'alarm', 'seconds']);
  assert.equal(engine.secondsMode, 1);
});

test('Proposal: mode change pauses on the number index before the live reading and locks other buttons', () => {
  const { engine, advance } = makeProposal({ year: 2026, month: 12, day: 21, hour: 10, minute: 8, second: 30 });
  const res = engine.hold('D', 3);
  assert.equal(res.action, 'cycle-seconds-mode');
  assert.equal(res.mode, 2);
  assert.equal(res.indexAngle, 60); // Mode 2 = 2 o'clock
  assert.equal(res.lockMs, PROPOSAL_SPIN_MS + PROPOSAL_INDEX_MS + PROPOSAL_SETTLE_MS);
  let d = advance(100);
  assert.equal(d.locked, true);
  assert.equal(d.proposal.reveal.active, true);
  assert.equal(d.proposal.reveal.phase, undefined);
  assert.equal(d.proposal.reveal.indexNumber, 2);
  assert.equal(d.hands.second, 60, 'hand shows Mode 2 index at 2 o\'clock, not AM yet');
  assert.equal(d.proposal.ampm, 'AM');
  assert.equal(engine.hold('D', 3).action, 'locked');
  assert.equal(engine.hold('A', 2).action, 'locked');
  assert.equal(engine.tap('A').action, 'locked');
  assert.equal(engine.tap('B').action, 'locked');
  d = advance(PROPOSAL_SPIN_MS + PROPOSAL_INDEX_MS - 200);
  assert.equal(d.proposal.reveal.active, true);
  assert.equal(d.hands.second, 60);
  d = advance(300);
  assert.equal(d.proposal.reveal.active, false);
  assert.equal(Math.round(d.hands.second), 0, 'after the pause the hand moves to the live AM position');
  d = advance(PROPOSAL_SETTLE_MS + 100);
  assert.equal(d.locked, false);
  assert.equal(engine.hold('D', 3).action, 'cycle-seconds-mode');
});

test('Proposal: AM/PM, Weekday and Moon phase hand positions', () => {
  const am = makeProposal({ year: 2026, month: 12, day: 21, hour: 10, minute: 8, second: 30 }, { secondsMode: 2 });
  let d = am.advance(0);
  assert.equal(d.proposal.ampm, 'AM');
  assert.equal(Math.round(d.hands.second), 0);
  d = am.advance(2 * 3600 * 1000); // 12:08 → PM
  assert.equal(d.proposal.ampm, 'PM');
  assert.equal(Math.round(d.hands.second), 180);

  // 21 December 2026 is a Monday
  const wd = makeProposal({ year: 2026, month: 12, day: 21, hour: 10, minute: 8, second: 30 }, { secondsMode: 3 });
  d = wd.advance(0);
  assert.equal(d.proposal.weekdayName, 'Monday');
  assert.equal(d.proposal.weekdayNumber, 1);
  assert.equal(Math.round(d.hands.second), 30);
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6].map(weekdayNumber), [0, 1, 2, 3, 4, 5, 6]);
  d = wd.advance(24 * 3600 * 1000);
  assert.equal(d.proposal.weekdayName, 'Tuesday');
  assert.equal(Math.round(d.hands.second), 60);
  const sun = makeProposal({ year: 2026, month: 12, day: 27, hour: 10, minute: 8, second: 30 }, { secondsMode: 3 });
  d = sun.advance(0);
  assert.equal(d.proposal.weekdayName, 'Sunday');
  assert.equal(d.proposal.weekdayNumber, 0);
  assert.equal(Math.round(d.hands.second), 0); // 12 o'clock
  const sat = makeProposal({ year: 2026, month: 12, day: 26, hour: 10, minute: 8, second: 30 }, { secondsMode: 3 });
  d = sat.advance(0);
  assert.equal(d.proposal.weekdayName, 'Saturday');
  assert.equal(d.proposal.weekdayNumber, 6);
  assert.equal(Math.round(d.hands.second), 180); // 6 o'clock

  const moon = makeProposal({ year: 2026, month: 12, day: 21, hour: 10, minute: 8, second: 30 }, { secondsMode: 4 });
  d = moon.advance(0);
  const expected = moonInfo(d.clockMs);
  assert.equal(d.proposal.moon.phaseName, expected.phaseName);
  assert.ok(Math.abs(d.hands.second - expected.angle) < 1e-6);
  assert.ok(Math.abs(d.proposal.moon.ageDays - expected.ageDays) < 1e-6);
  const nextAngle = moon.advance(24 * 3600 * 1000).hands.second;
  const dailyMove = ((nextAngle - expected.angle) + 360) % 360;
  assert.ok(dailyMove > 11 && dailyMove < 14, 'moon hand moves about 12.2° per day');
});

test('Proposal: battery gauge maps 12 = full (0°) to 6 = empty / replacement (180°)', () => {
  const run = makeProposal({ year: 2026, month: 12, day: 21, hour: 10, minute: 8, second: 30 }, { secondsMode: 5, batteryPercent: 100 });
  assert.equal(run.advance(0).proposal.modeId, 'battery');
  let d = run.advance(0);
  assert.equal(d.proposal.battery.percent, 100);
  assert.equal(d.proposal.battery.label, 'Full');
  assert.equal(d.hands.second, 0);
  run.engine.setBatteryPercent(75);
  d = run.advance(1);
  assert.equal(d.hands.second, 45);
  run.engine.setBatteryPercent(50);
  d = run.advance(1);
  assert.equal(d.hands.second, 90);
  run.engine.setBatteryPercent(25);
  d = run.advance(1);
  assert.equal(d.hands.second, 135);
  run.engine.setBatteryPercent(0);
  d = run.advance(1);
  assert.equal(d.hands.second, 180);
  assert.equal(d.proposal.battery.label, 'Needs replacement');
  run.engine.drainBattery(25);
  assert.equal(run.engine.batteryPercent, 0);
});

test('Proposal: GMT display and tap-A setting flow use the 24-hour scale and existing grammar', () => {
  const { engine, advance } = makeProposal(
    { year: 2026, month: 12, day: 21, hour: 10, minute: 8, second: 30 },
    { secondsMode: 6, gmtOffset: 0 }
  );
  let d = advance(0);
  assert.equal(d.proposal.modeId, 'gmt');
  assert.equal(d.proposal.gmtHour, 10);
  assert.equal(d.hands.second, 150);
  assert.equal(d.focus, 'proposalFocus');

  let res = engine.tap('A');
  assert.equal(res.action, 'enter-smart-setting');
  d = advance(10);
  assert.equal(d.mode, 'smart-setting');
  assert.equal(d.focus, 'proposalSet');
  assert.equal(d.wheel.center, '+0');
  for (let i = 0; i < 5; i++) engine.tap('D');
  d = advance(10);
  assert.equal(d.proposal.smartSetting.draft.offset, 5);
  assert.equal(d.wheel.center, '+5');
  assert.equal(d.hands.second, 15 * 15);
  assert.equal(engine.tap('C').ok, false);
  res = engine.tap('A');
  assert.equal(res.action, 'finish-smart-setting');
  assert.equal(res.kind, 'gmt');
  d = advance(10);
  assert.equal(d.mode, 'timekeeping');
  assert.equal(engine.gmtOffset, 5);
  assert.equal(d.proposal.gmtHour, 15);
  assert.equal(d.hands.second, 225);

  // Cancel without saving
  engine.tap('A');
  advance(10);
  engine.tap('D');
  engine.hold('C', 1);
  d = advance(10);
  assert.equal(d.mode, 'timekeeping');
  assert.equal(engine.gmtOffset, 5);

  // Wrap range −12 … +14
  engine.secondsMode = 6;
  engine.tap('A');
  for (let i = 0; i < 10; i++) engine.tap('D'); // +5 → +14, then wraps to −12
  d = advance(5);
  assert.equal(d.proposal.smartSetting.draft.offset, -12);
});

test('Proposal: Alarm setup (hour → minute → on/off), normal display and audible alarm state', () => {
  const { engine, advance } = makeProposal(
    { year: 2026, month: 12, day: 21, hour: 6, minute: 58, second: 0 },
    { secondsMode: 7, alarm: { hour: 6, minute: 58, enabled: false } }
  );
  let d = advance(0);
  assert.equal(d.wheel.center, 'OFF');
  assert.equal(d.hands.second, 6 * 15);
  assert.equal(engine.tap('A').action, 'enter-smart-setting');
  engine.tap('D'); // hour 6 → 7
  engine.tap('C'); // minute

  engine.tap('D');
  engine.tap('D'); // 58 → 59 → 0
  engine.tap('C'); // on/off
  d = advance(5);
  assert.equal(d.proposal.smartSetting.phase, 'enabled');
  assert.equal(d.wheel.center, 'OFF');
  engine.tap('D'); // enable
  d = advance(5);
  assert.equal(d.wheel.center, 'ON');
  assert.equal(engine.tap('C').ok, false);
  const res = engine.tap('A');
  assert.equal(res.action, 'finish-smart-setting');
  d = advance(10);
  assert.deepEqual(engine.alarm, { hour: 7, minute: 0, enabled: true });
  assert.equal(d.mode, 'timekeeping');
  assert.equal(d.proposal.alarm.enabled, true);
  assert.equal(d.wheel.kind, 'smart-field');
  assert.equal(d.wheel.center, '00');
  assert.equal(d.hands.second, 7 * 15);

  const trig = engine.triggerAlarm(d.now);
  assert.equal(trig.action, 'alarm-sounding');
  d = advance(20);
  assert.equal(d.proposal.alarmSounding, true);
  assert.equal(d.wheel.center, '00', 'the dial keeps showing normal watch information');
  assert.equal(d.hands.second, 7 * 15, 'alarm does not move the seconds hand');
  assert.equal(d.lightOn, false, 'alarm does not light the LED');
  assert.equal(d.focus, 'proposalFocus');
  assert.equal(d.proposal.secondsMode, 7);
  assert.equal(d.proposal.alarmSoundMs, ALARM_SOUND_MS);

  // While sounding, B/C/D are blocked and A stops the buzzer.
  assert.equal(engine.tap('B').action, 'alarm-sounding');
  assert.equal(engine.tap('C').action, 'alarm-sounding');
  assert.equal(engine.tap('D').action, 'alarm-sounding');
  assert.equal(engine.hold('D', 3).action, 'alarm-sounding');
  d = advance(10);
  assert.equal(d.proposal.alarmSounding, true);
  const stop = engine.tap('A');
  assert.equal(stop.action, 'alarm-stop');
  d = advance(10);
  assert.equal(d.proposal.alarmSounding, false);
  assert.equal(d.wheel.center, '00');
  assert.equal(d.hands.second, 7 * 15);

  // Automatic trigger when the clock crosses the alarm minute; auto-stop after 20 s.
  const auto = makeProposal(
    { year: 2026, month: 12, day: 21, hour: 6, minute: 59, second: 50 },
    { secondsMode: 7, alarm: { hour: 7, minute: 0, enabled: true } }
  );
  auto.advance(5000);
  d = auto.advance(5000);
  assert.equal(d.proposal.alarmSounding, true);
  assert.equal(d.wheel.center, '00');
  assert.equal(d.hands.second, 7 * 15);
  d = auto.advance(ALARM_SOUND_MS + 100);
  assert.equal(d.proposal.alarmSounding, false);
});

test('Proposal: selected mode persists through Stopwatch and official setting; helpers advance time', () => {
  const { engine, advance } = makeProposal({ year: 2026, month: 12, day: 21, hour: 10, minute: 8, second: 30 });
  engine.hold('D', 3);
  advance(2700);
  engine.hold('D', 3);
  advance(2700);
  let d = advance(10);
  assert.equal(d.proposal.secondsMode, 3);
  assert.equal(engine.tap('C').action, 'enter-stopwatch');
  advance(1000);
  engine.tap('D');
  d = advance(2000);
  assert.equal(d.mode, 'stopwatch');
  assert.equal(d.hands.second, 12);
  engine.hold('C', 1);
  advance(500);
  d = advance(10);
  assert.equal(d.mode, 'timekeeping');
  assert.equal(d.proposal.secondsMode, 3, 'proposal mode returns after Stopwatch');

  // Official time setting from the proposal firmware
  engine.hold('A', 2);
  d = advance(20);
  assert.equal(d.mode, 'setting');
  engine.hold('C', 1);
  d = advance(20);
  assert.equal(d.mode, 'timekeeping');
  assert.equal(d.proposal.secondsMode, 3);

  // Simulation helpers
  engine.secondsMode = 2;
  const before = d.clock.hour;
  engine.advanceSimulatedTime(12 * 3600 * 1000);
  d = advance(5);
  assert.equal(d.clock.hour, (before + 12) % 24);
  assert.equal(Math.round(d.hands.second), d.proposal.ampm === 'AM' ? 0 : 180);
  engine.secondsMode = 3;
  const dayBefore = engine.getDisplay().proposal.weekdayNumber;
  engine.advanceSimulatedTime(24 * 3600 * 1000);
  d = advance(5);
  assert.equal(d.proposal.weekdayNumber, (dayBefore + 1) % 7);

  // Battery drain helper clamps
  engine.setBatteryPercent(20);
  engine.drainBattery(25);
  assert.equal(engine.batteryPercent, 0);
  assert.equal(SYNODIC_MONTH_DAYS.toFixed(3), '29.531');
});


test('Proposal: order places Battery before GMT and flags Modes 2–4 as battery-saving', () => {
  assert.deepEqual(PROPOSAL_MODES.map((m) => m.id), ['seconds', 'ampm', 'weekday', 'moon', 'battery', 'gmt', 'alarm']);
  assert.deepEqual(PROPOSAL_MODES.map((m) => !!m.saving), [false, true, true, true, false, false, false]);
  const run = makeProposal({ year: 2026, month: 12, day: 21, hour: 10, minute: 8, second: 30 }, { secondsMode: 2 });
  const p = run.advance(0).proposal;
  assert.equal(p.modeIndex, 2);
  assert.equal(p.saving, true);
  assert.equal(p.cadence, '2 steps a day');
});

test('Proposal: read-only Modes 1–5 reject A; GMT (6) and Alarm (7) are the only editable modes', () => {
  for (let mode = 1; mode <= 5; mode++) {
    const run = makeProposal(
      { year: 2026, month: 12, day: 21, hour: 10, minute: 8, second: 30 },
      { secondsMode: mode, gmtOffset: 2, alarm: { hour: 7, minute: 30, enabled: false } }
    );
    const res = run.engine.tap('A');
    assert.equal(res.ok, false, `mode ${mode} must not open setup`);
    assert.equal(run.engine.mode, 'timekeeping');
    assert.equal(run.advance(10).mode, 'timekeeping');
  }
  const gmt = makeProposal({ year: 2026, month: 12, day: 21, hour: 10, minute: 8, second: 30 }, { secondsMode: 6 });
  assert.equal(gmt.engine.tap('A').kind, 'gmt');
  assert.equal(gmt.advance(10).mode, 'smart-setting');
  const alarm = makeProposal({ year: 2026, month: 12, day: 21, hour: 10, minute: 8, second: 30 }, { secondsMode: 7 });
  assert.equal(alarm.engine.tap('A').kind, 'alarm');
  assert.equal(alarm.advance(10).mode, 'smart-setting');
});

test('Proposal: alarm sounds during setup; A stops sound without saving, next A saves', () => {
  const run = makeProposal(
    { year: 2026, month: 12, day: 21, hour: 6, minute: 59, second: 56 },
    { secondsMode: 7, alarm: { hour: 7, minute: 0, enabled: true } }
  );
  assert.equal(run.engine.tap('A').action, 'enter-smart-setting');
  let d = run.advance(5000); // crosses 07:00 while setup is open
  assert.equal(d.mode, 'smart-setting');
  assert.equal(d.proposal.alarmSounding, true, 'audible alarm fires even during setup');
  assert.equal(d.proposal.smartSetting.kind, 'alarm');
  const stop = run.engine.tap('A');
  assert.equal(stop.action, 'alarm-stop');
  d = run.advance(20);
  assert.equal(d.proposal.alarmSounding, false);
  assert.equal(d.mode, 'smart-setting', 'stopping the alarm did not save or close setup');
  assert.equal(run.engine.tap('A').action, 'finish-smart-setting');
  d = run.advance(20);
  assert.equal(d.mode, 'timekeeping');
  assert.equal(d.proposal.alarmSounding, false);
});

test('Proposal: while sounding, only A stops the alarm; it does not open setup or change mode', () => {
  const run = makeProposal(
    { year: 2026, month: 12, day: 21, hour: 7, minute: 0, second: 0 },
    { secondsMode: 7, alarm: { hour: 7, minute: 0, enabled: true } }
  );
  assert.equal(run.engine.triggerAlarm(run.now()).action, 'alarm-sounding');
  let d = run.advance(20);
  assert.equal(d.proposal.alarmSounding, true);
  assert.equal(run.engine.tap('B').action, 'alarm-sounding');
  assert.equal(run.engine.tap('C').action, 'alarm-sounding');
  assert.equal(run.engine.tap('D').action, 'alarm-sounding');
  assert.equal(run.engine.tap('A').action, 'alarm-stop');
  d = run.advance(20);
  assert.equal(d.mode, 'timekeeping', 'A stopped the alarm instead of opening setup');
  assert.equal(d.proposal.alarmSounding, false);
  assert.equal(run.engine.tap('A').action, 'enter-smart-setting');
});

test('Proposal: lunar phase is computed astronomically and matches known phase dates', () => {
  const near = (a, b, tol) => {
    const d = Math.abs(a - b) % 360;
    return Math.min(d, 360 - d) <= tol;
  };
  const cases = [
    ['2000-01-06 new moon epoch', Date.UTC(2000, 0, 6, 18, 14), 0, 'New moon'],
    ['2024-03-25 full moon', Date.UTC(2024, 2, 25, 7, 0), 180, 'Full moon'],
    ['2024-04-08 new moon', Date.UTC(2024, 3, 8, 18, 21), 0, 'New moon'],
    ['2024-04-15 first quarter', Date.UTC(2024, 3, 15, 19, 13), 90, 'First quarter']
  ];
  for (const [label, ms, expectedAngle, expectedName] of cases) {
    const info = helpers.moonInfo(ms);
    assert.ok(near(info.angle, expectedAngle, 1), `${label}: got ${info.angle.toFixed(2)}°`);
    assert.equal(info.phaseName, expectedName, label);
  }
  const demo = helpers.moonInfo(Date.UTC(2026, 11, 21, 10, 8, 30));
  assert.equal(demo.phaseName, 'Waxing gibbous');
  assert.ok(demo.angle > 141 && demo.angle < 145);
  assert.ok(demo.illumination >= 88 && demo.illumination <= 92);
  const nextDay = helpers.moonInfo(Date.UTC(2026, 11, 22, 10, 8, 30));
  const dailyMove = ((nextDay.angle - demo.angle) + 360) % 360;
  assert.ok(dailyMove > 10 && dailyMove < 14, 'true daily phase motion is about 12°');
});
