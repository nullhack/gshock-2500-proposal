/*
 * G-SHOCK 2500 (Module 5757) — button & display state engine.
 * Pure logic, no DOM. Behaviour follows Casio's Module 5757 Operation Guide.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.WatchEngine = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const STOPWATCH_MAX_MS = 30 * 60 * 1000;
  const ST_MODE_FLASH_MS = 1300;
  const LIGHT_MS = 1500;

  const SETTING_ORDER = ['time', 'yearTens', 'yearOnes', 'month', 'day'];
  const ALIGN_ORDER = ['second', 'hands', 'day'];

  const SETTING_LABELS = {
    time: 'Hour & minute',
    yearTens: 'Year · tens',
    yearOnes: 'Year · ones',
    month: 'Month',
    day: 'Day'
  };

  const ALIGN_LABELS = {
    second: 'Second hand',
    hands: 'Hour & minute hands',
    day: 'Day indicator'
  };

  const DEFAULT_MISALIGNMENT = { second: 4, minutes: 3, day: 2 };

  /* ---------------------------------------------------------------- proposal
   * Unofficial firmware concept: a multi-purpose seconds hand. This branch is
   * opt-in (`firmware: 'proposal'`) so Module 5757 behaviour stays untouched.
   * ------------------------------------------------------------------------ */
  const PROPOSAL_MODES = [
    { id: 'seconds', name: 'Seconds', level: 'firmware', readOnly: true, saving: false, cadence: 'Ticks once per second' },
    { id: 'ampm', name: 'AM / PM', level: 'firmware', readOnly: true, saving: true, cadence: '2 steps a day' },
    { id: 'weekday', name: 'Weekday', level: 'firmware', readOnly: true, saving: true, cadence: '1 step a day' },
    { id: 'moon', name: 'Moon phase', level: 'firmware', readOnly: true, saving: true, cadence: 'About 2 ticks a day' },
    { id: 'battery', name: 'Battery', level: 'hardware', readOnly: true, saving: false, cadence: 'Static until level changes' },
    { id: 'gmt', name: 'GMT', level: 'extended', readOnly: false, saving: false, cadence: '1 step an hour' },
    { id: 'alarm', name: 'Alarm', level: 'hardware', readOnly: false, saving: false, cadence: 'Static until triggered' }
  ];
  const PROPOSAL_SPIN_MS = 900;
  const PROPOSAL_INDEX_MS = 1300;
  const PROPOSAL_SETTLE_MS = 350;
  const SMART_LABELS = {
    gmt: 'GMT offset',
    alarmHour: 'Alarm hour',
    alarmMinute: 'Alarm minute',
    alarmEnabled: 'Alarm on / off'
  };
  const ALARM_SOUND_MS = 20000;
  const SYNODIC_MONTH_DAYS = 29.530588853;
  const NEW_MOON_EPOCH_MS = Date.UTC(2000, 0, 6, 18, 14);
  const MOON_PHASE_NAMES = [
    'New moon', 'Waxing crescent', 'First quarter', 'Waxing gibbous',
    'Full moon', 'Waning gibbous', 'Last quarter', 'Waning crescent'
  ];
  const WEEKDAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  function signedOffset(n) {
    return (n >= 0 ? '+' : '') + n;
  }

  // Periodic terms for the Moon's geocentric ecliptic longitude (Meeus,
  // Astronomical Algorithms, Table 47.A). Columns: D, M, M', F multipliers
  // and the coefficient of sin(D·d + M·m + M'·m' + F·f) in 1e-6 degrees.
  const MOON_LONGITUDE_TERMS = [
    [0, 0, 1, 0, 6288774], [2, 0, -1, 0, 1274027], [2, 0, 0, 0, 658314],
    [0, 0, 2, 0, 213618], [0, 1, 0, 0, -185116], [0, 0, 0, 2, -114332],
    [2, 0, -2, 0, 58793], [2, -1, -1, 0, 57066], [2, 0, 1, 0, 53322],
    [2, -1, 0, 0, 45758], [0, 1, -1, 0, -40923], [1, 0, 0, 0, -34720],
    [0, 1, 1, 0, -30383], [2, 0, 0, -2, 15327], [0, 0, 1, 2, -12528],
    [0, 0, 1, -2, 10980], [4, 0, -1, 0, 10675], [0, 0, 3, 0, 10034],
    [4, 0, -2, 0, 8548], [2, 1, -1, 0, -7888], [2, 1, 0, 0, -6766],
    [1, 0, -1, 0, -5163], [1, 1, 0, 0, 4987], [2, -1, 1, 0, 4036],
    [2, 0, 2, 0, 3994], [4, 0, 0, 0, 3861], [2, 0, -3, 0, 3665],
    [0, 1, -2, 0, -2689], [2, 0, -1, 2, -2602], [2, -1, -2, 0, 2390],
    [1, 0, 1, 0, -2348], [2, -2, 0, 0, 2236], [0, 1, 2, 0, -2120],
    [0, 2, 0, 0, -2069], [2, -2, -1, 0, 2048], [2, 0, 1, -2, -1773],
    [2, 0, 0, 2, -1595], [4, -1, -1, 0, 1215], [0, 0, 2, 2, -1110],
    [3, 0, -1, 0, -892], [2, 1, 1, 0, -810], [4, -1, -2, 0, 759],
    [0, 2, -1, 0, -713], [2, 2, -1, 0, -700], [2, 1, -2, 0, 691],
    [2, -1, 0, -2, 596], [4, 0, 1, 0, 549], [0, 0, 4, 0, 537],
    [4, -1, 0, 0, 520], [1, 0, -2, 0, -487], [2, 1, 0, -2, -399],
    [0, 0, 2, -2, -381], [1, 1, 1, 0, 351], [3, 0, -2, 0, -340],
    [4, 0, -3, 0, 330], [2, -1, 2, 0, 327], [0, 2, 1, 0, -323],
    [1, 1, -1, 0, 299], [2, 0, 3, 0, 294]
  ];

  function sinDeg(deg) {
    return Math.sin((deg * Math.PI) / 180);
  }

  function moonPhaseAngle(clockMs) {
    // clockMs is a wall-clock timestamp; treat it as UTC for the astronomical
    // phase calculation (the phase hand has day-level resolution).
    const jd = clockMs / 86400000 + 2440587.5;
    const T = (jd - 2451545.0) / 36525;
    const T2 = T * T;
    const T3 = T2 * T;
    const T4 = T3 * T;

    // Sun apparent geocentric ecliptic longitude.
    const L0 = mod(280.46646 + 36000.76983 * T + 0.0003032 * T2, 360);
    const M = mod(357.52911 + 35999.05029 * T - 0.0001537 * T2, 360);
    const C = (1.914602 - 0.004817 * T - 0.000014 * T2) * sinDeg(M) +
      (0.019993 - 0.000101 * T) * sinDeg(2 * M) +
      0.000289 * sinDeg(3 * M);
    const omega = 125.04 - 1934.136 * T;
    const sunLongitude = L0 + C - 0.00569 - 0.00478 * sinDeg(omega);

    // Moon mean elements and periodic longitude sum.
    const Lp = mod(218.3164477 + 481267.88123421 * T - 0.0015786 * T2 + T3 / 538841 - T4 / 65194000, 360);
    const D = mod(297.8501921 + 445267.1114034 * T - 0.0018819 * T2 + T3 / 545868 - T4 / 113065000, 360);
    const Mp = mod(134.9633964 + 477198.8675055 * T + 0.0087414 * T2 + T3 / 69699 - T4 / 14712000, 360);
    const F = mod(93.2720950 + 483202.0175233 * T - 0.0036539 * T2 - T3 / 3526000 + T4 / 863310000, 360);
    const E = 1 - 0.002516 * T - 0.0000074 * T2;

    let sumL = 0;
    for (let i = 0; i < MOON_LONGITUDE_TERMS.length; i++) {
      const term = MOON_LONGITUDE_TERMS[i];
      const arg = term[0] * D + term[1] * M + term[2] * Mp + term[3] * F;
      const eFactor = term[1] === 0 ? 1 : Math.pow(E, Math.abs(term[1]));
      sumL += term[4] * eFactor * sinDeg(arg);
    }
    const A1 = mod(119.75 + 131.849 * T, 360);
    const A2 = mod(53.09 + 479264.29 * T, 360);
    const moonLongitude = Lp + sumL / 1e6 + 0.003958 * sinDeg(A1) + 0.001962 * sinDeg(Lp - F) + 0.000318 * sinDeg(A2);
    return mod(moonLongitude - sunLongitude, 360);
  }

  function moonInfo(clockMs) {
    const angle = moonPhaseAngle(clockMs);
    const phaseIndex = Math.round(angle / 45) % 8;
    return {
      // Equivalent age along the 29.53-day mean lunation, derived from the
      // computed phase angle (not a drift-prone counter from a fixed epoch).
      ageDays: (angle / 360) * SYNODIC_MONTH_DAYS,
      angle,
      phaseIndex,
      phaseName: MOON_PHASE_NAMES[phaseIndex],
      illumination: Math.round((1 - Math.cos((angle * Math.PI) / 180)) * 50)
    };
  }

  function weekdayNumber(weekday) {
    // Monday = 1 ... Sunday = 7 (ISO ordering).
    return ((weekday + 6) % 7) + 1;
  }

  function batteryInfo(percent) {
    const p = clamp(Math.round(percent), 0, 100);
    const angle = (1 - p / 100) * 180; // right half of the dial: 12 = full, 6 = empty
    const label = p >= 80 ? 'Full' : p >= 55 ? 'Good' : p >= 30 ? 'Low' : 'Needs replacement';
    return { percent: p, angle, label };
  }

  function modeWheel(neighbors) {
    return { kind: 'smart-field', top: neighbors.top, center: neighbors.center, bottom: neighbors.bottom };
  }

  function mod(n, m) {
    return ((n % m) + m) % m;
  }

  function clamp(n, lo, hi) {
    return Math.min(hi, Math.max(lo, n));
  }

  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function localWallMs(date) {
    return Date.UTC(
      date.getFullYear(),
      date.getMonth(),
      date.getDate(),
      date.getHours(),
      date.getMinutes(),
      date.getSeconds()
    );
  }

  function wallMsFromDateParts(p) {
    return Date.UTC(p.year, p.month - 1, p.day, p.hour || 0, p.minute || 0, p.second || 0);
  }

  function partsFromWallMs(ms) {
    const d = new Date(ms);
    return {
      year: d.getUTCFullYear(),
      month: d.getUTCMonth() + 1,
      day: d.getUTCDate(),
      weekday: d.getUTCDay(),
      hour: d.getUTCHours(),
      minute: d.getUTCMinutes(),
      second: d.getUTCSeconds()
    };
  }

  function daysInMonth(year, month) {
    return new Date(Date.UTC(year, month, 0)).getUTCDate();
  }

  function dateWheel(year, month, day) {
    return {
      kind: 'date',
      top: String(day === daysInMonth(year, month) ? 1 : day + 1),
      center: String(day),
      bottom: String(day === 1 ? daysInMonth(year, month) : day - 1)
    };
  }

  function alignWheel(offset) {
    const labels = ['•', 'HS', 'G'];
    const idx = 1 + offset;
    return {
      kind: 'align',
      top: labels[mod(idx - 1, 3)],
      center: labels[mod(idx, 3)],
      bottom: labels[mod(idx + 1, 3)]
    };
  }

  function fieldWheel(phase, draft) {
    let value, max, next, prev;
    const y = draft.year - 2000;
    switch (phase) {
      case 'yearTens':
        value = Math.floor(y / 10);
        max = 10;
        break;
      case 'yearOnes':
        value = y % 10;
        max = 10;
        break;
      case 'month':
        value = draft.month;
        max = 12;
        break;
      case 'day': {
        const dim = daysInMonth(draft.year, draft.month);
        value = draft.day;
        max = dim;
        break;
      }
      default:
        return dateWheel(draft.year, draft.month, draft.day);
    }
    if (phase === 'month') {
      next = value === 12 ? 1 : value + 1;
      prev = value === 1 ? 12 : value - 1;
    } else if (phase === 'day') {
      next = value === max ? 1 : value + 1;
      prev = value === 1 ? max : value - 1;
    } else {
      next = (value + 1) % max;
      prev = (value + max - 1) % max;
    }
    return { kind: 'field', top: String(next), center: String(value), bottom: String(prev) };
  }

  class WatchEngine {
    constructor(options) {
      options = options || {};
      this._now = typeof options.now === 'function' ? options.now : () => Date.now();
      this._defaultMisalignment = Object.assign({}, DEFAULT_MISALIGNMENT, options.misalignment || {});
      this.firmware = options.firmware === 'proposal' ? 'proposal' : 'official';
      this.reset(options);
    }

    /* ---------------------------------------------------------------- reset */

    reset(options) {
      options = options || {};
      if (options.firmware) this.firmware = options.firmware === 'proposal' ? 'proposal' : 'official';
      const now = this._now();
      this._lastNow = now;
      this.clockMs = options.clockMs != null ? options.clockMs : localWallMs(new Date(now));
      this.clockRunning = true;
      this.mode = 'timekeeping';
      this.phase = null;
      this.setting = null;
      this.aligning = null;
      this.smartSetting = null;
      this.misalignment = Object.assign({}, this._defaultMisalignment, options.misalignment || {});
      this.lastAlignmentResult = null;
      this.stopwatch = { running: false, started: false, baseMs: 0, startedAt: null, atMax: false };
      this.stopwatchModeEnteredAt = null;
      this.sleep = false;
      this.shifted = false;
      this.lightUntil = 0;
      this.fastHandsUntil = 0;
      // Proposal-only state
      this.secondsMode = clamp(Math.round(options.secondsMode || 1), 1, PROPOSAL_MODES.length);
      this.gmtOffset = clamp(Math.round(options.gmtOffset || 0), -12, 14);
      const alarmIn = options.alarm || {};
      this.alarm = {
        hour: mod(alarmIn.hour != null ? Math.round(alarmIn.hour) : 7, 24),
        minute: mod(alarmIn.minute != null ? Math.round(alarmIn.minute) : 30, 60),
        enabled: alarmIn.enabled != null ? !!alarmIn.enabled : false
      };
      this.batteryPercent = clamp(options.batteryPercent != null ? Math.round(options.batteryPercent) : 100, 0, 100);
      this.alarmSounding = null;
      this._alarmLastKey = null;
      this.modeReveal = null;
      return this;
    }

    /* --------------------------------------------------------------- timing */

    _sync(now) {
      if (now == null) now = this._now();
      if (now > this._lastNow) {
        const dt = now - this._lastNow;
        if (this.clockRunning) {
          const beforeKey = this._minuteKey(this.clockMs);
          this.clockMs += dt;
          this._checkAlarm(beforeKey, now);
        }
        this._lastNow = now;
      } else if (now < this._lastNow) {
        this._lastNow = now;
      }
      if (this.alarmSounding && now >= this.alarmSounding.until) this.alarmSounding = null;
      if (this.stopwatch.running) {
        const elapsed = this._elapsed(now);
        if (elapsed >= STOPWATCH_MAX_MS) {
          this.stopwatch.baseMs = STOPWATCH_MAX_MS;
          this.stopwatch.running = false;
          this.stopwatch.startedAt = null;
          this.stopwatch.atMax = true;
        }
      }
      return now;
    }

    _minuteKey(ms) {
      const p = partsFromWallMs(ms);
      return `${p.year}-${pad2(p.month)}-${pad2(p.day)}T${pad2(p.hour)}:${pad2(p.minute)}`;
    }

    _checkAlarm(previousKey, now) {
      if (this.firmware !== 'proposal') return;
      if (!this.alarm.enabled || this.alarmSounding) return;
      const key = this._minuteKey(this.clockMs);
      if (key === previousKey || key === this._alarmLastKey) return;
      const p = partsFromWallMs(this.clockMs);
      if (p.hour !== this.alarm.hour || p.minute !== this.alarm.minute) return;
      // The buzzer belongs to a hardware revision, so the alarm sounds in any
      // mode/screen; the dial keeps displaying the current watch state.
      this._alarmLastKey = key;
      this._startAlarmSounding(now);
    }

    _startAlarmSounding(now) {
      this.alarmSounding = { startedAt: now, until: now + ALARM_SOUND_MS };
    }

    _stopAlarmSounding() {
      if (!this.alarmSounding) return null;
      this.alarmSounding = null;
      return { ok: true, action: 'alarm-stop', stopped: true, message: 'Alarm stopped. Buzzer off.' };
    }

    triggerAlarm(now) {
      if (this.firmware !== 'proposal') return { ok: false, action: 'noop', message: 'Alarm simulation is only available in the proposal.' };
      now = this._sync(now);
      if (!this.alarm.enabled) return { ok: false, action: 'noop', message: 'Turn the alarm on and save it before testing.' };
      if (this.mode === 'setting' || this.mode === 'aligning' || this.mode === 'smart-setting') {
        return { ok: false, action: 'noop', message: 'Save and return to Timekeeping before testing the alarm sound.' };
      }
      if (!this.alarmSounding) this._startAlarmSounding(now);
      return { ok: true, action: 'alarm-sounding', message: 'Alarm sounding. Simulated piezo buzzer beeping — press A to stop.' };
    }

    /* Proposal simulator-only helpers; these are not watch controls. */
    advanceSimulatedTime(ms) {
      const now = this._sync();
      const beforeKey = this._minuteKey(this.clockMs);
      this.clockMs += Number(ms) || 0;
      this._checkAlarm(beforeKey, now);
      return this.getDisplay(now);
    }

    setBatteryPercent(percent) {
      this.batteryPercent = clamp(Math.round(percent), 0, 100);
      return this.getDisplay(this._sync());
    }

    drainBattery(step) {
      return this.setBatteryPercent(this.batteryPercent - (step != null ? step : 25));
    }

    _elapsed(now) {
      const sw = this.stopwatch;
      const runningPart = sw.running && sw.startedAt != null ? Math.max(0, now - sw.startedAt) : 0;
      return clamp(sw.baseMs + runningPart, 0, STOPWATCH_MAX_MS);
    }

    tick(now) {
      now = this._sync(now);
      return this.getDisplay(now);
    }

    _locked(now) {
      return now < this.fastHandsUntil;
    }

    /* -------------------------------------------------------------- actions */

    tap(button, now) {
      button = String(button).toUpperCase();
      now = this._sync(now);

      if (this.alarmSounding) {
        if (button === 'A') return this._stopAlarmSounding();
        return {
          ok: false,
          action: 'alarm-sounding',
          message: 'Alarm is sounding. Press A to stop the buzzer first.'
        };
      }

      if (this._locked(now) && button !== 'C') {
        return {
          ok: false,
          action: 'locked',
          message: 'The hands are moving fast. Wait a moment — only C works right now.'
        };
      }

      switch (this.mode) {
        case 'timekeeping':
          return this._tapTimekeeping(button, now);
        case 'stopwatch':
          return this._tapStopwatch(button, now);
        case 'setting':
          return this._tapSetting(button, now);
        case 'aligning':
          return this._tapAligning(button, now);
        case 'smart-setting':
          return this._tapSmartSetting(button, now);
        default:
          return { ok: false, action: 'noop' };
      }
    }

    hold(button, seconds, now) {
      button = String(button).toUpperCase();
      seconds = Number(seconds) || 0;
      now = this._sync(now);

      if (this.alarmSounding) {
        if (button === 'A') return this._stopAlarmSounding();
        return {
          ok: false,
          action: 'alarm-sounding',
          message: 'Alarm is sounding. Press A to stop the buzzer first.'
        };
      }

      if (this.firmware === 'proposal' && this._locked(now) && button !== 'C') {
        return {
          ok: false,
          action: 'locked',
          message: 'The seconds hand is showing the mode index. Wait a moment until it reaches the live reading.'
        };
      }

      if (button === 'C') {
        if (seconds < 1) return this.tap('C', now);
        return this._holdC(now);
      }

      if (button === 'A') {
        if (seconds < 2) return this.tap('A', now);
        if (this.mode === 'timekeeping') {
          if (seconds >= 5) return this._enterAligning(now);
          return this._enterSetting(now);
        }
        return this.tap('A', now);
      }

      if (button === 'D') {
        if (seconds >= 3 && this.mode === 'timekeeping') {
          if (this.firmware === 'proposal') {
            if (this._locked(now)) {
              return {
                ok: false,
                action: 'locked',
                message: 'The seconds hand is finishing its turn. Wait a moment, then hold D again.'
              };
            }
            const previousMode = this.secondsMode;
            this.secondsMode = (this.secondsMode % PROPOSAL_MODES.length) + 1;
            const indexUntil = now + PROPOSAL_SPIN_MS + PROPOSAL_INDEX_MS;
            const totalMs = PROPOSAL_SPIN_MS + PROPOSAL_INDEX_MS + PROPOSAL_SETTLE_MS;
            this.modeReveal = { mode: this.secondsMode, indexUntil };
            this.fastHandsUntil = now + totalMs;
            const mode = PROPOSAL_MODES[this.secondsMode - 1];
            return {
              ok: true,
              action: 'cycle-seconds-mode',
              mode: this.secondsMode,
              previousMode,
              modeId: mode.id,
              modeName: mode.name,
              total: PROPOSAL_MODES.length,
              indexAngle: this.secondsMode * 30,
              spin: true,
              revealMs: PROPOSAL_INDEX_MS,
              lockMs: totalMs,
              message: `Mode ${this.secondsMode} of ${PROPOSAL_MODES.length}: ${mode.name}. Hand at ${this.secondsMode} o’clock shows the mode — then it moves to the live reading.`
            };
          }
          this.sleep = !this.sleep;
          return {
            ok: true,
            action: this.sleep ? 'sleep-on' : 'sleep-off',
            message: this.sleep
              ? 'Second-hand sleep is on. The second hand parks at 30.'
              : 'Second-hand sleep is off. The second hand is running again.'
          };
        }
        return this.tap('D', now);
      }

      return this.tap(button, now);
    }

    toggleShift(now) {
      now = this._sync(now);
      if (this.mode !== 'stopwatch') {
        return {
          ok: false,
          action: 'noop',
          message: 'Hand shift only works in Stopwatch Mode. Hold B and press C there.'
        };
      }
      this.shifted = !this.shifted;
      return {
        ok: true,
        action: this.shifted ? 'shift-on' : 'shift-off',
        message: this.shifted
          ? 'Hands shifted clear of the display. Hold B and press C again to bring them back.'
          : 'Hands are back at their normal positions.'
      };
    }

    _tapTimekeeping(button, now) {
      if (button === 'C') {
        this.mode = 'stopwatch';
        this.phase = null;
        this.shifted = false;
        this.stopwatchModeEnteredAt = now;
        return { ok: true, action: 'enter-stopwatch' };
      }
      if (button === 'B') {
        this.lightUntil = now + LIGHT_MS;
        return { ok: true, action: 'light', until: this.lightUntil };
      }
      if (button === 'A') {
        if (this.firmware === 'proposal') {
          const modeId = PROPOSAL_MODES[this.secondsMode - 1].id;
          if (modeId === 'gmt' || modeId === 'alarm') return this._enterSmartSetting(now);
          return {
            ok: false,
            action: 'noop',
            message: 'This seconds-hand mode is read-only. Hold D for 3 seconds to choose an editable mode (GMT or Alarm).'
          };
        }
        return {
          ok: false,
          action: 'noop',
          message: 'In Timekeeping Mode, hold A for at least 2 seconds to set the time.'
        };
      }
      if (this.firmware === 'proposal') {
        return {
          ok: false,
          action: 'noop',
          message: 'In Timekeeping Mode, hold D for at least 3 seconds to cycle the seconds-hand mode.'
        };
      }
      return {
        ok: false,
        action: 'noop',
        message: 'In Timekeeping Mode, hold D for at least 3 seconds to switch second-hand sleep.'
      };
    }

    _enterSmartSetting(now) {
      const isGmt = PROPOSAL_MODES[this.secondsMode - 1].id === 'gmt';
      const kind = isGmt ? 'gmt' : 'alarm';
      const phase = isGmt ? 'offset' : 'hour';
      const draft = isGmt
        ? { offset: this.gmtOffset }
        : { hour: this.alarm.hour, minute: this.alarm.minute, enabled: this.alarm.enabled };
      this.mode = 'smart-setting';
      this.phase = phase;
      this.smartSetting = { kind, phase, draft };
      return { ok: true, action: 'enter-smart-setting', kind, phase };
    }

    _tapSmartSetting(button, now) {
      const s = this.smartSetting;
      if (!s) return { ok: false, action: 'noop' };
      if (button === 'B' || button === 'D') {
        const delta = button === 'D' ? 1 : -1;
        this._adjustSmartSetting(delta);
        return { ok: true, action: 'adjust', delta, phase: s.phase, kind: s.kind };
      }
      if (button === 'C') {
        if (s.kind === 'gmt') {
          return { ok: false, action: 'noop', message: 'Offset is the only GMT field. Press A to save.' };
        }
        const order = ['hour', 'minute', 'enabled'];
        const idx = order.indexOf(s.phase);
        if (idx >= order.length - 1) {
          return { ok: false, action: 'noop', message: 'On / off is the last alarm field. Press A to save.' };
        }
        s.phase = order[idx + 1];
        this.phase = s.phase;
        return { ok: true, action: 'next-phase', phase: s.phase, kind: s.kind };
      }
      // A saves
      if (s.kind === 'gmt') this.gmtOffset = s.draft.offset;
      else this.alarm = { hour: s.draft.hour, minute: s.draft.minute, enabled: s.draft.enabled };
      const kind = s.kind;
      this.mode = 'timekeeping';
      this.phase = null;
      this.smartSetting = null;
      return { ok: true, action: 'finish-smart-setting', kind };
    }

    _adjustSmartSetting(delta) {
      const s = this.smartSetting;
      if (s.kind === 'gmt') {
        // -12 ... +14 in one-hour steps
        const index = s.draft.offset + 12;
        s.draft.offset = mod(index + delta, 27) - 12;
        return;
      }
      if (s.phase === 'hour') s.draft.hour = mod(s.draft.hour + delta, 24);
      else if (s.phase === 'minute') s.draft.minute = mod(s.draft.minute + delta, 60);
      else s.draft.enabled = !s.draft.enabled;
    }

    _tapStopwatch(button, now) {
      const sw = this.stopwatch;
      if (button === 'C') {
        if (sw.running || sw.started) {
          return {
            ok: false,
            action: 'noop',
            message: 'Hold C for at least 1 second to exit and reset the stopwatch.'
          };
        }
        this.mode = 'timekeeping';
        this.phase = null;
        this.shifted = false;
        this.stopwatchModeEnteredAt = null;
        // Second-hand sleep is a Timekeeping power-saving state; it is only
        // cancelled by holding D for 3 seconds in Timekeeping Mode.
        return { ok: true, action: 'enter-timekeeping' };
      }
      if (button === 'B') {
        this.lightUntil = now + LIGHT_MS;
        return { ok: true, action: 'light', until: this.lightUntil };
      }
      if (button === 'D') {
        if (sw.running) {
          sw.baseMs = this._elapsed(now);
          sw.running = false;
          sw.startedAt = null;
          return { ok: true, action: 'stopwatch-stop', elapsedMs: sw.baseMs };
        }
        if (sw.baseMs >= STOPWATCH_MAX_MS) {
          sw.baseMs = 0;
          sw.atMax = false;
        }
        const wasStarted = sw.started && sw.baseMs > 0;
        sw.running = true;
        sw.started = true;
        sw.startedAt = now;
        return { ok: true, action: wasStarted ? 'stopwatch-resume' : 'stopwatch-start' };
      }
      // A
      if (!sw.started) {
        return { ok: false, action: 'noop', message: 'Press D to start the stopwatch first.' };
      }
      if (sw.running) {
        return { ok: false, action: 'noop', message: 'Stop the stopwatch with D first, then press A to reset it.' };
      }
      sw.baseMs = 0;
      sw.started = false;
      sw.atMax = false;
      return { ok: true, action: 'stopwatch-reset' };
    }

    _enterSetting(now) {
      const p = partsFromWallMs(this.clockMs);
      const draft = {
        year: p.year,
        month: p.month,
        day: p.day,
        minuteOfDay: p.hour * 60 + p.minute
      };
      this.setting = { phase: 'time', draft };
      this.phase = 'time';
      this.mode = 'setting';
      this.clockRunning = false;
      return { ok: true, action: 'enter-setting' };
    }

    _tapSetting(button, now) {
      if (button === 'B' || button === 'D') {
        const delta = button === 'D' ? 1 : -1;
        const phase = this._adjustSetting(delta);
        return { ok: true, action: 'adjust', delta, phase };
      }
      if (button === 'C') {
        const idx = SETTING_ORDER.indexOf(this.setting.phase);
        if (idx >= SETTING_ORDER.length - 1) {
          return { ok: false, action: 'noop', message: 'Day is the last setting. Press A to finish.' };
        }
        this.setting.phase = SETTING_ORDER[idx + 1];
        this.phase = this.setting.phase;
        return { ok: true, action: 'next-phase', phase: this.setting.phase };
      }
      // A finishes
      const draft = this.setting.draft;
      this.clockMs = wallMsFromDateParts({
        year: draft.year,
        month: draft.month,
        day: draft.day,
        hour: Math.floor(draft.minuteOfDay / 60),
        minute: draft.minuteOfDay % 60,
        second: 0
      });
      this.clockRunning = true;
      this.mode = 'timekeeping';
      this.phase = null;
      this.setting = null;
      return { ok: true, action: 'finish-setting' };
    }

    _adjustSetting(delta) {
      const s = this.setting;
      const d = s.draft;
      switch (s.phase) {
        case 'time':
          d.minuteOfDay = mod(d.minuteOfDay + delta, 1440);
          break;
        case 'yearTens': {
          const y = d.year - 2000;
          const tens = mod(Math.floor(y / 10) + delta, 10);
          const ones = y % 10;
          d.year = 2000 + tens * 10 + ones;
          d.day = Math.min(d.day, daysInMonth(d.year, d.month));
          break;
        }
        case 'yearOnes': {
          const y = d.year - 2000;
          const tens = Math.floor(y / 10);
          const ones = mod((y % 10) + delta, 10);
          d.year = 2000 + tens * 10 + ones;
          d.day = Math.min(d.day, daysInMonth(d.year, d.month));
          break;
        }
        case 'month': {
          d.month = mod(d.month - 1 + delta, 12) + 1;
          d.day = Math.min(d.day, daysInMonth(d.year, d.month));
          break;
        }
        case 'day': {
          const dim = daysInMonth(d.year, d.month);
          d.day = mod(d.day - 1 + delta, dim) + 1;
          break;
        }
      }
      return s.phase;
    }

    _enterAligning(now) {
      this.mode = 'aligning';
      this.phase = 'second';
      this.aligning = {
        phase: 'second',
        second: this.misalignment.second,
        minutes: this.misalignment.minutes,
        day: this.misalignment.day
      };
      this.setting = null;
      this.shifted = false;
      this.clockRunning = true;
      this.fastHandsUntil = now + 950;
      this.lastAlignmentResult = null;
      return { ok: true, action: 'enter-aligning', spin: true, lockMs: 950 };
    }

    _tapAligning(button, now) {
      const a = this.aligning;
      if (button === 'B' || button === 'D') {
        const delta = button === 'D' ? 1 : -1;
        // Real hands and wheels keep moving in either direction; alignment is
        // reached whenever they land back on their target marks.
        if (a.phase === 'second') a.second += delta;
        else if (a.phase === 'hands') a.minutes += delta;
        else a.day += delta;
        return { ok: true, action: 'adjust', delta, phase: a.phase };
      }
      if (button === 'C') {
        const idx = ALIGN_ORDER.indexOf(a.phase);
        if (idx >= ALIGN_ORDER.length - 1) {
          return { ok: false, action: 'noop', message: 'Day indicator is last. Press A to save.' };
        }
        a.phase = ALIGN_ORDER[idx + 1];
        this.phase = a.phase;
        return { ok: true, action: 'next-phase', phase: a.phase };
      }
      // A saves / exits
      const remaining = {
        second: mod(a.second, 60) !== 0,
        hands: mod(a.minutes, 720) !== 0,
        day: mod(a.day, 3) !== 0
      };
      this.lastAlignmentResult = { remaining, offsets: { second: a.second, minutes: a.minutes, day: a.day } };
      this.mode = 'timekeeping';
      this.phase = null;
      this.aligning = null;
      this.clockRunning = true;
      return { ok: true, action: 'finish-aligning', remaining };
    }

    _holdC(now) {
      if (this.mode === 'setting' || this.mode === 'aligning' || this.mode === 'smart-setting') {
        this.mode = 'timekeeping';
        this.phase = null;
        this.setting = null;
        this.aligning = null;
        this.smartSetting = null;
        this.clockRunning = true;
          return { ok: true, action: 'cancel-to-timekeeping', message: 'Returned to Timekeeping without saving.' };
      }
      if (this.mode === 'stopwatch') {
        const wasActive = this.stopwatch.running || this.stopwatch.started;
        const sw = this.stopwatch;
        sw.running = false;
        sw.started = false;
        sw.baseMs = 0;
        sw.startedAt = null;
        sw.atMax = false;
        this.mode = 'timekeeping';
        this.phase = null;
        this.shifted = false;
        this.stopwatchModeEnteredAt = null;
        if (wasActive) this.fastHandsUntil = now + 400;
        return {
          ok: true,
          action: 'stopwatch-exit-reset',
          message: wasActive ? 'Stopwatch stopped, reset to zero, and Timekeeping restored.' : 'Back in Timekeeping Mode.'
        };
      }
      return { ok: false, action: 'noop', message: 'You are already in Timekeeping Mode.' };
    }

    /* -------------------------------------------------------------- display */

    _baseHands(p) {
      // Minute hand uses 20-second jumps, as listed in the specifications.
      const jumps = Math.floor(p.second / 20) / 3;
      const minuteFloat = p.minute + jumps;
      return {
        hour: mod((p.hour % 12) * 30 + minuteFloat * 0.5, 360),
        minute: mod(minuteFloat * 6, 360)
      };
    }

    _draftParts() {
      const d = this.setting.draft;
      return {
        year: d.year,
        month: d.month,
        day: d.day,
        hour: Math.floor(d.minuteOfDay / 60),
        minute: d.minuteOfDay % 60,
        second: 0
      };
    }

    getDisplay(now) {
      now = this._sync(now);
      const clock = partsFromWallMs(this.clockMs);
      const secondInt = Math.floor(mod(this.clockMs, 60000) / 1000);
      const baseHands = this._baseHands(Object.assign({}, clock, { second: secondInt }));

      const soundingActive = this.firmware === 'proposal' && !!this.alarmSounding && now >= this.alarmSounding.startedAt && now < this.alarmSounding.until;
      const display = {
        now,
        mode: this.mode,
        phase: this.phase,
        sleep: this.sleep,
        shifted: this.shifted,
        lightOn: this.lightUntil > now,
        lightRemainingMs: Math.max(0, this.lightUntil - now),
        locked: this._locked(now),
        clock,
        clockMs: this.clockMs,
        hands: { hour: baseHands.hour, minute: baseHands.minute, second: secondInt * 6 },
        focus: 'none',
        wheel: dateWheel(clock.year, clock.month, clock.day),
        stopwatch: null,
        setting: null,
        aligning: null,
        proposal: null
      };

      if (this.mode === 'timekeeping') {
        if (this.sleep) display.hands.second = 30 * 6;
        if (this.stopwatch.atMax) {
          // kept for reference only; stopwatch values live on the stopwatch snapshot
        }
      } else if (this.mode === 'stopwatch') {
        const sw = this.stopwatch;
        const elapsed = this._elapsed(now);
        const totalSec = Math.floor(elapsed / 1000);
        const sec = totalSec % 60;
        const min = clamp(Math.floor(elapsed / 60000), 0, 30);
        display.hands.second = sw.started ? sec * 6 : 0;
        display.focus = 'stopwatch';
        display.stopwatch = {
          running: sw.running,
          started: sw.started,
          atMax: sw.atMax,
          elapsedMs: elapsed,
          totalSeconds: totalSec,
          minutes: min,
          seconds: sec
        };

        const showingModeName = !sw.started && now - this.stopwatchModeEnteredAt < ST_MODE_FLASH_MS;
        if (showingModeName) {
          display.wheel = { kind: 'mode', top: '•', center: 'ST', bottom: '•' };
        } else if (!sw.started) {
          display.wheel = dateWheel(clock.year, clock.month, clock.day);
        } else {
          display.wheel = {
            kind: 'minutes',
            top: min < 30 ? String(min + 1) : '•',
            center: String(min),
            bottom: min > 0 ? String(min - 1) : '•'
          };
        }
        if (this.shifted) {
          // Swing the two main hands up and left so the display is unobstructed.
          display.hands.hour = 312;
          display.hands.minute = 336;
        }
      } else if (this.mode === 'setting') {
        const d = this._draftParts();
        const draft = this.setting.draft;
        const minuteOfDay = draft.minuteOfDay;
        display.hands = {
          hour: mod((Math.floor(minuteOfDay / 60) % 12) * 30 + (minuteOfDay % 60) * 0.5, 360),
          minute: mod((minuteOfDay % 60) * 6, 360),
          second: minuteOfDay < 720 ? 0 : 180
        };
        display.focus = this.setting.phase === 'time' ? 'setTime' : 'setDate';
        display.wheel = fieldWheel(this.setting.phase, draft);
        display.setting = {
          phase: this.setting.phase,
          index: SETTING_ORDER.indexOf(this.setting.phase),
          total: SETTING_ORDER.length,
          label: SETTING_LABELS[this.setting.phase],
          draft
        };
        display.clock = {
          year: d.year,
          month: d.month,
          day: d.day,
          hour: d.hour,
          minute: d.minute,
          second: 0
        };
      } else if (this.mode === 'aligning') {
        const a = this.aligning;
        display.focus = a.phase === 'second' ? 'alignSecond' : a.phase === 'hands' ? 'alignHands' : 'alignDay';
        display.hands.second = mod(a.second, 60) * 6;
        if (a.phase !== 'second') {
          display.hands.hour = mod(a.minutes * 0.5, 360);
          display.hands.minute = mod(a.minutes * 6, 360);
        }
        display.wheel = alignWheel(a.day);
        // Show the shortest signed offset for the second hand and main hands.
        // The day wheel has three stations, so 0 is "centred" and 1 / 2 are the
        // number of remaining clicks in the forward direction.
        display.aligning = {
          phase: a.phase,
          index: ALIGN_ORDER.indexOf(a.phase),
          total: ALIGN_ORDER.length,
          label: ALIGN_LABELS[a.phase],
          offsets: {
            second: mod(a.second + 30, 60) - 30,
            minutes: mod(a.minutes + 360, 720) - 360,
            day: mod(a.day, 3)
          },
          rawOffsets: { second: a.second, minutes: a.minutes, day: a.day },
          aligned: mod(a.second, 60) === 0 && mod(a.minutes, 720) === 0 && mod(a.day, 3) === 0
        };
      }

      if (this.firmware === 'proposal') this._applyProposalDisplay(display, clock, now, soundingActive);
      return display;
    }

    _proposalSecondAngle(modeIndex, clock, clockMs) {
      switch (PROPOSAL_MODES[modeIndex - 1].id) {
        case 'seconds': return clock.second * 6;
        case 'ampm': return clock.hour < 12 ? 0 : 180;
        case 'weekday': return weekdayNumber(clock.weekday) * 30;
        case 'moon': return moonInfo(clockMs).angle;
        case 'gmt': return mod(clock.hour + this.gmtOffset, 24) * 15;
        case 'alarm': return this.alarm.hour * 15;
        case 'battery': return batteryInfo(this.batteryPercent).angle;
        default: return clock.second * 6;
      }
    }

    _applyProposalDisplay(display, clock, now, soundingActive) {
      const mode = PROPOSAL_MODES[this.secondsMode - 1];
      const moon = moonInfo(this.clockMs);
      const battery = batteryInfo(this.batteryPercent);
      const info = {
        secondsMode: this.secondsMode,
        modeIndex: this.secondsMode,
        modeTotal: PROPOSAL_MODES.length,
        modeId: mode.id,
        modeName: mode.name,
        level: mode.level,
        readOnly: mode.readOnly,
        saving: !!mode.saving,
        cadence: mode.cadence,
        reveal: { active: false, mode: this.secondsMode, modeName: mode.name, indexAngle: this.secondsMode * 30, indexNumber: this.secondsMode },
        gmtOffset: this.gmtOffset,
        gmtHour: mod(clock.hour + this.gmtOffset, 24),
        gmtOffsetLabel: `GMT${signedOffset(this.gmtOffset)}`,
        ampm: clock.hour < 12 ? 'AM' : 'PM',
        weekdayNumber: weekdayNumber(clock.weekday),
        weekdayName: WEEKDAY_NAMES[clock.weekday],
        moon: {
          ageDays: moon.ageDays,
          angle: moon.angle,
          phaseIndex: moon.phaseIndex,
          phaseName: moon.phaseName,
          illumination: moon.illumination
        },
        battery: { percent: battery.percent, angle: battery.angle, label: battery.label },
        alarm: Object.assign({}, this.alarm),
        smartSetting: null,
        alarmSounding: !!soundingActive,
        alarmRemainingMs: soundingActive ? Math.max(0, this.alarmSounding.until - now) : 0,
        alarmSoundMs: ALARM_SOUND_MS
      };

      if (display.mode === 'smart-setting' && this.smartSetting) {
        const s = this.smartSetting;
        display.phase = s.phase;
        display.focus = 'proposalSet';
        if (s.kind === 'gmt') {
          const secondAng = mod(clock.hour + s.draft.offset, 24) * 15;
          display.hands.second = secondAng;
          display.wheel = modeWheel({
            top: signedOffset(clamp(s.draft.offset + 1, -12, 14)),
            center: signedOffset(s.draft.offset),
            bottom: signedOffset(clamp(s.draft.offset - 1, -12, 14))
          });
          info.smartSetting = {
            kind: 'gmt', phase: 'offset', index: 0, total: 1,
            label: SMART_LABELS.gmt, draft: { offset: s.draft.offset },
            previewHour: mod(clock.hour + s.draft.offset, 24)
          };
        } else {
          display.hands.second = s.draft.hour * 15;
          const order = ['hour', 'minute', 'enabled'];
          let wheel;
          let label;
          if (s.phase === 'hour') {
            wheel = modeWheel({ top: pad2(mod(s.draft.hour + 1, 24)), center: pad2(s.draft.hour), bottom: pad2(mod(s.draft.hour + 23, 24)) });
            label = SMART_LABELS.alarmHour;
          } else if (s.phase === 'minute') {
            wheel = modeWheel({ top: pad2(mod(s.draft.minute + 1, 60)), center: pad2(s.draft.minute), bottom: pad2(mod(s.draft.minute + 59, 60)) });
            label = SMART_LABELS.alarmMinute;
          } else {
            wheel = { kind: 'smart-field', top: '•', center: s.draft.enabled ? 'ON' : 'OFF', bottom: '•' };
            label = SMART_LABELS.alarmEnabled;
          }
          display.wheel = wheel;
          info.smartSetting = {
            kind: 'alarm', phase: s.phase, index: order.indexOf(s.phase), total: 3, label,
            draft: { hour: s.draft.hour, minute: s.draft.minute, enabled: s.draft.enabled }
          };
        }
      } else if (display.mode === 'timekeeping') {
        const revealing = this.modeReveal && now < this.modeReveal.indexUntil;
        display.hands.second = revealing
          ? this.modeReveal.mode * 30
          : this._proposalSecondAngle(this.secondsMode, clock, this.clockMs);
        display.focus = 'proposalFocus';
        if (revealing) {
          info.reveal.active = true;
          info.reveal.mode = this.modeReveal.mode;
          info.reveal.modeName = PROPOSAL_MODES[this.modeReveal.mode - 1].name;
          info.reveal.indexAngle = this.modeReveal.mode * 30;
          info.reveal.indexNumber = this.modeReveal.mode;
        }
        if (mode.id === 'alarm') {
          if (this.alarm.enabled) {
            display.wheel = modeWheel({
              top: pad2(mod(this.alarm.minute + 1, 60)),
              center: pad2(this.alarm.minute),
              bottom: pad2(mod(this.alarm.minute + 59, 60))
            });
          } else {
            display.wheel = { kind: 'alarm', top: '•', center: 'OFF', bottom: '•' };
          }
        }
      }
      display.proposal = info;
    }
  }

  return {
    WatchEngine,
    STOPWATCH_MAX_MS,
    ST_MODE_FLASH_MS,
    LIGHT_MS,
    ALARM_SOUND_MS,
    PROPOSAL_SPIN_MS,
    PROPOSAL_INDEX_MS,
    PROPOSAL_SETTLE_MS,
    SYNODIC_MONTH_DAYS,
    NEW_MOON_EPOCH_MS,
    PROPOSAL_MODES,
    SETTING_ORDER,
    ALIGN_ORDER,
    SETTING_LABELS,
    ALIGN_LABELS,
    helpers: {
      mod, clamp, pad2, localWallMs, wallMsFromDateParts, partsFromWallMs, daysInMonth,
      dateWheel, alignWheel, moonInfo, moonPhaseAngle, weekdayNumber, batteryInfo
    }
  };
});
