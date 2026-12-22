/* ==========================================================================
   G-SHOCK 2500 — Operation Manual
   UI, SVG animation, guided chapters and the interaction layer.
   ========================================================================== */
(function () {
  'use strict';

  const WE = window.WatchEngine;
  const Engine = WE.WatchEngine;
  const SETTING_LABELS = WE.SETTING_LABELS;
  const ALIGN_LABELS = WE.ALIGN_LABELS;
  const PROPOSAL_MODES = WE.PROPOSAL_MODES;
  const WEEKDAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  const officialEngine = new Engine({ now: () => Date.now() });
  const proposalEngine = new Engine({ now: () => Date.now(), firmware: 'proposal' });
  // One engine facade so all existing UI code can stay target-agnostic. The
  // proposal tab always uses its own opt-in firmware engine.
  const engine = new Proxy({}, {
    get(_, prop) {
      const target = activeChapter === 'proposal' ? proposalEngine : officialEngine;
      const value = target[prop];
      return typeof value === 'function' ? value.bind(target) : value;
    },
    set(_, prop, value) {
      const target = activeChapter === 'proposal' ? proposalEngine : officialEngine;
      target[prop] = value;
      return true;
    }
  });

  /* ── tiny helpers ─────────────────────────────────────────────────────── */
  const pad = (n) => String(n).padStart(2, '0');
  const mod = (n, m) => ((n % m) + m) % m;
  const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
  const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const reduceMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const prefersReduced = () => reduceMotionQuery.matches;
  // "Show me" runs at a calmer pace than manual clicks so each action and
  // its result can be followed. Holds themselves still use real hold times.
  const DEMO_PACE = 1.5;

  function fmtTime24(p) {
    return `${pad(p.hour)}:${pad(p.minute)}:${pad(p.second)}`;
  }
  function fmtTime12(p) {
    const h = p.hour % 12 || 12;
    return `${h}:${pad(p.minute)} ${p.hour < 12 ? 'AM' : 'PM'}`;
  }
  function fmtTime12FromMinutes(m) {
    const h24 = Math.floor(m / 60);
    const h = h24 % 12 || 12;
    return `${h}:${pad(m % 60)} ${h24 < 12 ? 'AM' : 'PM'}`;
  }
  function weekdayOf(p) {
    return WEEKDAYS[new Date(Date.UTC(p.year, p.month - 1, p.day)).getUTCDay()];
  }
  function fmtDate(p, withWeekday) {
    return `${withWeekday ? weekdayOf(p) + ', ' : ''}${p.day} ${MONTHS_SHORT[p.month - 1]} ${p.year}`;
  }
  function weekdayClock(n) {
    return n === 0 ? 12 : n;
  }
  function signed(n) {
    return (n > 0 ? '+' : '') + n;
  }

  const ICON = {
    play: '<svg class="btn-demo__play" viewBox="0 0 16 16" aria-hidden="true"><path d="M4.5 2.6v10.8L13.4 8z" fill="currentColor"/></svg>',
    warn: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 2.8 18 17H2z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M10 8.2v4.1M10 14.4v.2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
    good: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="m4.5 10.4 3.6 3.6 7.4-8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    checkBig: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 12.5 4.2 4.2L18 8" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    arrow: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10h11M11 5.5 15.5 10 11 14.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  };

  /* ── DOM ──────────────────────────────────────────────────────────────── */
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const dom = {};
  const btnEls = {};
  const handEls = {};
  const svgBtnEls = {};

  let activeChapter = 'timekeeping';
  let proposalLab = 'seconds';
  let stepIndex = 0;
  let completed = false;
  let hint = null;
  let demoRunning = false;
  let gestureBusy = false;

  let lastMode = null;
  let lastRevealActive = false;
  let wheelShown = null;
  let wheelAnims = [];
  let handAngles = { hour: 0, minute: 0, second: 0 };
  let handSpinUntil = 0;

  let epoch = 0;
  const waiters = new Set();
  const animatedVisuals = new Set();
  const activePointers = new Map();

  let liveRegion;
  let lastReadoutCache = { value: '', date: '', note: '', status: '', dots: '' };
  let lastPromptCache = { text: '', tag: '', cls: null };

  function setText(el, text) {
    if (el && el.textContent !== text) el.textContent = text;
  }
  function announce(text) {
    if (!liveRegion) return;
    liveRegion.textContent = '';
    window.setTimeout(() => { liveRegion.textContent = text; }, 30);
  }

  /* ======================================================================
     STATIC WATCH FACE (ticks, indices, subdial)
     ====================================================================== */
  function buildFace() {
    const ticks = [];
    // Pace 60 minute ticks around the inset cushion guide so the track matches
    // the flat-top / rounded-side dial aperture instead of forming a circle.
    const guide = document.getElementById('tickGuide');
    const totalLen = guide.getTotalLength();
    for (let i = 0; i < 60; i++) {
      const major = i % 5 === 0;
      const len = (i / 60) * totalLen;
      const p = guide.getPointAtLength(len);
      const ahead = guide.getPointAtLength((len + 2.5) % totalLen);
      const behind = guide.getPointAtLength((len - 2.5 + totalLen) % totalLen);
      let tx = ahead.x - behind.x;
      let ty = ahead.y - behind.y;
      const tlen = Math.hypot(tx, ty) || 1;
      tx /= tlen; ty /= tlen;
      // Normal pointing towards the dial centre.
      let nx = -ty;
      let ny = tx;
      if ((340 - p.x) * nx + (400 - p.y) * ny < 0) { nx = -nx; ny = -ny; }
      const tickLen = major ? 11.4 : 6;
      const x1 = p.x + nx * 0.5;
      const y1 = p.y + ny * 0.5;
      const x2 = p.x + nx * tickLen;
      const y2 = p.y + ny * tickLen;
      ticks.push(`<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="#ebe7df" stroke-width="${major ? 2.1 : 1.1}" stroke-linecap="round" opacity="${major ? 0.92 : 0.55}"/>`);
    }
    dom.minuteTicks.innerHTML = ticks.join('');

    // Applied hour markers sit on a slightly flattened ring (rx 153 / ry 137)
    // so they follow the wider, shorter cushion dial.
    const markers = [];
    const ringRx = 153;
    const ringRy = 137;
    for (let h = 0; h < 12; h++) {
      if (h === 3 || h === 9) continue;
      const rad = (h * 30 * Math.PI) / 180;
      const cx = 340 + Math.sin(rad) * ringRx;
      const cy = 400 - Math.cos(rad) * ringRy;
      const offsets = (h === 0 || h === 6) ? [-10.5, 10.5] : [0];
      const bars = offsets.map((ox) => {
        const lines = [-3.6, 0, 3.6].map((lx) => `<line x1="${ox + lx}" y1="-16" x2="${ox + lx}" y2="16" stroke="#bfc3c7" stroke-width=".55" opacity=".28"/>`).join('');
        return `<rect x="${ox - 7.5}" y="-20" width="15" height="40" rx="1.6" fill="url(#markerGrad)" stroke="#070808" stroke-width=".9"/>${lines}`;
      }).join('');
      markers.push(`<g transform="translate(${cx.toFixed(2)} ${cy.toFixed(2)}) rotate(${h * 30})">${bars}</g>`);
    }
    dom.hourMarkers.innerHTML = markers.join('');

    const sub = [];
    for (let i = 0; i < 60; i++) {
      const a = (i * 6 * Math.PI) / 180;
      const major = i % 5 === 0;
      const r1 = major ? 55 : 54;
      const r2 = major ? 46 : 50;
      const x1 = 228 + Math.sin(a) * r1;
      const y1 = 400 - Math.cos(a) * r1;
      const x2 = 228 + Math.sin(a) * r2;
      const y2 = 400 - Math.cos(a) * r2;
      sub.push(`<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="#e9e5dd" stroke-width="${major ? 1.9 : 1}" stroke-linecap="round" opacity="${major ? 0.92 : 0.55}"/>`);
    }
    dom.subdialTicks.innerHTML = sub.join('');
  }

  function buildModeIndexOverlay() {
    const overlay = dom.modeIndexOverlay;
    if (!overlay) return;
    const cx = 228, cy = 400, r = 77;
    let html = `<circle class="mi-ring" cx="${cx}" cy="${cy}" r="${r}"/>`;
    for (let n = 1; n <= PROPOSAL_MODES.length; n++) {
      const rad = (n * 30 * Math.PI) / 180;
      const x = cx + Math.sin(rad) * r;
      const y = cy - Math.cos(rad) * r;
      html += `<g class="mi-mark" data-mode="${n}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)})"><circle r="8"/><text y="3.4" text-anchor="middle">${n}</text></g>`;
    }
    overlay.innerHTML = html;
  }

  function buildScale24Overlay() {
    const overlay = dom.scale24Overlay;
    if (!overlay) return;
    const cx = 228, cy = 400;
    const pt = (r, deg) => {
      const rad = (deg * Math.PI) / 180;
      return [cx + Math.sin(rad) * r, cy - Math.cos(rad) * r];
    };
    let html = `<circle class="s24-ring" cx="${cx}" cy="${cy}" r="75"/>`;
    for (let h = 0; h < 24; h++) {
      const major = h % 6 === 0;
      const mid = !major && h % 3 === 0;
      const r1 = major ? 67 : mid ? 69.5 : 71.5;
      const [x1, y1] = pt(r1, h * 15);
      const [x2, y2] = pt(80, h * 15);
      html += `<line class="s24-tick${major ? ' is-major' : mid ? ' is-mid' : ''}" x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}"/>`;
    }
    for (let h = 0; h < 24; h += 3) {
      const major = h % 6 === 0;
      const [x, y] = pt(90, h * 15);
      html += `<text class="s24-label${major ? ' is-major-label' : ' is-mid-label'}" x="${x.toFixed(1)}" y="${(y + (major ? 5 : 3.4)).toFixed(1)}" text-anchor="middle">${pad(h)}</text>`;
    }
    html += `<g class="s24-flag"><rect x="209" y="284" width="38" height="16" rx="8"/><text x="228" y="295.2" text-anchor="middle">24H</text></g>`;
    overlay.innerHTML = html;
  }

  /* ======================================================================
     HANDS
     ====================================================================== */
  function initHandsImmediate(d) {
    handSpinUntil = 0;
    lastMode = d.mode;
    ['hour', 'minute', 'second'].forEach((key) => {
      const angle = mod(d.hands[key], 360);
      handAngles[key] = angle;
      const el = handEls[key];
      el.style.transitionDuration = '0ms';
      el.style.transform = `rotate(${angle}deg)`;
    });
  }

  function moveHand(key, target, durationMs) {
    if (key === 'second' && performance.now() < handSpinUntil) return;
    const el = handEls[key];
    const current = handAngles[key];
    const norm = mod(current, 360);
    let delta = mod(target, 360) - norm;
    if (delta > 180) delta -= 360;
    if (delta < -180) delta += 360;
    if (Math.abs(delta) < 0.02) return;
    handAngles[key] = current + delta;
    el.style.transitionDuration = `${prefersReduced() ? 1 : durationMs}ms`;
    el.style.transform = `rotate(${handAngles[key]}deg)`;
  }

  function renderHands(d) {
    const modeChanged = lastMode !== null && lastMode !== d.mode;
    let dh = 420, dm = 420, ds = 150;
    if (modeChanged) {
      dh = dm = ds = 460;
    } else if (d.mode === 'stopwatch') {
      dh = dm = 420; ds = 150;
    } else if (d.mode === 'setting') {
      dh = dm = 165; ds = 300;
    } else if (d.mode === 'aligning') {
      dh = dm = ds = 165;
    }
    lastMode = d.mode;
    if (performance.now() >= handSpinUntil) moveHand('second', d.hands.second, ds);
    moveHand('hour', d.hands.hour, dh);
    moveHand('minute', d.hands.minute, dm);
  }

  function spinSecondHand() {
    if (prefersReduced()) {
      handAngles.second += 360;
      handEls.second.style.transitionDuration = '1ms';
      handEls.second.style.transform = `rotate(${handAngles.second}deg)`;
      return;
    }
    handSpinUntil = performance.now() + 960;
    handAngles.second += 360;
    handEls.second.style.transitionDuration = '900ms';
    handEls.second.style.transform = `rotate(${handAngles.second}deg)`;
  }

  function spinSecondToModeIndex(indexAngle) {
    const spinMs = WE.PROPOSAL_SPIN_MS || 900;
    const holdMs = WE.PROPOSAL_INDEX_MS || 1300;
    const current = handAngles.second;
    const norm = mod(current, 360);
    // Guarantee a full clockwise turn, then land exactly on the mode index.
    const delta = 360 + mod(indexAngle - norm, 360);
    const target = current + delta;
    if (prefersReduced()) {
      handAngles.second = target;
      handEls.second.style.transitionDuration = '1ms';
      handEls.second.style.transform = `rotate(${target}deg)`;
      handSpinUntil = 0;
      return;
    }
    handSpinUntil = performance.now() + spinMs + holdMs;
    handAngles.second = target;
    handEls.second.style.transitionDuration = `${spinMs}ms`;
    handEls.second.style.transform = `rotate(${target}deg)`;
  }

  /* ======================================================================
     ROLLING DATE / VALUE WINDOW
     ====================================================================== */
  function rowClass(value) {
    if (value === '•') return 'is-dot';
    if (value === 'ST' || value === 'HS') return 'is-short-word';
    if (/^[A-Z]+$/.test(value)) return 'is-word';
    return '';
  }

  function wheelMarkup(rows) {
    const cells = [
      ['top', rows.top, 380],
      ['mid', rows.center, 411],
      ['bottom', rows.bottom, 442]
    ];
    return cells.map(([pos, val, y]) =>
      `<text class="wheel-row wheel-row--${pos} ${rowClass(String(val))}" x="468" y="${y}">${val}</text>`
    ).join('');
  }

  function cancelWheelAnims() {
    wheelAnims.forEach((a) => { try { a.cancel(); } catch (_) {} });
    wheelAnims = [];
  }

  function renderWheel(rows, immediate) {
    const next = {
      kind: rows.kind,
      top: String(rows.top),
      center: String(rows.center),
      bottom: String(rows.bottom)
    };
    const prev = wheelShown;
    if (prev && prev.kind === next.kind && prev.top === next.top && prev.center === next.center && prev.bottom === next.bottom) return;
    wheelShown = next;

    cancelWheelAnims();
    dom.wheelOld.getAnimations().forEach((a) => { try { a.cancel(); } catch (_) {} });
    dom.wheelNew.getAnimations().forEach((a) => { try { a.cancel(); } catch (_) {} });

    if (!prev || immediate) {
      dom.wheelOld.innerHTML = '';
      dom.wheelNew.innerHTML = wheelMarkup(next);
      dom.wheelNew.style.opacity = '1';
      dom.wheelNew.style.transform = 'translateY(0)';
      return;
    }

    dom.wheelOld.innerHTML = wheelMarkup(prev);
    dom.wheelNew.innerHTML = wheelMarkup(next);
    dom.wheelOld.style.opacity = '1';
    dom.wheelOld.style.transform = 'translateY(0)';
    dom.wheelNew.style.opacity = '1';
    dom.wheelNew.style.transform = 'translateY(0)';

    if (prefersReduced()) {
      dom.wheelOld.innerHTML = '';
      return;
    }

    const sameKind = prev.kind === next.kind;
    const rollDown = sameKind && next.center === prev.top && next.bottom === prev.center && next.top !== prev.top;
    const rollUp = sameKind && next.center === prev.bottom && next.top === prev.center && next.bottom !== prev.bottom;
    const D = 170;
    let a1, a2;
    if (rollDown) {
      a1 = dom.wheelNew.animate(
        [{ transform: 'translateY(-31px)', opacity: 0.3 }, { transform: 'translateY(0)', opacity: 1 }],
        { duration: D, easing: 'cubic-bezier(.2,.75,.25,1)' }
      );
      a2 = dom.wheelOld.animate(
        [{ transform: 'translateY(0)', opacity: 1 }, { transform: 'translateY(31px)', opacity: 0 }],
        { duration: D, easing: 'cubic-bezier(.2,.75,.25,1)', fill: 'forwards' }
      );
    } else if (rollUp) {
      a1 = dom.wheelNew.animate(
        [{ transform: 'translateY(31px)', opacity: 0.3 }, { transform: 'translateY(0)', opacity: 1 }],
        { duration: D, easing: 'cubic-bezier(.2,.75,.25,1)' }
      );
      a2 = dom.wheelOld.animate(
        [{ transform: 'translateY(0)', opacity: 1 }, { transform: 'translateY(-31px)', opacity: 0 }],
        { duration: D, easing: 'cubic-bezier(.2,.75,.25,1)', fill: 'forwards' }
      );
    } else {
      a1 = dom.wheelNew.animate([{ opacity: 0 }, { opacity: 1 }], { duration: D, easing: 'ease-out' });
      a2 = dom.wheelOld.animate([{ opacity: 1 }, { opacity: 0 }], { duration: D, easing: 'ease-out', fill: 'forwards' });
    }
    wheelAnims = [a1, a2];
    Promise.allSettled([a1.finished, a2.finished]).then(() => {
      if (wheelAnims[0] !== a1) return;
      wheelAnims = [];
      dom.wheelOld.innerHTML = '';
      dom.wheelOld.style.opacity = '0';
      dom.wheelNew.style.opacity = '1';
      dom.wheelNew.style.transform = 'translateY(0)';
    });
  }

  /* ======================================================================
     READOUT / PROMPT DATA
     ====================================================================== */
  function pipsHTML(total, index, allDone) {
    let html = '';
    for (let i = 0; i < total; i++) {
      const cls = allDone || i < index ? 'is-done' : i === index ? 'is-on' : '';
      html += `<span class="dotpip ${cls}"></span>`;
    }
    return html;
  }

  function proposalStripHTML(active, sounding, revealing) {
    const cells = PROPOSAL_MODES.map((m, i) =>
      `<span class="pmode${i + 1 === active ? ' is-on' : ''}${m.saving ? ' is-saving' : ''}" data-level="${m.level}"><span class="pmode__n">${i + 1}</span>${m.saving ? '<span class="pmode__batt" aria-hidden="true"></span>' : ''}<span class="pmode__name">${m.name}</span></span>`
    ).join('');
    return `<span class="pmode-strip${sounding ? ' is-sounding' : ''}${revealing ? ' is-revealing' : ''}">${cells}</span>`;
  }

  function modeLevelTag(modeId, level) {
    if (modeId === 'alarm') return 'Hardware: buzzer';
    if (modeId === 'battery') return 'Hardware: sensor';
    if (modeId === 'gmt') return 'Extended firmware';
    return LEVEL_TEXT[level] || 'Firmware only';
  }

  function getProposalReadout(d) {
    const p = d.proposal;
    const clock = d.clock;
    const alarmTime = `${pad(p.alarm.hour)}:${pad(p.alarm.minute)}`;
    if (p.alarmSounding) {
      return {
        status: 'Proposal · alarm sounding',
        value: alarmTime,
        date: 'Audible alarm · piezo buzzer beep pattern',
        note: 'Tap A to stop the sound · B / C / D wait until the alarm stops',
        dots: proposalStripHTML(p.secondsMode, true)
      };
    }
    if (d.mode === 'smart-setting' && p.smartSetting) {
      const s = p.smartSetting;
      const dots = proposalStripHTML(p.secondsMode, false);
      if (s.kind === 'gmt') {
        return {
          status: 'Proposal · Set GMT offset',
          value: p.gmtOffsetLabel && 'GMT' + (s.draft.offset > 0 ? '+' : '') + s.draft.offset,
          date: `Second zone ${pad(s.previewHour)}:${pad(clock.minute)}`,
          note: 'D +1 h · B −1 h · A saves · hold C cancels',
          dots
        };
      }
      const dr = s.draft;
      const on = dr.enabled ? 'ON' : 'OFF';
      let note = 'D / B toggles on/off · A saves · hold C cancels';
      if (s.phase === 'hour') note = 'D +1 hour · B −1 hour · C next · A saves';
      if (s.phase === 'minute') note = 'D +1 minute · B −1 minute · C next · A saves';
      return {
        status: `Proposal · Set alarm · ${s.index + 1}/${s.total}`,
        value: `${pad(dr.hour)}:${pad(dr.minute)}`,
        date: `${s.label} · ${on}`,

        note,
        dots
      };
    }
    if (p.reveal && p.reveal.active) {
      return {
        status: `Proposal · Mode ${p.secondsMode} of ${p.modeTotal}`,
        value: p.modeName,
        date: `Mode indicator · hand at ${p.secondsMode} o’clock`,
        note: p.saving
          ? 'Battery-saving mode · hand shows the mode — then moves to the live reading'
          : 'Hand shows the mode index — then moves to the live reading',
        dots: proposalStripHTML(p.secondsMode, false, true)
      };
    }
    const status = `Proposal · M${p.secondsMode} ${p.modeName}`;
    const dots = proposalStripHTML(p.secondsMode, false, false);
    let value = fmtTime24(clock);
    let date = fmtDate(clock, true);
    let note = '';
    switch (p.modeId) {
      case 'seconds':
        value = fmtTime24(clock);
        date = fmtDate(clock, true);
        note = 'Firmware only · hand shows live seconds';
        break;
      case 'ampm':
        value = p.ampm;
        date = `${fmtTime24(clock)} · ${fmtDate(clock, true)}`;
        note = 'Battery-saving · 2 steps a day · 12 = AM · 6 = PM';
        break;
      case 'weekday':
        value = p.weekdayName;
        date = `${fmtTime24(clock)} · ${fmtDate(clock, true)}`;
        note = `Battery-saving · 1 step a day · ${p.weekdayName} = ${weekdayClock(p.weekdayNumber)} o’clock (${p.weekdayNumber})`;
        break;
      case 'moon':
        value = p.moon.phaseName;
        date = `Day ${p.moon.ageDays.toFixed(1)} of 29.53 · ${p.moon.illumination}% lit`;
        note = 'Battery-saving · ~2 ticks a day · 12 new · 3 first · 6 full · 9 last';
        break;
      case 'gmt':
        value = `${pad(p.gmtHour)}:${pad(clock.minute)}`;
        date = `${p.gmtOffsetLabel} · second time zone`;
        note = `Extended firmware · local ${fmtTime24(clock)} · 1 hour = 15° on the 24H ring`;
        break;
      case 'alarm':
        value = p.alarm.enabled ? alarmTime : 'OFF';
        date = p.alarm.enabled ? 'Alarm ON · audible buzzer' : 'Alarm off';
        note = p.alarm.enabled
          ? `Hardware: buzzer · 24H hour at ${p.alarm.hour} h · window shows minutes · tap A to set`
          : 'Hardware: buzzer required · 24H hour · tap A to set';
        break;
      case 'battery':
        value = `${p.battery.percent}%`;
        date = `${p.battery.label}${p.battery.percent <= 25 ? ' · replace battery' : ''}`;
        note = 'Hardware gauge · 12 = full → 6 = empty · needs voltage sensing';
        break;
    }
    return { status, value, date, note, dots };
  }

  function getReadout(d) {
    if (d.proposal && (d.mode === 'timekeeping' || d.mode === 'smart-setting')) {
      return getProposalReadout(d);
    }
    let status = 'Timekeeping';
    let value = '--:--';
    let date = '';
    let note = '';
    let dots = '';

    switch (d.mode) {
      case 'timekeeping':
        status = d.sleep ? 'Timekeeping · sleep' : 'Timekeeping';
        value = fmtTime24(d.clock);
        date = fmtDate(d.clock, true);
        if (d.lightOn) note = 'LED light on · afterglow';
        else if (d.sleep) note = 'Second-hand sleep · parked at 30 s';
        else note = 'Local time · live';
        break;
      case 'stopwatch': {
        const sw = d.stopwatch;
        value = `${pad(sw.minutes)}:${pad(sw.seconds)}`;
        date = !sw.started ? 'Elapsed time' : sw.running ? 'Running' : sw.atMax ? 'Limit reached' : 'Stopped';
        if (d.shifted) note = 'Hands shifted · B + C brings them back';
        else if (d.lightOn) note = 'LED light on · afterglow';
        else if (sw.atMax) note = '30-minute limit · press A to reset';
        else if (!sw.started) note = d.wheel.kind === 'mode' ? 'Window shows [ST]' : 'Stopwatch ready · D starts';
        else note = sw.running ? 'Seconds on subdial · minutes in window' : 'D resumes · A resets';
        status = sw.running ? 'Stopwatch · running' : sw.started ? 'Stopwatch · stopped' : 'Stopwatch';
        break;
      }
      case 'setting': {
        const s = d.setting;
        const draft = s.draft;
        status = `Setting · ${SETTING_LABELS[s.phase]}`;
        dots = pipsHTML(s.total, s.index, false);
        switch (s.phase) {
          case 'time':
            value = fmtTime12FromMinutes(draft.minuteOfDay);
            date = 'Hour & minute';
            note = `Seconds hand at ${draft.minuteOfDay >= 720 ? '30' : '0'} s → ${draft.minuteOfDay >= 720 ? 'PM' : 'AM'}`;
            break;
          case 'yearTens':
          case 'yearOnes':
            value = String(draft.year);
            date = s.label;
            note = 'Window rolls 0–9 · B back / D forward';
            break;
          case 'month':
            value = MONTHS_LONG[draft.month - 1];
            date = `Month ${draft.month} of 12`;
            note = 'C moves on to the day';
            break;
          case 'day':
            value = `${draft.day} ${MONTHS_SHORT[draft.month - 1]} ${draft.year}`;
            date = 'Day';
            note = 'Press A on a time signal to save';
            break;
        }
        break;
      }
      case 'aligning': {
        const a = d.aligning;
        status = `Alignment · ${ALIGN_LABELS[a.phase]}`;
        dots = pipsHTML(a.total, a.index, false);
        let off, unit, target;
        if (a.phase === 'second') {
          off = a.offsets.second; unit = 's'; target = 'Second hand · target 0 s';
        } else if (a.phase === 'hands') {
          off = a.offsets.minutes; unit = 'min'; target = 'Main hands · target 12:00';
        } else {
          off = a.offsets.day; unit = off === 1 ? 'click' : 'clicks'; target = 'Day indicator · centre HS';
        }
        value = off === 0 ? 'On target' : `${signed(off)} ${unit} off`;
        date = target;
        if (d.lightOn) note = 'LED light on · afterglow';
        else note = off === 0
          ? (a.phase === 'day' ? 'Press A to save & return' : 'Press C for the next target')
          : 'B moves back · D moves forward · C next';
        break;
      }
    }
    return { status, value, date, note, dots };
  }

  /* ======================================================================
     STAGE RENDER
     ====================================================================== */
  function getCurrentChapter() {
    if (activeChapter === 'reference') return null;
    if (activeChapter === 'proposal') return PROPOSAL_LABS[proposalLab];
    return CHAPTERS[activeChapter];
  }

  function getExpectedButtons() {
    const ch = getCurrentChapter();
    if (!ch || completed) return [];
    const step = ch.steps[stepIndex];
    if (!step) return [];
    const buttons = new Set();
    step.actions.forEach((a) => {
      const g = a.gesture;
      if (!g) return;
      if (g.type === 'chord') { buttons.add('B'); buttons.add('C'); }
      else if (g.button) buttons.add(g.button);
    });
    return Array.from(buttons);
  }

  function renderPrompt(d) {
    const ch = getCurrentChapter();
    if (!ch) return;
    let text, tag, cls = '';
    if (hint) {
      text = hint.text;
      tag = hint.tone === 'good' ? 'NICE' : 'TIP';
      cls = hint.tone === 'good' ? 'is-good' : 'is-hint';
    } else if (completed) {
      const p = ch.completionPrompt(d);
      text = p.text; tag = p.tag || 'DONE'; cls = 'is-good';
    } else if (demoRunning) {
      const step = ch.steps[stepIndex];
      text = step ? step.prompt : '';
      tag = 'DEMO';
    } else {
      const step = ch.steps[stepIndex];
      if (!step) {
        text = ch.completionPrompt(d).text; tag = 'DONE'; cls = 'is-good';
      } else {
        text = step.prompt;
        tag = step.promptTag || `Step ${pad(stepIndex + 1)}`;
      }
    }
    if (lastPromptCache.text !== text) setText(dom.promptText, text);
    if (lastPromptCache.tag !== tag) setText(dom.promptTag, tag);
    if (lastPromptCache.cls !== cls) dom.promptBox.className = 'stage__prompt' + (cls ? ' ' + cls : '');
    lastPromptCache = { text, tag, cls };
  }

  const alarmAudio = { ctx: null, active: false, timer: 0 };

  function ensureAlarmAudio() {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    if (!alarmAudio.ctx) {
      try { alarmAudio.ctx = new Ctx(); } catch (_) { return null; }
    }
    if (alarmAudio.ctx.state === 'suspended') alarmAudio.ctx.resume().catch(() => {});
    return alarmAudio.ctx;
  }

  function beepAt(ctx, at, freq, duration) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(freq, at);
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(0.032, at + 0.008);
    gain.gain.setValueAtTime(0.032, at + duration - 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(at);
    osc.stop(at + duration + 0.02);
  }

  function stopAlarmAudio() {
    if (alarmAudio.timer) {
      window.clearTimeout(alarmAudio.timer);
      alarmAudio.timer = 0;
    }
    alarmAudio.active = false;
  }

  function startAlarmAudio() {
    if (alarmAudio.active) return;
    const ctx = ensureAlarmAudio();
    if (!ctx) return;
    alarmAudio.active = true;
    const cycle = () => {
      if (!alarmAudio.active) return;
      const ctxNow = ensureAlarmAudio();
      if (!ctxNow || ctxNow.state === 'closed') { stopAlarmAudio(); return; }
      const t = ctxNow.currentTime + 0.02;
      // Two short high beeps every 650 ms — simulated added piezo buzzer.
      beepAt(ctxNow, t, 2400, 0.085);
      beepAt(ctxNow, t + 0.15, 2400, 0.085);
      alarmAudio.timer = window.setTimeout(cycle, 650);
    };
    cycle();
  }

  function syncAlarmAudio(on) {
    if (on) startAlarmAudio();
    else stopAlarmAudio();
  }

  function renderStage(displayOverride) {
    if (activeChapter === 'reference') return;
    const d = displayOverride || engine.tick(Date.now());

    renderHands(d);
    renderWheel(d.wheel);

    const soundingOn = !!(d.proposal && d.proposal.alarmSounding);
    const revealOn = !!(d.proposal && d.proposal.reveal && d.proposal.reveal.active);
    const scale24On = activeChapter === 'proposal' && !!d.proposal && !revealOn &&
      (d.mode === 'timekeeping' || d.mode === 'smart-setting') &&
      (d.proposal.modeId === 'gmt' || d.proposal.modeId === 'alarm');
    syncAlarmAudio(activeChapter === 'proposal' && soundingOn);
    dom.watchSvg.dataset.focus = d.focus || 'none';
    dom.watchSvg.classList.toggle('is-lit', !!d.lightOn);
    dom.watchSvg.classList.toggle('is-shifted', !!d.shifted);
    dom.watchSvg.classList.toggle('is-sounding', soundingOn);
    dom.stage.classList.toggle('is-lit', !!d.lightOn);
    dom.stage.classList.toggle('is-sounding', soundingOn);
    dom.stage.classList.toggle('is-lead', d.mode === 'smart-setting');
    dom.stage.classList.toggle('is-revealing', revealOn);
    dom.watchWrap.classList.toggle('is-revealing', revealOn);
    dom.stage.classList.toggle('is-scale24', scale24On);
    dom.watchWrap.classList.toggle('is-scale24', scale24On);
    if (dom.modeIndexOverlay) {
      dom.modeIndexOverlay.classList.toggle('is-on', revealOn);
      const activeN = revealOn ? d.proposal.reveal.mode : 0;
      $$('.mi-mark', dom.modeIndexOverlay).forEach((g) => {
        g.classList.toggle('is-on', Number(g.dataset.mode) === activeN);
      });
    }

    const ro = getReadout(d);
    if (activeChapter === 'set-time' && d.mode === 'timekeeping' && !d.lightOn) {
      ro.note = 'Simulated clock · live';
    }
    if (lastReadoutCache.status !== ro.status) setText(dom.statusLabel, ro.status);
    if (lastReadoutCache.value !== ro.value) setText(dom.readoutValue, ro.value);
    if (lastReadoutCache.date !== ro.date) setText(dom.readoutDate, ro.date);
    if (lastReadoutCache.note !== ro.note) setText(dom.readoutNote, ro.note);
    if (lastReadoutCache.dots !== ro.dots) dom.readoutDots.innerHTML = ro.dots;
    lastReadoutCache = ro;

    const expected = new Set(getExpectedButtons());
    const anyExpected = expected.size > 0;
    ['A', 'B', 'C', 'D'].forEach((b) => {
      const el = btnEls[b];
      el.classList.toggle('is-expected', expected.has(b));
      el.classList.toggle('is-dimmed', anyExpected && !expected.has(b));
      el.classList.toggle('is-firing', b === 'B' && !!d.lightOn && (d.mode === 'timekeeping' || d.mode === 'stopwatch'));
    });
    btnEls.A.classList.toggle('has-notch', d.mode === 'timekeeping');

    renderPrompt(d);
  }

  /* ======================================================================
     COACH — content definitions
     ====================================================================== */
  const tapAction = (button, label, opts = {}) => ({
    keys: [button], label, kind: opts.kind || 'default', repeat: !!opts.repeat,
    gesture: { type: 'tap', button }
  });
  const holdAction = (button, seconds, label, opts = {}) => ({
    keys: [button], label, kind: opts.kind || 'default', repeat: false,
    gesture: { type: 'hold', button, seconds }
  });
  const chordAction = (label, opts = {}) => ({
    keys: ['B', 'C'], label, kind: opts.kind || 'default', repeat: false,
    gesture: { type: 'chord' }
  });

  function ampmAside(d) {
    const s = d.setting;
    if (!s) return '';
    const isPM = s.draft.minuteOfDay >= 720;
    return `
      <div class="callout">
        <span class="callout__label">Live AM / PM flag</span>
        The small-seconds hand points at <strong>${isPM ? '30' : '0'} s</strong>, so the current entry is <strong>${isPM ? 'PM' : 'AM'}</strong>.
        <div class="ampm">
          <span class="ampm__item ${!isPM ? 'is-on' : ''}"><span class="ampm__dial"></span>0 s = AM</span>
          <span class="ampm__item ${isPM ? 'is-on' : ''}"><span class="ampm__dial ampm__dial--pm"></span>30 s = PM</span>
        </div>
      </div>`;
  }

  function setPhaseBadge(d) {
    const s = d.setting;
    if (!s) return '';
    const dr = s.draft;
    switch (s.phase) {
      case 'time': return `Hour & minute · ${fmtTime12FromMinutes(dr.minuteOfDay)}`;
      case 'yearTens': return `Year · tens digit · ${dr.year}`;
      case 'yearOnes': return `Year · ones digit · ${dr.year}`;
      case 'month': return `Month · ${MONTHS_LONG[dr.month - 1]}`;
      case 'day': return `Day · ${dr.day} ${MONTHS_SHORT[dr.month - 1]}`;
      default: return '';
    }
  }

  function plural(n, one, many) {
    return Math.abs(n) === 1 ? one : many;
  }

  function alignMeterHTML(d) {
    const a = d.aligning;
    if (!a) return '';
    const pill = (label, val, one, many) => val === 0
      ? `<span class="align-pill is-ok">${label} on target</span>`
      : `<span class="align-pill">${label} ${signed(val)} ${plural(val, one, many)} off</span>`;
    return `<div class="align-meter">${pill('Second', a.offsets.second, 's', 's')}${pill('Main hands', a.offsets.minutes, 'min', 'min')}${pill('Day', a.offsets.day, 'click', 'clicks')}</div>`;
  }

  function alignPhaseBadge(d) {
    const a = d.aligning;
    if (!a) return '';
    if (a.phase === 'second') return a.offsets.second === 0 ? 'Second hand · on target' : `Second hand · ${signed(a.offsets.second)} s off`;
    if (a.phase === 'hands') return a.offsets.minutes === 0 ? 'Main hands · on target' : `Main hands · ${signed(a.offsets.minutes)} min off`;
    return a.offsets.day === 0 ? 'Day indicator · HS centred' : `Day indicator · ${a.offsets.day} ${plural(a.offsets.day, 'click', 'clicks')} off`;
  }

  const CHAPTERS = {
    /* ── 01 · TIMEKEEPING ─────────────────────────────────────────────── */
    timekeeping: {
      id: 'timekeeping', num: '01', name: 'Timekeeping',
      title: 'Timekeeping Mode',
      lede: 'Timekeeping Mode shows the time on the main hands, seconds on the small subdial at 9 o’clock, and the date in the 3 o’clock window. Press C to enter Stopwatch Mode; hold C for at least 1 second to return here from any mode.',
      steps: [
        {
          title: 'Enter Stopwatch Mode.',
          body: 'Press <strong>C</strong> once. The window briefly shows <strong>ST</strong>, then returns to the date. The small-seconds hand moves to 0 and waits for the stopwatch.',
          promptTag: 'Step 01',
          prompt: 'Press C to enter Stopwatch Mode.',
          actions: [tapAction('C', 'Press C', { kind: 'primary' })],
          isDone: ({ d }) => d.mode === 'stopwatch',
          hint: ({ engine }) => {
            if (engine.mode === 'setting') return 'That opened the time-setting screen. Press A to exit, then press C.';
            if (engine.mode === 'aligning') return 'That opened alignment. Press A to exit, then press C.';
            return null;
          },
          demo: [{ type: 'tap', button: 'C' }],
          demoAfter: 1500
        },
        {
          title: 'Return to Timekeeping.',
          body: 'Press <strong>C</strong> again while the stopwatch is idle, or <strong>hold C for 1 second</strong> to return to Timekeeping from any mode. If a stopwatch measurement was in progress or paused, that 1-second hold also resets it to zero.',
          promptTag: 'Step 02',
          prompt: 'Press C again — or hold C for 1 second — to return.',
          actions: [
            tapAction('C', 'Press C', { kind: 'primary' }),
            holdAction('C', 1, 'Hold 1 s')
          ],
          isDone: ({ d }) => d.mode === 'timekeeping',
          hint: ({ engine }) => engine.mode === 'stopwatch' ? 'Press C once while idle, or hold C for 1 second, to return to Timekeeping.' : null,
          demo: [{ type: 'tap', button: 'C' }],
          demoAfter: 650
        }
      ],
      completion: () => ({
        title: 'Mode navigation confirmed.',
        body: 'C cycles between Timekeeping and Stopwatch. Holding C for 1 second returns to Timekeeping from any mode; if the stopwatch was running or paused, that hold also resets it to zero.',
        next: { chapter: 'stopwatch', label: 'Next: Stopwatch Mode' }
      }),
      completionPrompt: () => ({ tag: 'DONE', text: 'Timekeeping restored. Continue to Stopwatch Mode, or choose another section.' })
    },

    /* ── 02 · STOPWATCH ───────────────────────────────────────────────── */
    stopwatch: {
      id: 'stopwatch', num: '02', name: 'Stopwatch',
      title: 'Stopwatch Mode',
      lede: 'Measures up to 30 minutes of elapsed time in 1-second increments. The small-seconds dial shows seconds; the 3 o’clock window shows elapsed minutes. D starts, stops and resumes. A resets once stopped. Holding C for 1 second exits to Timekeeping and resets.',
      steps: [
        {
          title: 'Enter Stopwatch Mode.',
          body: 'Press <strong>C</strong> from Timekeeping. For about one second the window shows <strong>ST</strong>, then the date returns while the stopwatch waits. Timing can be started even while ST is still displayed.',
          promptTag: 'Step 01',
          prompt: 'Press C to enter Stopwatch Mode.',
          actions: [tapAction('C', 'Press C', { kind: 'primary' })],
          isDone: ({ d }) => d.mode === 'stopwatch',
          hint: ({ engine }) => engine.mode !== 'timekeeping' ? 'Press C to return to Timekeeping first.' : null,
          demo: [{ type: 'tap', button: 'C' }],
          demoAfter: 1550
        },
        {
          title: 'Start timing.',
          body: 'Press <strong>D</strong>. The small-seconds hand starts counting seconds and the window switches to elapsed minutes (starting at 0).',
          promptTag: 'Step 02',
          prompt: 'Press D to start the stopwatch.',
          actions: [tapAction('D', 'Press D', { kind: 'primary' })],
          isDone: ({ d }) => d.mode === 'stopwatch' && d.stopwatch.running,
          hint: ({ engine }) => {
            if (engine.mode === 'timekeeping') return 'Press C to enter Stopwatch Mode first.';
            if (engine.mode !== 'stopwatch') return 'Leave this screen with A or C, then enter Stopwatch with C.';
            return null;
          },
          demo: [{ type: 'tap', button: 'D' }],
          demoAfter: 2300
        },
        {
          title: 'Stop the measurement.',
          body: 'Press <strong>D</strong> at the moment you want to freeze the reading. The small hand holds the seconds; the window holds the minutes. Let it run for a few seconds in the demonstration, then stop it.',
          promptTag: 'Step 03',
          prompt: 'Press D to stop the stopwatch.',
          actions: [tapAction('D', 'Press D', { kind: 'primary' })],
          isDone: ({ d }) => d.mode === 'stopwatch' && !d.stopwatch.running,
          hint: ({ engine }) => engine.mode === 'timekeeping' ? 'You are in Timekeeping. Press C to enter Stopwatch, then D to start.' : null,
          demo: [{ type: 'tap', button: 'D' }],
          demoAfter: 700
        },
        {
          title: 'Resume timing.',
          body: 'Press <strong>D</strong> again. Timing continues from the stored reading; elapsed time is not lost between stops.',
          promptTag: 'Step 04',
          prompt: 'Press D to resume timing.',
          actions: [tapAction('D', 'Press D', { kind: 'primary' })],
          isDone: ({ d }) => d.mode === 'stopwatch' && d.stopwatch.running,
          hint: ({ d }) => {
            if (d.mode !== 'stopwatch') return 'Press C to return to Stopwatch Mode.';
            if (!d.stopwatch.started) return 'Nothing has been measured yet. Press D to start.';
            return null;
          },
          demo: [{ type: 'tap', button: 'D' }],
          demoAfter: 1700
        },
        {
          title: 'Stop again.',
          body: 'Press <strong>D</strong> to freeze the final reading. Stop and resume as many times as needed; the stopwatch counts to a maximum of 30 minutes.',
          promptTag: 'Step 05',
          prompt: 'Press D to stop the final reading.',
          actions: [tapAction('D', 'Press D', { kind: 'primary' })],
          isDone: ({ d }) => d.mode === 'stopwatch' && !d.stopwatch.running,
          hint: ({ engine, d }) => {
            if (engine.mode !== 'stopwatch') return 'Press C to return to Stopwatch Mode.';
            if (d.stopwatch && !d.stopwatch.started) return 'The stopwatch is already at zero. Start with D, let it run, then stop.';
            return null;
          },
          demo: [{ type: 'tap', button: 'D' }],
          demoAfter: 700
        },
        {
          title: 'Reset to zero.',
          body: 'Press <strong>A</strong>. The small hand returns to 0 and the window clears. To leave from here, press C while idle — or <strong>hold C for 1 second</strong> to exit and reset in one operation.',
          promptTag: 'Step 06',
          prompt: 'Press A to reset the reading to zero.',
          actions: [tapAction('A', 'Press A', { kind: 'primary' })],
          isDone: ({ d }) => d.mode === 'stopwatch' && !d.stopwatch.started,
          hint: ({ engine, d }) => {
            if (engine.mode !== 'stopwatch') return 'Press C to return to Stopwatch Mode.';
            if (d.stopwatch && d.stopwatch.running) return 'Stop the stopwatch with D first, then press A.';
            if (d.stopwatch && d.stopwatch.started) return 'Press D to resume, or stop first and then press A to reset.';
            return null;
          },
          demo: [{ type: 'tap', button: 'A' }],
          demoAfter: 600
        }
      ],
      completion: () => ({
        title: 'Stopwatch cycle complete.',
        body: 'D starts, stops and resumes without losing elapsed time. A resets the reading once stopped; holding C for 1 second exits to Timekeeping and resets. The stopwatch measures up to 30 minutes, then halts at the limit until reset.',
        next: { chapter: 'set-time', label: 'Next: Setting the time and date' }
      }),
      completionPrompt: (d) => ({
        tag: 'DONE',
        text: d.mode === 'stopwatch'
          ? 'Stopwatch reset and idle. Press D to time again, or continue to Setting the time and date.'
          : 'Stopwatch section complete. Press C to re-enter Stopwatch, or continue to Setting the time and date.'
      })
    },

    /* ── 03 · SET TIME & DATE ─────────────────────────────────────────── */
    'set-time': {
      id: 'set-time', num: '03', name: 'Set time & date',
      title: 'Setting the time and date',
      lede: 'From Timekeeping Mode, the setting screen runs in a fixed sequence: hour and minute, year tens, year ones, month, day. During hour/minute setting the small-seconds hand shows AM (0 s) or PM (30 s). This section starts at 11:58 AM on 21 December 2026 so the demonstration can cross noon; each value can also be adjusted by hand with B and D.',
      steps: [
        {
          title: 'Open the setting screen.',
          body: 'Hold <strong>A</strong> for 2 seconds. The hands pause and the small-seconds hand moves to its AM/PM position. Release A when the setting screen appears.',
          aside: '<div class="callout"><span class="callout__label">Starting value for this section</span>11:58 AM, 21 December 2026. The automatic demonstration advances two minutes so you can see the AM/PM hand flip at noon. On your own watch, set your local time and date.</div>',
          promptTag: 'Hold 2 s',
          prompt: 'Hold A for 2 seconds to open the setting screen.',
          actions: [holdAction('A', 2, 'Hold 2 s', { kind: 'primary' })],
          isDone: ({ d }) => d.mode === 'setting',
          hint: ({ engine, res }) => {
            if (engine.mode === 'aligning') return 'That was the 5-second alignment hold. Press A to exit, then hold A for 2 seconds.';
            if (engine.mode === 'stopwatch') return 'Press C to return to Timekeeping first.';
            if (res && res.action === 'noop') return 'Keep A held for a full 2 seconds; the ring shows progress.';
            return null;
          },
          demo: [{ type: 'hold', button: 'A', seconds: 2 }],
          demoAfter: 850
        },
        {
          title: 'Set the hour and minute.',
          body: 'Press <strong>D</strong> to advance one minute or <strong>B</strong> to move back one minute. Hold either button to scroll at high speed. The small-seconds hand indicates AM or PM. When the hour and minute are correct, press <strong>C</strong> to move to the year.',
          aside: ampmAside,
          phaseBadge: setPhaseBadge,
          promptTag: 'Adjust + C',
          prompt: 'Set the hour and minute with B / D, then press C.',
          expectsAdjust: true,
          actions: [
            tapAction('D', '+1 min', { repeat: true }),
            tapAction('B', '−1 min', { repeat: true }),
            tapAction('C', 'Next: year tens', { kind: 'primary' })
          ],
          isDone: ({ d }) => d.mode === 'setting' && d.phase === 'yearTens',
          hint: ({ engine }) => engine.mode === 'stopwatch' ? 'Press C to return to Timekeeping, then hold A for 2 seconds.' : null,
          demo: [
            { type: 'tap', button: 'D' },
            { type: 'tap', button: 'D', settle: 750 },
            { type: 'tap', button: 'C' }
          ],
          demoAfter: 650
        },
        {
          title: 'Set the year — tens digit.',
          body: 'The window rolls through digits <strong>0–9</strong>. Set the tens digit of the year (for 2026, this is <strong>2</strong>), then press C.',
          aside: '<div class="callout"><span class="callout__label">Reading the wheel</span>Top is the next value, centre is the current value, bottom is the previous value. The same three-row window is used for every calendar field.</div>',
          phaseBadge: setPhaseBadge,
          promptTag: 'Adjust + C',
          prompt: 'Set the year’s tens digit with B / D, then press C.',
          expectsAdjust: true,
          actions: [
            tapAction('D', '+1', { repeat: true }),
            tapAction('B', '−1', { repeat: true }),
            tapAction('C', 'Next: year ones', { kind: 'primary' })
          ],
          isDone: ({ d }) => d.mode === 'setting' && d.phase === 'yearOnes',
          demo: [
            { type: 'tap', button: 'D' },
            { type: 'tap', button: 'B', settle: 500 },
            { type: 'tap', button: 'C' }
          ],
          demoAfter: 600
        },
        {
          title: 'Set the year — ones digit.',
          body: 'Set the ones digit of the year (for 2026, this is <strong>6</strong>), then press C to move on to the month.',
          aside: '<div class="callout"><span class="callout__label">Reading the wheel</span>Top is the next value, centre is the current value, bottom is the previous value.</div>',
          phaseBadge: setPhaseBadge,
          promptTag: 'Adjust + C',
          prompt: 'Set the year’s ones digit with B / D, then press C.',
          expectsAdjust: true,
          actions: [
            tapAction('D', '+1', { repeat: true }),
            tapAction('B', '−1', { repeat: true }),
            tapAction('C', 'Next: month', { kind: 'primary' })
          ],
          isDone: ({ d }) => d.mode === 'setting' && d.phase === 'month',
          demo: [
            { type: 'tap', button: 'D' },
            { type: 'tap', button: 'B', settle: 500 },
            { type: 'tap', button: 'C' }
          ],
          demoAfter: 600
        },
        {
          title: 'Set the month.',
          body: 'Set the month (<strong>1–12</strong>). If the new month has fewer days than the current day value, the day is automatically reduced to the last valid date. Press C to continue.',
          aside: '<div class="callout"><span class="callout__label">Auto-calendar</span>The calendar covers 2000–2099, including leap years. An invalid date such as 31 February cannot be saved.</div>',
          phaseBadge: setPhaseBadge,
          promptTag: 'Adjust + C',
          prompt: 'Set the month with B / D, then press C for the day.',
          expectsAdjust: true,
          actions: [
            tapAction('D', '+1', { repeat: true }),
            tapAction('B', '−1', { repeat: true }),
            tapAction('C', 'Next: day', { kind: 'primary' })
          ],
          isDone: ({ d }) => d.mode === 'setting' && d.phase === 'day',
          demo: [
            { type: 'tap', button: 'D' },
            { type: 'tap', button: 'B', settle: 500 },
            { type: 'tap', button: 'C' }
          ],
          demoAfter: 600
        },
        {
          title: 'Set the day, then save.',
          body: 'Set the day of the month. Then, on a time signal, press <strong>A</strong>: the seconds reset to zero, the hands start running, and the window returns to the saved date.',
          phaseBadge: setPhaseBadge,
          promptTag: 'Adjust + A',
          prompt: 'Set the day with B / D, then press A to save and restart time.',
          expectsAdjust: true,
          actions: [
            tapAction('D', '+1', { repeat: true }),
            tapAction('B', '−1', { repeat: true }),
            tapAction('A', 'Save and run', { kind: 'primary' })
          ],
          isDone: ({ d, res }) => d.mode === 'timekeeping' && res && res.action === 'finish-setting',
          hint: ({ res }) => res && res.action === 'cancel-to-timekeeping'
            ? 'Setting cancelled; nothing was saved. Hold A for 2 seconds to open the setting screen again.'
            : null,
          demo: [
            { type: 'tap', button: 'D' },
            { type: 'tap', button: 'B', settle: 500 },
            { type: 'tap', button: 'A' }
          ],
          demoAfter: 1100
        }
      ],
      completion: () => ({
        title: 'Date and time saved.',
        body: 'The main hands are running from the saved setting, the small-seconds hand is ticking, and the window shows the saved date.',
        note: 'The demonstration began at 11:58 AM and crossed noon to 12:00 PM. The small-seconds hand moved from 0 s (AM) to 30 s (PM) at the change of hour.',
        next: { chapter: 'alignment', label: 'Next: Hand and day indicator alignment' }
      }),
      completionPrompt: () => ({ tag: 'DONE', text: 'The simulated clock is running from the saved setting. Continue to Alignment, or choose another section.' })
    },

    /* ── 04 · ALIGNMENT ───────────────────────────────────────────────── */
    alignment: {
      id: 'alignment', num: '04', name: 'Alignment',
      title: 'Hand and day indicator alignment',
      lede: 'Strong magnetism or impact can knock the hands or the day indicator out of alignment. The correction sequence adjusts the second hand, then the hour and minute hands, then the day indicator. It is entered from Timekeeping Mode by holding A for 5 seconds and released after the small-seconds hand completes one full turn.',
      steps: [
        {
          title: 'Open hand alignment.',
          body: 'From Timekeeping, hold <strong>A</strong> for 5 seconds. At 2 seconds the time-setting screen appears — keep holding. At 5 seconds, release: the small-seconds hand makes one full turn and settles off-target for adjustment.',
          aside: '<div class="callout"><span class="callout__label">Offsets used in this section</span>The illustrated watch begins <strong>4 seconds</strong>, <strong>3 minutes</strong> and <strong>2 clicks</strong> out of alignment so each correction can be carried out.</div>',
          promptTag: 'Hold 5 s',
          prompt: 'Hold A for 5 seconds, then release after the small-seconds hand’s full turn.',
          actions: [holdAction('A', 5, 'Hold 5 s', { kind: 'primary' })],
          isDone: ({ d }) => d.mode === 'aligning',
          hint: ({ engine, res }) => {
            if (engine.mode === 'setting') return 'That was the 2-second hold for time setting. Press A to exit, then hold A for the full 5 seconds.';
            if (engine.mode === 'stopwatch') return 'Press C to return to Timekeeping first.';
            if (res && res.action === 'noop') return 'Keep A held for the full 5 seconds. The ring has a notch at 2 s and fills at 5 s.';
            return null;
          },
          demo: [{ type: 'hold', button: 'A', seconds: 5 }],
          demoAfter: 1200
        },
        {
          title: 'Align the second hand with 0.',
          body: 'Use <strong>B</strong> and <strong>D</strong> to move the small-seconds hand until it points straight up at <strong>60</strong> (the 0-second position). It starts 4 seconds off; press B four times, or roll forward with D until it returns to 0. Press <strong>C</strong> when it is on target.',
          aside: alignMeterHTML,
          phaseBadge: alignPhaseBadge,
          promptTag: 'Adjust + C',
          prompt: 'Align the small-seconds hand with 0 using B / D, then press C.',
          expectsAdjust: true,
          actions: [
            tapAction('B', '−1 s', { repeat: true }),
            tapAction('D', '+1 s', { repeat: true }),
            tapAction('C', 'Next: main hands', { kind: 'primary' })
          ],
          isDone: ({ d }) => d.mode === 'aligning' && d.phase === 'hands',
          hint: ({ engine }) => engine.mode === 'timekeeping' ? 'Alignment closed. Hold A for 5 seconds to start again.' : null,
          demo: [
            { type: 'tap', button: 'B' },
            { type: 'tap', button: 'B', settle: 90 },
            { type: 'tap', button: 'B', settle: 90 },
            { type: 'tap', button: 'B', settle: 550 },
            { type: 'tap', button: 'C' }
          ],
          demoAfter: 700
        },
        {
          title: 'Align the hour and minute hands with 12.',
          body: 'The hour and minute hands move together. Use <strong>B</strong> and <strong>D</strong> until both point straight up at <strong>12</strong>. They start 3 minutes past the 12 o’clock position. Press C when both are aligned.',
          aside: alignMeterHTML,
          phaseBadge: alignPhaseBadge,
          promptTag: 'Adjust + C',
          prompt: 'Align both main hands with 12 using B / D, then press C.',
          expectsAdjust: true,
          actions: [
            tapAction('B', '−1 min', { repeat: true }),
            tapAction('D', '+1 min', { repeat: true }),
            tapAction('C', 'Next: day indicator', { kind: 'primary' })
          ],
          isDone: ({ d }) => d.mode === 'aligning' && d.phase === 'day',
          hint: ({ engine }) => engine.mode === 'timekeeping' ? 'Alignment closed. Hold A for 5 seconds to start again.' : null,
          demo: [
            { type: 'tap', button: 'B' },
            { type: 'tap', button: 'B', settle: 90 },
            { type: 'tap', button: 'B', settle: 550 },
            { type: 'tap', button: 'C' }
          ],
          demoAfter: 700
        },
        {
          title: 'Centre HS, then save.',
          body: 'Use <strong>B</strong> and <strong>D</strong> to roll the day indicator until <strong>HS</strong> is centred in the window, with a dot above and G below. It starts two clicks off; press B twice, or D once, to bring HS back to the centre. Press <strong>A</strong> to save and return to Timekeeping.',
          aside: alignMeterHTML,
          phaseBadge: alignPhaseBadge,
          promptTag: 'Adjust + Save',
          prompt: 'Centre HS using B / D, then press A to save.',
          expectsAdjust: true,
          actions: [
            tapAction('B', '−1 click', { repeat: true }),
            tapAction('D', '+1 click', { repeat: true }),
            tapAction('A', 'Save and return', { kind: 'primary' })
          ],
          isDone: ({ d, res }) => d.mode === 'timekeeping' && res && res.action === 'finish-aligning',
          hint: ({ res }) => res && res.action === 'cancel-to-timekeeping'
            ? 'Alignment cancelled. Hold A for 5 seconds to start again.'
            : null,
          demo: [
            { type: 'tap', button: 'B' },
            { type: 'tap', button: 'B', settle: 550 },
            { type: 'tap', button: 'A' }
          ],
          demoAfter: 1100
        }
      ],
      completion: () => {
        const r = engine.lastAlignmentResult;
        const remaining = r && r.remaining;
        const off = [];
        if (remaining) {
          if (remaining.second) off.push('second hand');
          if (remaining.hands) off.push('hour and minute hands');
          if (remaining.day) off.push('day indicator');
        }
        if (off.length) {
          return {
            title: 'Saved with offsets remaining.',
            body: 'Alignment was closed with one or more targets still off. The watch has returned to Timekeeping; the simulation resets its hands on exit, so no misalignment is carried over.',
            note: `Still off when saved: <strong>${off.join(', ')}</strong>. Replay the section and press C or A only when every meter reads “on target”.`,
            next: { chapter: 'battery-save', label: 'Next: Second-hand sleep (battery save)' }
          };
        }
        return {
          title: 'Hands and day indicator aligned.',
          body: 'The second hand is at 0, the hour and minute hands are at 12, and HS is centred with a dot above and G below. Pressing A saved the alignment and returned the watch to Timekeeping. On the watch, alignment also closes by itself after two or three minutes without a button press.',
          next: { chapter: 'battery-save', label: 'Next: Second-hand sleep (battery save)' }
        };
      },
      completionPrompt: () => {
        const r = engine.lastAlignmentResult;
        const rem = r && r.remaining;
        if (rem && (rem.second || rem.hands || rem.day)) {
          return { tag: 'DONE', text: 'Saved with offsets remaining. Replay Alignment to zero them, or continue to Battery save.' };
        }
        return { tag: 'DONE', text: 'Aligned and saved. Continue to Battery save, or choose another section.' };
      }
    },

    /* ── 05 · BATTERY SAVE (SECOND-HAND SLEEP) ────────────────────────── */
    'battery-save': {
      id: 'battery-save', num: '05', name: 'Battery save',
      title: 'Second-hand sleep (battery save)',
      lede: 'Second-hand sleep is the Timekeeping power-saving state. It parks the small-seconds hand at 30 to reduce battery consumption while the hour and minute hands and the date continue normally. It is switched on and off only from Timekeeping Mode by holding D for 3 seconds.',
      steps: [
        {
          title: 'Park the second hand at 30.',
          body: 'Check that the watch is in Timekeeping Mode, then hold <strong>D</strong> for 3 seconds. The small-seconds hand moves to <strong>30</strong> and stops there. The main hands and date window continue normally.',
          aside: '<div class="callout"><span class="callout__label">Battery life (new battery)</span>Second-hand sleep <strong>on</strong>: approximately 5 years. Second-hand sleep <strong>off</strong>: approximately 2 years. Casio’s condition: illumination once (1.5 seconds) per day.</div>',
          promptTag: 'Hold 3 s',
          prompt: 'Hold D for 3 seconds to park the small-seconds hand at 30.',
          actions: [holdAction('D', 3, 'Hold 3 s', { kind: 'primary' })],
          isDone: ({ d }) => d.mode === 'timekeeping' && d.sleep,
          hint: ({ engine }) => {
            if (engine.mode === 'stopwatch') return 'Second-hand sleep is switched only in Timekeeping Mode. Press C to return, then hold D for 3 seconds.';
            if (engine.mode === 'setting' || engine.mode === 'aligning') return 'Return to Timekeeping first (press A, or hold C for 1 second), then hold D for 3 seconds.';
            return null;
          },
          demo: [{ type: 'hold', button: 'D', seconds: 3 }],
          demoAfter: 1000
        },
        {
          title: 'Cancel second-hand sleep.',
          body: 'Hold <strong>D</strong> for 3 seconds again. The small-seconds hand jumps to the current second and resumes normal ticking. The hour, minute and date settings are unaffected.',
          promptTag: 'Hold 3 s',
          prompt: 'Hold D for 3 seconds again to wake the small-seconds hand.',
          actions: [holdAction('D', 3, 'Hold 3 s', { kind: 'primary' })],
          isDone: ({ d }) => d.mode === 'timekeeping' && !d.sleep,
          hint: ({ engine }) => engine.mode !== 'timekeeping'
            ? 'Return to Timekeeping first (hold C for 1 second if needed), then hold D for 3 seconds.'
            : null,
          demo: [{ type: 'hold', button: 'D', seconds: 3 }],
          demoAfter: 700
        }
      ],
      completion: () => ({
        title: 'Second-hand sleep checked.',
        body: 'Holding D for 3 seconds in Timekeeping Mode switches second-hand sleep on or off. While sleep is on, the small-seconds hand stays at 30 in Timekeeping Mode. Using Stopwatch, setting or alignment borrows the second hand for that operation; when the watch returns to Timekeeping, sleep still applies until it is cancelled with D.',
        next: { chapter: 'led-light', label: 'Next: Illumination (LED light)' }
      }),
      completionPrompt: (d) => ({
        tag: 'DONE',
        text: d.sleep
          ? 'Second-hand sleep is on. Hold D for 3 seconds in Timekeeping to cancel it.'
          : 'Second hand running normally. Continue to Illumination, or choose another section.'
      })
    },

    /* ── 06 · LED LIGHT ───────────────────────────────────────────────── */
    'led-light': {
      id: 'led-light', num: '06', name: 'LED light',
      title: 'Illumination (LED light)',
      lede: 'The LED light illuminates the dial for about 1.5 seconds with afterglow. Press B in Timekeeping or Stopwatch Mode to turn it on. Illumination is disabled while the hands are moving at high speed, and in setting or alignment screens B adjusts values instead.',
      steps: [
        {
          title: 'Turn on the light in Timekeeping.',
          body: 'Press <strong>B</strong> once. The dial lights up and fades after about 1.5 seconds. Pressing B again while lit restarts the illumination.',
          promptTag: 'Step 01',
          prompt: 'Press B to illuminate the dial.',
          actions: [tapAction('B', 'Press B', { kind: 'primary' })],
          isDone: ({ d }) => d.lightOn,
          hint: ({ engine }) => engine.mode === 'setting' || engine.mode === 'aligning'
            ? 'B adjusts values in this screen. Press A to exit first.'
            : null,
          demo: [{ type: 'tap', button: 'B' }],
          demoAfter: 1750
        },
        {
          title: 'Switch to Stopwatch Mode.',
          body: 'Press <strong>C</strong>. Illumination is also available in Stopwatch Mode and does not change the mode or the stopwatch reading.',
          promptTag: 'Step 02',
          prompt: 'Press C to enter Stopwatch Mode.',
          actions: [tapAction('C', 'Press C', { kind: 'primary' })],
          isDone: ({ d }) => d.mode === 'stopwatch',
          hint: ({ engine }) => {
            if (engine.mode === 'setting' || engine.mode === 'aligning') return 'Press A to exit this screen first.';
            if (engine.mode === 'timekeeping') return 'Press C to enter Stopwatch Mode.';
            return null;
          },
          demo: [{ type: 'tap', button: 'C' }],
          demoAfter: 500
        },
        {
          title: 'Use the light in Stopwatch Mode.',
          body: 'Press <strong>B</strong> again. The LED operates in the same way here. If the hands are moving at high speed, for example while returning to Timekeeping after a stopwatch reset, buttons other than C are briefly ignored.',
          promptTag: 'Step 03',
          prompt: 'Press B in Stopwatch Mode to illuminate the dial.',
          actions: [tapAction('B', 'Press B', { kind: 'primary' })],
          isDone: ({ d }) => d.mode === 'stopwatch' && d.lightOn,
          hint: ({ engine }) => engine.mode !== 'stopwatch'
            ? 'You are back in Timekeeping. Press C to enter Stopwatch Mode, then tap B.'
            : null,
          demo: [{ type: 'tap', button: 'B' }],
          demoAfter: 1750
        }
      ],
      completion: () => ({
        title: 'Illumination checked.',
        body: 'B lights the dial for about 1.5 seconds in Timekeeping and Stopwatch Mode. It is unavailable while the hands are moving at high speed, and B adjusts values inside setting and alignment screens.',
        next: { chapter: 'hand-shift', label: 'Next: Shifting the hands' }
      }),
      completionPrompt: (d) => ({
        tag: 'DONE',
        text: d.mode === 'stopwatch'
          ? 'Illumination works in Stopwatch Mode. Continue to Shifting the hands, or choose another section.'
          : 'Illumination checked. Continue to Shifting the hands, or choose another section.'
      })
    },

    /* ── 07 · HAND SHIFT ──────────────────────────────────────────────── */
    'hand-shift': {
      id: 'hand-shift', num: '07', name: 'Hand shift',
      cascade: true,
      title: 'Shifting the hands',
      lede: 'In Stopwatch Mode, the hour and minute hands can be moved temporarily out of the way so the small-seconds dial and the minutes window are easier to read. The hands swing up and left; timing and the measured values continue unchanged.',
      steps: [
        {
          title: 'Enter Stopwatch Mode.',
          body: 'Press <strong>C</strong> from Timekeeping to enter Stopwatch Mode. Hand shift is available only while the watch is in Stopwatch Mode.',
          promptTag: 'Step 01',
          prompt: 'Press C to enter Stopwatch Mode.',
          actions: [tapAction('C', 'Press C', { kind: 'primary' })],
          isDone: ({ d }) => d.mode === 'stopwatch',
          hint: ({ engine }) => engine.mode === 'timekeeping' ? 'Press C once to enter Stopwatch Mode.' : null,
          demo: [{ type: 'tap', button: 'C' }],
          demoAfter: 600
        },
        {
          title: 'Shift the hands out of the way.',
          body: 'While holding <strong>B</strong>, press <strong>C</strong>. The hour and minute hands swing up and left, clearing the window and the small-seconds dial. The stopwatch may be running or idle while shifted.',
          promptTag: 'Hold B + C',
          prompt: 'Hold B and press C to shift the hour and minute hands.',
          actions: [chordAction('Hold B, press C', { kind: 'primary' })],
          isDone: ({ d }) => d.mode === 'stopwatch' && d.shifted,
          hint: ({ engine }) => engine.mode !== 'stopwatch'
            ? 'You are back in Timekeeping. Press C to enter Stopwatch Mode first.'
            : null,
          demo: [{ type: 'chord' }],
          demoAfter: 700
        },
        {
          title: 'Return the hands to their normal positions.',
          body: 'While holding <strong>B</strong>, press <strong>C</strong> again. Pressing <strong>C</strong> to change mode also returns the hands automatically. If the watch is left shifted and untouched for about one hour, the hands return by themselves.',
          promptTag: 'Hold B + C',
          prompt: 'Hold B and press C again to return the hands.',
          actions: [chordAction('Hold B, press C', { kind: 'primary' })],
          isDone: ({ d }) => !d.shifted,
          hint: ({ engine }) => engine.mode !== 'stopwatch' ? 'Return to Stopwatch Mode with C, then repeat B + C if needed.' : null,
          demo: [{ type: 'chord' }],
          demoAfter: 650
        },
        {
          title: 'Return to Timekeeping.',
          body: 'With the stopwatch idle, press <strong>C</strong> to leave Stopwatch Mode. Holding C for 1 second also returns to Timekeeping from any state, resetting the stopwatch if it was running or paused.',
          promptTag: 'Step 04',
          prompt: 'Press C to return to Timekeeping Mode.',
          actions: [
            tapAction('C', 'Press C', { kind: 'primary' }),
            holdAction('C', 1, 'Hold 1 s')
          ],
          isDone: ({ d }) => d.mode === 'timekeeping',
          hint: ({ engine }) => engine.mode === 'stopwatch' ? 'If the stopwatch is running, hold C for 1 second to exit and reset.' : null,
          demo: [{ type: 'tap', button: 'C' }],
          demoAfter: 650
        }
      ],
      completion: () => ({
        title: 'Hands returned; Timekeeping restored.',
        body: 'Holding B and pressing C toggles hand shift in Stopwatch Mode. Changing mode with C, or holding C for 1 second, also restores the hands to their normal positions.',
        next: { chapter: 'reference', label: 'Open: Reference' }
      }),
      completionPrompt: (d) => ({
        tag: 'DONE',
        text: d.mode === 'timekeeping'
          ? 'Hands normal and Timekeeping restored. Open Reference, or choose another section.'
          : 'Hands restored. Press C while idle to return to Timekeeping, or open Reference.'
      })
    }
  };

  const CHAPTER_ORDER = ['timekeeping', 'stopwatch', 'set-time', 'alignment', 'battery-save', 'led-light', 'hand-shift'];

  /* ======================================================================
     PROPOSAL LABS — unofficial "multi-purpose seconds hand" concept
     ====================================================================== */
  const LEVEL_TEXT = {
    firmware: 'Firmware only',
    extended: 'Extended firmware',
    hardware: 'Hardware required'
  };

  function proposalModeAside(d, overrideModeId) {
    const p = d.proposal;
    if (!p) return '';
    const targetMeta = overrideModeId ? PROPOSAL_MODES.find((m) => m.id === overrideModeId) : null;
    const modeId = targetMeta ? targetMeta.id : p.modeId;
    const modeNum = targetMeta ? PROPOSAL_MODES.indexOf(targetMeta) + 1 : p.secondsMode;
    const modeName = targetMeta ? targetMeta.name : p.modeName;
    const level = targetMeta ? targetMeta.level : p.level;
    const savingMode = targetMeta ? targetMeta.saving : p.saving;
    const cadence = targetMeta ? targetMeta.cadence : p.cadence;
    const preview = !!targetMeta && p.modeId !== modeId;
    let live = '';
    let legend = '';
    let scope = '';
    switch (modeId) {
      case 'seconds':
        live = `Local time ${fmtTime24(d.clock)} · the hand ticks once per second.`;
        legend = '<span>Live seconds · 0–59 s</span>';
        scope = 'Firmware only. This is the familiar baseline; selecting other modes parks the hand and saves energy.';
        break;
      case 'ampm':
        live = `<strong>${p.ampm}</strong> · the hand points at <strong>${p.ampm === 'AM' ? '12' : '6'} o’clock</strong>.`;
        legend = '<span class="proposal-legend__on">12 = AM</span><span>6 = PM</span>';
        scope = 'Firmware only. Reuses the exact AM / PM positions the official setting screen already uses. The hand moves only at noon and midnight.';
        break;
      case 'weekday': {
        const days = [
          ['Sun', 0, '0/12'], ['Mon', 1, '1'], ['Tue', 2, '2'], ['Wed', 3, '3'],
          ['Thu', 4, '4'], ['Fri', 5, '5'], ['Sat', 6, '6']
        ];
        legend = days.map(([n, num, pos]) =>
          `<span class="wd-cell${p.weekdayNumber === num ? ' is-on' : ''}">${n}<b>${pos}</b></span>`
        ).join('');
        live = `<strong>${p.weekdayName}</strong> · hand at <strong>${weekdayClock(p.weekdayNumber)} o’clock</strong> (${p.weekdayNumber}).`;
        scope = 'Firmware only. Sunday = 12 (0), Monday = 1 … Saturday = 6. The hand steps once a day at the date change.';
        break;
      }
      case 'moon': {
        const cells = [
          [0, '12', 'New'], [3, '3', 'First quarter'], [6, '6', 'Full'], [9, '9', 'Last quarter']
        ];
        legend = cells.map(([clockPos, pos, label]) =>
          `<span class="moon-cell${Math.abs(p.moon.angle / 90 - clockPos) < 0.55 ? ' is-on' : ''}"><b>${pos}</b>${label}</span>`
        ).join('');
        live = `<strong>${p.moon.phaseName}</strong> · day ${p.moon.ageDays.toFixed(1)} of 29.53 · ${p.moon.illumination}% illuminated.`;
        scope = 'Firmware only. The watch computes the true lunar phase angle from its stored calendar/time and reference epoch using a standard lunar-phase formula with periodic corrections — no radio, app sync or calibration step is required. One full turn averages 29.53 days, so the hand advances about two ticks a day.';
        break;
      }
      case 'gmt': {
        const h = p.gmtHour;
        legend = [['12', '0 h'], ['3', '6 h'], ['6', '12 h'], ['9', '18 h']].map(([pos, label]) =>
          `<span class="scale-cell${Math.floor(h / 6) === [0, 1, 2, 3][['0 h', '6 h', '12 h', '18 h'].indexOf(label)] ? ' is-on' : ''}"><b>${pos}</b>${label}</span>`
        ).join('');
        live = `<strong>${p.gmtOffsetLabel} → ${pad(p.gmtHour)}:${pad(d.clock.minute)}</strong> · hand at ${p.gmtHour} h on the 24-hour scale (local ${fmtTime24(d.clock)}).`;
        scope = 'Extended firmware — same exterior hardware, new module program with a stored UTC offset. The bold 24H guide ring labels the scale; each hour is 15° (2.5 subdial ticks, half a normal clock-hour slot). Tap A in this mode to set the offset.';
        break;
      }
      case 'alarm': {
        live = p.alarm.enabled
          ? `<strong>${pad(p.alarm.hour)}:${pad(p.alarm.minute)} · ON</strong> · hand at ${p.alarm.hour} h; window shows minutes ${pad(p.alarm.minute)}.`
          : `<strong>${pad(p.alarm.hour)}:${pad(p.alarm.minute)} · OFF</strong> · window shows OFF.`;
        legend = '<span>Hand = hour (24H)</span><span>Window = minutes / OFF</span><span>Sounds = piezo buzzer</span>';
        scope = 'New hardware required: adds a piezo buzzer and driver to Module 5757 — an audible alarm cannot work on stock hardware through firmware alone. The bold 24H guide ring labels the scale; each hour is 15° (half a normal clock-hour slot). When the alarm time is reached the buzzer beeps for about 20 seconds; tap A to stop it sooner.';
        break;
      }
      case 'battery':
        legend = `<div class="batt-gauge"><div class="batt-gauge__track"><span style="width:${p.battery.percent}%"></span></div><div class="batt-gauge__scale"><span>12 · full</span><span>3 · half</span><span>6 · replace</span></div></div>`;
        live = `<strong>${p.battery.percent}% · ${p.battery.label}</strong> · hand on the right-half gauge (${Math.round(p.battery.angle)}° from 12).`;
        scope = 'True gauge needs voltage sensing hardware. A firmware-only version could only estimate from battery age/service use. 12 = full, 6 = empty / needs replacement.';
        break;
    }
    const saving = savingMode
      ? `<div class="saving-strip"><span class="saving-pill"><span class="save-batt" aria-hidden="true"></span>Battery-saving mode</span><span class="saving-strip__text">Hand parked · ${cadence.toLowerCase()} — no continuous ticking.</span></div>`
      : '';
    const revealing = p.reveal && p.reveal.active && !preview
      ? `<p class="proposal-reveal-note"><strong>Mode indicator:</strong> the hand is pausing at ${p.secondsMode} o’clock to show Mode ${p.secondsMode} of ${p.modeTotal} · ${p.modeName}. It moves to the live reading next.</p>`
      : '';
    const previewNote = preview
      ? `<p class="proposal-preview-note"><strong>Up next:</strong> hold D for 3 seconds to select Mode ${modeNum}. The reading below shows what the hand will display in that mode.</p>`
      : '';
    const label = preview
      ? `Up next · Mode ${modeNum} of ${p.modeTotal} · ${modeName}`
      : `Live mode ${modeNum} of ${p.modeTotal} · ${modeName}`;
    return `
      <div class="callout proposal-callout${savingMode ? ' proposal-callout--saving' : ''}">
        <span class="callout__label">${label}
          <span class="level-tag level-tag--${level}">${modeLevelTag(modeId, level)}</span>
        </span>
        ${previewNote}
        ${revealing}
        <p class="proposal-live">${live}</p>
        ${saving}
        <div class="proposal-legend">${legend}</div>
        <p class="proposal-scope">${scope}</p>
      </div>`;
  }

  function gmtLabAside(d) {
    const p = d.proposal;
    if (!p) return '';
    const s = d.mode === 'smart-setting' && p.smartSetting && p.smartSetting.kind === 'gmt' ? p.smartSetting : null;
    const offset = s ? s.draft.offset : p.gmtOffset;
    const previewHour = s ? s.previewHour : p.gmtHour;
    const label = `GMT${signed(offset)}`;
    return `
      <div class="callout proposal-callout">
        <span class="callout__label">Live preview <span class="level-tag level-tag--extended">Extended firmware</span></span>
        <p class="proposal-live"><strong>${label}</strong> · second zone <strong>${pad(previewHour)}:${pad(d.clock.minute)}</strong> · local ${fmtTime24(d.clock)}</p>
        <p class="proposal-scope">${s ? 'Setting is open — edits are not saved yet.' : 'Setting is closed. Saved offset is active.'} The bold 24H guide ring around the subdial labels 00/03/06/09/12/15/18/21, so each 15° step clearly reads as one hour rather than 30 minutes of a normal clock face.</p>
        <div class="proposal-legend">
          <span>12 → 0 h</span><span>3 → 6 h</span><span>6 → 12 h</span><span>9 → 18 h</span><span>Tap A · adjust · A saves</span>
        </div>
      </div>`;
  }

  function alarmLabAside(d) {
    const p = d.proposal;
    if (!p) return '';
    const s = d.mode === 'smart-setting' && p.smartSetting && p.smartSetting.kind === 'alarm' ? p.smartSetting : null;
    const a = s ? s.draft : p.alarm;
    return `
      <div class="callout proposal-callout">
        <span class="callout__label">Alarm state
          <span class="level-tag level-tag--hardware">Hardware required · buzzer</span>
        </span>
        <p class="proposal-live"><strong>${pad(a.hour)}:${pad(a.minute)} · ${a.enabled ? 'ON' : 'OFF'}</strong> · hand at ${a.hour} h · window ${a.enabled ? 'shows minutes' : 'shows OFF'}${s ? ` · editing ${s.label.toLowerCase()}` : ''}</p>
        <p class="proposal-scope">When ON, the window shows the alarm minutes; the hand points to the alarm hour on the bold 24H guide ring. At the set time the added piezo buzzer sounds a repeating beep for about 20 seconds, or until you tap A to stop it sooner; the dial keeps showing normal watch information. Tap A opens the three-field setup: hour → minute → on/off. <strong>Test alarm sound</strong> is a simulation helper using browser audio.</p>
        <div class="proposal-legend">
          <span>Hand = hour (24 h)</span><span>Window = minutes</span><span>Sounds = buzzer</span><span>Stop = tap A</span>
        </div>
      </div>`;
  }

  const helperAction = (label, helper, opts = {}) => ({
    keys: ['SIM'], label, kind: opts.kind || 'helper', repeat: false,
    gesture: { type: 'helper', helper }
  });

  function cycleEntryStep(targetNum, targetId, prevName, prevNum) {
    const mode = PROPOSAL_MODES[targetNum - 1];
    return {
      title: `Cycle into Mode ${targetNum} · ${mode.name}`,
      body: `The watch starts in <strong>${prevName}</strong> (Mode ${prevNum}). Hold <strong>D</strong> for 3 seconds in Timekeeping: the seconds hand makes one full clockwise turn, pauses at <strong>${targetNum} o’clock</strong> to show <strong>Mode ${targetNum} of 7 · ${mode.name}</strong>, then moves to the live ${mode.name} reading. Only the hand’s position and the window change — the dial itself carries no new labels.`,
      promptTag: 'Hold 3 s',
      prompt: `Hold D for 3 seconds to cycle from ${prevName} to ${mode.name} — watch for Mode ${targetNum} at ${targetNum} o’clock.`,
      aside: (d) => proposalModeAside(d, targetId),
      actions: [holdAction('D', 3, 'Hold 3 s', { kind: 'primary' })],
      isDone: ({ d }) => d.mode === 'timekeeping' && d.proposal && d.proposal.secondsMode === targetNum && !(d.proposal.reveal && d.proposal.reveal.active) && !d.locked,
      hint: ({ d, engine }) => {
        if (d.proposal && d.proposal.alarmSounding) return 'The alarm is sounding. Tap A to stop the buzzer first.';
        if (engine.mode !== 'timekeeping') return 'D-hold cycling works only in Timekeeping Mode. Hold C for 1 second to return, then hold D for 3 seconds.';
        if (d.proposal && d.proposal.reveal && d.proposal.reveal.active) return 'Watch the mode indicator: the hand pauses at the mode number, then moves to the live reading.';
        if (d.proposal && d.proposal.secondsMode !== targetNum) {
          const cur = d.proposal.secondsMode;
          const remaining = mod(targetNum - cur, PROPOSAL_MODES.length);
          return `You are on Mode ${cur} · ${d.proposal.modeName}. Hold D for 3 seconds to advance — ${remaining} more ${remaining === 1 ? 'hold' : 'holds'} to Mode ${targetNum} · ${mode.name}.`;
        }
        return null;
      },
      demo: [{ type: 'hold', button: 'D', seconds: 3 }],
      demoAfter: 750
    };
  }

  function modeAsideOrCurrent(d) {
    const p = d.proposal;
    if (!p) return '';
    if (p.alarmSounding) {
      return `
        <div class="callout proposal-callout proposal-callout--sounding">
          <span class="callout__label">Alarm sounding · piezo buzzer</span>
          <p class="proposal-live">Buzzer beeping · the dial keeps showing normal watch information.</p>
          <p class="proposal-scope">Tap <strong>A</strong> on the watch to stop the sound. B, C and D are ignored until the alarm stops.</p>
        </div>`;
    }
    return proposalModeAside(d);
  }

  const PROPOSAL_LABS = {
    seconds: {
      id: 'proposal-seconds', num: 'P', name: 'Proposal · Mode 1 Seconds', isProposal: true, modeId: 'seconds',
      title: 'Seconds mode',
      lede: 'The familiar running seconds hand, kept as Mode 1. This page starts in Alarm mode so you can watch the cycle wrap around: hold D for 3 seconds and the hand makes one full turn before ticking live again. The proposal keeps Seconds as the default after a battery change.',
      seed: { clockMs: Date.UTC(2026, 11, 21, 10, 8, 30), secondsMode: 7, gmtOffset: 0, batteryPercent: 100, alarm: { hour: 7, minute: 0, enabled: false } },
      steps: [
        cycleEntryStep(1, 'seconds', 'Alarm', 7)
      ],
      completion: () => ({
        title: 'Seconds mode — cycle complete.',
        body: 'Mode 1 is the normal ticking seconds hand. Alarm → Seconds wraps the seven-mode cycle: Seconds → AM / PM → Weekday → Moon phase → Battery → GMT → Alarm → Seconds. Second-hand sleep is intentionally removed, because parked modes such as AM / PM and Weekday already save energy while keeping the hand useful.',
        note: '<strong>Tier 1 · firmware update:</strong> Seconds, the D-hold cycle and the removal of sleep probably require only a firmware update of the existing watch — no new hardware. Pick another mode in the grid above to open its own page.',
        next: { chapter: 'proposal', lab: 'ampm', label: 'Next mode: AM / PM' }
      }),
      completionPrompt: () => ({ tag: 'DONE', text: 'Mode 1 · Seconds is active and ticking. Pick another mode above, or continue to AM / PM.' })
    },

    ampm: {
      id: 'proposal-ampm', num: 'P', name: 'Proposal · Mode 2 AM / PM', isProposal: true, modeId: 'ampm',
      title: 'AM / PM mode',
      lede: 'In AM / PM mode the seconds hand becomes a simple day-period flag: 12 o’clock for AM, 6 o’clock for PM. It is the same convention the official time-setting screen already uses, so the hand moves twice a day instead of every second. Firmware only.',
      seed: { clockMs: Date.UTC(2026, 11, 21, 10, 8, 30), secondsMode: 1, gmtOffset: 0, batteryPercent: 100, alarm: { hour: 7, minute: 0, enabled: false } },
      steps: [
        cycleEntryStep(2, 'ampm', 'Seconds', 1),
        {
          title: 'Cross noon with the simulation helper.',
          body: 'The simulated clock starts at 10:08 AM, so the hand rests at <strong>12 o’clock</strong>. Simulation controls are not watch buttons — here they let you skip ahead. Press <strong>Simulate · +12 hours</strong>: the clock jumps to 22:08 and the hand swings to <strong>6 o’clock = PM</strong>. The window keeps showing the date.',
          aside: proposalModeAside,
          promptTag: 'Simulate',
          prompt: 'Press “+12 hours” to move from AM to PM and watch the hand swing to 6 o’clock.',
          actions: [helperAction('+12 hours', 'plus12h', { kind: 'primary' })],
          isDone: ({ d }) => d.mode === 'timekeeping' && d.proposal && d.proposal.modeId === 'ampm' && d.proposal.ampm === 'PM',
          hint: ({ d, engine }) => {
            if (engine.mode !== 'timekeeping' || !d.proposal || d.proposal.modeId !== 'ampm') return 'Return to AM / PM mode with the D-hold cycle or the mode grid, then use the +12 hours helper.';
            if (d.proposal.ampm === 'AM') return 'Still AM · press “+12 hours” to cross noon and flip the hand to 6 o’clock.';
            return null;
          },
          demo: [{ type: 'helper', helper: 'plus12h', settle: 420 }],
          demoAfter: 900
        }
      ],
      completion: () => ({
        title: 'AM / PM mode checked.',
        body: 'The hand points at 12 for AM and 6 for PM, flipping only at noon and midnight. That is two motor steps a day while still showing useful information. Under the hood this is simple firmware logic from the existing 24-hour clock; no new parts are required.',
        note: 'The +12 hours control is a simulation helper, not a watch button. On the real watch this mode updates by itself at noon and midnight.',
        next: { chapter: 'proposal', lab: 'weekday', label: 'Next mode: Weekday' }
      }),
      completionPrompt: (d) => {
        const p = d.proposal;
        return { tag: 'DONE', text: `AM / PM mode is ${p ? p.ampm : 'active'} (hand at ${p && p.ampm === 'PM' ? '6' : '12'} o’clock). Pick another mode above, or continue to Weekday.` };
      }
    },

    weekday: {
      id: 'proposal-weekday', num: 'P', name: 'Proposal · Mode 3 Weekday', isProposal: true, modeId: 'weekday',
      title: 'Weekday mode',
      lede: 'Weekday mode points the seconds hand at a clock position: Sunday = 12 (0), Monday = 1, Tuesday = 2 … Saturday = 6. The hand parks for almost the whole day and steps once at the date change. The calendar already tracks the weekday internally, so this is firmware only.',
      seed: { clockMs: Date.UTC(2026, 11, 21, 10, 8, 30), secondsMode: 2, gmtOffset: 0, batteryPercent: 100, alarm: { hour: 7, minute: 0, enabled: false } },
      steps: [
        cycleEntryStep(3, 'weekday', 'AM / PM', 2),
        {
          title: 'Step to the next day.',
          body: 'The simulated date is Monday, 21 December 2026, so the hand points at <strong>1 o’clock = Monday</strong>. Press <strong>Simulate · +1 day</strong>: the date rolls to Tuesday and the hand steps one position to <strong>2 o’clock</strong>. The hand makes that single move each midnight.',
          aside: proposalModeAside,
          promptTag: 'Simulate',
          prompt: 'Press “+1 day” to advance from Monday (1) to Tuesday (2).',
          actions: [helperAction('+1 day', 'plus1day', { kind: 'primary' })],
          isDone: ({ d }) => d.mode === 'timekeeping' && d.proposal && d.proposal.modeId === 'weekday' && d.proposal.weekdayNumber === 2,
          hint: ({ d, engine }) => {
            if (engine.mode !== 'timekeeping' || !d.proposal || d.proposal.modeId !== 'weekday') return 'Return to Weekday mode with the D-hold cycle or the mode grid, then use the +1 day helper.';
            if (d.proposal.weekdayNumber === 1) return 'Still Monday · press “+1 day” to step the hand to 2 o’clock.';
            return null;
          },
          demo: [{ type: 'helper', helper: 'plus1day', settle: 420 }],
          demoAfter: 900
        }
      ],
      completion: () => ({
        title: 'Weekday mode checked.',
        body: 'Clock positions 12 and 1–6 map to Sunday–Saturday: Sunday = 12 (0), Monday = 1 … Saturday = 6. The hand moves once per day, saving the second-hand motor for the other 23 hours while still telling you the day. The watch’s calendar already knows the weekday, so no hardware change is involved.',
        note: 'Design choice shown here: Sunday = 12 (0), Monday = 1 … Saturday = 6. Modes 2–4 are the proposal’s battery-saving group: the hand is parked between updates. +1 day is a simulation helper, not a watch control.',
        next: { chapter: 'proposal', lab: 'moon', label: 'Next mode: Moon phase' }
      }),
      completionPrompt: (d) => {
        const p = d.proposal;
        const n = p ? p.weekdayNumber : 1;
        return { tag: 'DONE', text: `Weekday mode shows ${p ? p.weekdayName : 'today'} at ${weekdayClock(n)} o’clock (${n}). Pick another mode above, or continue to Moon phase.` };
      }
    },

    moon: {
      id: 'proposal-moon', num: 'P', name: 'Proposal · Mode 4 Moon phase', isProposal: true, modeId: 'moon',
      title: 'Moon phase mode',
      lede: 'Moon phase turns the whole subdial into a lunar cycle: 12 = new moon, 3 = first quarter, 6 = full moon and 9 = last quarter. The firmware computes the phase angle from the watch’s stored calendar/time and reference epoch using a standard lunar-phase formula with periodic corrections. The hand averages about two ticks a day, and no radio, app sync or calibration step is required. Firmware only.',
      seed: { clockMs: Date.UTC(2026, 11, 21, 10, 8, 30), secondsMode: 3, gmtOffset: 0, batteryPercent: 100, alarm: { hour: 7, minute: 0, enabled: false } },
      steps: [
        cycleEntryStep(4, 'moon', 'Weekday', 3),
        {
          title: 'Advance the lunar cycle.',
          body: 'At this simulated date the hand sits around <strong>4:45</strong>, showing a <strong>waxing gibbous</strong> moon (about 90% lit). Press <strong>Simulate · +1 day</strong> (or <strong>+1 week</strong>) to watch it creep clockwise. The cycle averages 29.53 days, so one day is roughly 12° — about two small ticks. The firmware calculates the phase from the stored calendar/time and reference epoch with standard periodic lunar corrections, so the visible phase hand needs no ongoing sync.',
          aside: proposalModeAside,
          promptTag: 'Simulate',
          prompt: 'Press “+1 day” or “+1 week” to advance the moon-phase hand.',
          actions: [
            helperAction('+1 day', 'plus1day', { kind: 'primary' }),
            helperAction('+1 week', 'plus1week')
          ],
          isDone: ({ d }) => d.mode === 'timekeeping' && d.proposal && d.proposal.modeId === 'moon' && d.clock.day !== 21,
          hint: ({ d, engine }) => {
            if (engine.mode !== 'timekeeping' || !d.proposal || d.proposal.modeId !== 'moon') return 'Return to Moon phase mode with the D-hold cycle or the mode grid, then use a time helper.';
            if (d.clock.day === 21) return 'Press a simulation helper to advance the lunar cycle.';
            return null;
          },
          demo: [{ type: 'helper', helper: 'plus1day', settle: 420 }],
          demoAfter: 900
        }
      ],
      completion: () => ({
        title: 'Moon phase mode checked.',
        body: '12 = new moon, 3 = first quarter, 6 = full moon, 9 = last quarter; the cycle averages 29.53 days and the hand moves roughly 2 ticks a day, parking for long stretches and saving energy. The firmware calculates the phase angle from the stored calendar/time and reference epoch using a standard lunar-phase formula with periodic corrections — no radio, app sync or calibration step is needed.',
        note: 'Battery-saving group: Modes 2, 3 and 4 park the seconds hand and move it only when their value changes. Time helpers are simulation only, not watch controls.',
        next: { chapter: 'proposal', lab: 'battery', label: 'Next mode: Battery' }
      }),
      completionPrompt: (d) => {
        const p = d.proposal;
        return { tag: 'DONE', text: `Moon phase mode: ${p ? p.moon.phaseName : 'phase'} at day ${p ? p.moon.ageDays.toFixed(1) : '—'} of 29.53. Pick another mode above, or continue to Battery.` };
      }
    },

    battery: {
      id: 'proposal-battery', num: 'P', name: 'Proposal · Mode 5 Battery', isProposal: true, modeId: 'battery',
      title: 'Battery mode — 12 full to 6 empty',
      lede: 'Battery is Mode 5, ahead of GMT. It turns the right half of the subdial into a fuel gauge: 12 o’clock = full, 3 o’clock = half, 6 o’clock = empty / needs replacement. The hand is static until the level changes. A trustworthy gauge needs voltage-sensing hardware; without it, firmware could only estimate from battery age or service use. This page starts in Moon phase; hold D to cycle into Battery, simulated full and drainable in 25% steps.',
      seed: { clockMs: Date.UTC(2026, 11, 21, 10, 8, 30), secondsMode: 4, gmtOffset: 0, batteryPercent: 100, alarm: { hour: 7, minute: 0, enabled: false } },
      steps: [
        cycleEntryStep(5, 'battery', 'Moon phase', 4),
        {
          title: 'Drain from full to low.',
          body: 'At <strong>100%</strong> the hand sits at <strong>12 o’clock = Full</strong>. Each press of <strong>Simulate · Drain 25%</strong> lowers the simulated level one quarter: 75% (Good) at 45°, 50% (Low) at 3 o’clock, then 25% (<strong>Needs replacement</strong>) at 135°. Press it <strong>three times</strong> to reach 25%.',
          aside: proposalModeAside,
          promptTag: 'Simulate',
          prompt: 'Press “Drain 25%” three times to move from 100% Full to 25% Needs replacement.',
          actions: [helperAction('Drain 25%', 'drainBattery', { kind: 'primary' })],
          isDone: ({ d }) => d.mode === 'timekeeping' && d.proposal && d.proposal.modeId === 'battery' && d.proposal.battery.percent === 25,
          hint: ({ d, engine }) => {
            if (engine.mode !== 'timekeeping' || !d.proposal || d.proposal.modeId !== 'battery') return 'Return to Battery mode with the D-hold cycle or the mode grid, then use Drain 25%.';
            if (d.proposal.battery.percent > 25) return `Battery is at ${d.proposal.battery.percent}% · press “Drain 25%” again to reach 25%.`;
            return null;
          },
          demo: [
            { type: 'helper', helper: 'drainBattery', settle: 320 },
            { type: 'helper', helper: 'drainBattery', settle: 320 },
            { type: 'helper', helper: 'drainBattery', settle: 420 }
          ],
          demoAfter: 850
        },
        {
          title: 'Reach empty at 6 o’clock.',
          body: 'One more drain takes <strong>25% → 0%</strong>: the hand descends from 135° to <strong>180° = 6 o’clock</strong> and the label reads <strong>Needs replacement</strong>. That is the full right-half gauge: 12 o’clock is full and 6 o’clock is empty. In a real product, a voltage sensor would decide when the hand steps down; without sensing hardware, firmware could only estimate.',
          aside: proposalModeAside,
          promptTag: 'Simulate',
          prompt: 'Press “Drain 25%” once more to bring the hand to 6 o’clock = empty.',
          actions: [helperAction('Drain 25%', 'drainBattery', { kind: 'primary' })],
          isDone: ({ d }) => d.mode === 'timekeeping' && d.proposal && d.proposal.modeId === 'battery' && d.proposal.battery.percent === 0,
          hint: ({ d, engine }) => {
            if (engine.mode !== 'timekeeping' || !d.proposal || d.proposal.modeId !== 'battery') return 'Return to Battery mode with the D-hold cycle or the mode grid, then use Drain 25%.';
            if (d.proposal.battery.percent !== 0) return `Battery is at ${d.proposal.battery.percent}% · one more Drain 25% reaches 6 o’clock.`;
            return null;
          },
          demo: [{ type: 'helper', helper: 'drainBattery', settle: 420 }],
          demoAfter: 900
        }
      ],
      completion: () => ({
        title: 'Battery mode checked — 12 full to 6 empty.',
        body: 'The right half of the subdial is a fuel gauge: 12 o’clock = full, 3 o’clock = half, 6 o’clock = empty / needs replacement. The hand stays still between level changes, so this mode costs no continuous motor activity. Together with battery-saving Modes 2–4 it replaces the old second-hand sleep.',
        note: '<strong>Bigger change:</strong> a truthful gauge needs voltage-sensing hardware. A firmware-only version could only estimate from age or usage. Drain 25% is a simulation helper, not a watch control.',
        next: { chapter: 'proposal', lab: 'gmt', label: 'Next mode: GMT' }
      }),
      completionPrompt: (d) => {
        const p = d.proposal;
        const batt = p && p.battery ? `${p.battery.percent}% · ${p.battery.label}` : 'Battery gauge';
        return { tag: 'DONE', text: `Battery mode: ${batt}. Pick another mode above, or continue to GMT.` };
      }
    },

    gmt: {
      id: 'proposal-gmt', num: 'P', name: 'Proposal · Mode 6 GMT', isProposal: true, modeId: 'gmt',
      title: 'GMT mode — a second time zone',
      lede: 'GMT is Mode 6, after Battery. It turns the subdial into a 24-hour scale for a second time zone: 12 = 0 h, 3 = 6 h, 6 = 12 h, 9 = 18 h. It steps once an hour and is configured by tapping A in GMT mode. This is a step beyond a simple firmware tweak: the same exterior hardware would need a new module program with a stored UTC offset — not a field update to an existing Module 5757.',
      seed: { clockMs: Date.UTC(2026, 11, 21, 10, 8, 30), secondsMode: 5, gmtOffset: 0, batteryPercent: 100, alarm: { hour: 7, minute: 0, enabled: false } },
      helpers: [
        { id: 'plus1h', label: '+1 hour', title: 'Advance the simulated clock by one hour' },
        { id: 'plus12h', label: '+12 hours', title: 'Advance the simulated clock by 12 hours' }
      ],
      steps: [
        cycleEntryStep(6, 'gmt', 'Battery', 5),
        {
          title: 'Open the GMT offset setting.',
          body: 'In GMT mode, <strong>tap A briefly</strong>. Short-press A is unused in Timekeeping today, so it becomes “configure the active editable mode”. The official holds stay untouched: A for 2 seconds still opens time setting and 5 seconds still opens alignment. Inside, the window rolls signed offsets and the hand previews the second-zone hour.',
          aside: gmtLabAside,
          promptTag: 'Step 02',
          prompt: 'Tap A briefly to open the GMT offset setting.',
          actions: [tapAction('A', 'Tap A · Set GMT', { kind: 'primary' })],
          isDone: ({ d }) => d.mode === 'smart-setting' && d.proposal && d.proposal.smartSetting && d.proposal.smartSetting.kind === 'gmt',
          hint: ({ d, engine }) => {
            if (engine.mode === 'stopwatch') return 'Press C to return to Timekeeping, then tap A.';
            if (d.proposal && d.proposal.secondsMode !== 6 && engine.mode === 'timekeeping') return 'You left GMT mode. Hold D for 3 seconds until Mode 6 · GMT returns, then tap A.';
            return null;
          },
          demo: [{ type: 'tap', button: 'A' }],
          demoAfter: 700
        },
        {
          title: 'Set the offset to UTC+5.',
          body: 'Press <strong>D</strong> to move the offset forward by one hour and <strong>B</strong> to move it back; hold either to repeat. The window rolls signed offsets — top is the next value, centre is current — while the seconds hand previews the resulting second-zone hour on the 24-hour scale. Move from GMT+0 to <strong>GMT+5</strong>.',
          aside: gmtLabAside,
          promptTag: 'Adjust',
          prompt: 'Set the offset to GMT+5 with D.',
          expectsAdjust: true,
          actions: [
            tapAction('D', '+1 h', { repeat: true }),
            tapAction('B', '−1 h', { repeat: true })
          ],
          isDone: ({ d }) => d.mode === 'smart-setting' && d.proposal && d.proposal.smartSetting && d.proposal.smartSetting.kind === 'gmt' && d.proposal.smartSetting.draft.offset === 5,
          hint: ({ d, engine }) => {
            if (engine.mode !== 'smart-setting') return 'GMT setting closed. Tap A to open it again; nothing was saved.';
            const s = d.proposal && d.proposal.smartSetting;
            if (s && s.kind === 'gmt' && s.draft.offset !== 5) return `Offset is GMT${signed(s.draft.offset)} · press D to reach GMT+5.`;
            return null;
          },
          demo: [
            { type: 'tap', button: 'D' }, { type: 'tap', button: 'D' }, { type: 'tap', button: 'D' },
            { type: 'tap', button: 'D' }, { type: 'tap', button: 'D' }
          ],
          demoAfter: 650
        },
        {
          title: 'Save and read the second time zone.',
          body: 'Press <strong>A</strong> to save. In Timekeeping the main hands keep showing local time (10:08), while the seconds hand points to the second-zone hour: local 10 + 5 = <strong>15 h</strong>, so the hand rests a little past the 3 o’clock position on the 24-hour scale. The window returns to the date; the hand will step once an hour.',
          aside: gmtLabAside,
          promptTag: 'Step 04',
          prompt: 'Tap A to save GMT+5 and return to Timekeeping.',
          actions: [tapAction('A', 'Tap A · Save', { kind: 'primary' })],
          isDone: ({ d, res }) => d.mode === 'timekeeping' && res && res.action === 'finish-smart-setting' && d.proposal && d.proposal.secondsMode === 6,
          hint: ({ res }) => res && res.action === 'cancel-to-timekeeping'
            ? 'Setting cancelled; GMT+5 was not saved. Reset this mode or tap A to try again.'
            : null,
          demo: [{ type: 'tap', button: 'A' }],
          demoAfter: 900
        }
      ],
      completion: () => ({
        title: 'GMT mode checked — GMT+5 saved.',
        body: 'Short-press A opens the editable mode’s setup; B / D adjust, C moves to the next field, A saves and hold C cancels — the exact grammar of the official time and alignment screens. While editing, the seconds hand previewed the second-zone hour and the window rolled signed offsets. After saving, the hand steps once per hour while local time continues normally.',
        note: '<strong>Extended firmware:</strong> needs a new module program with stored offset settings. Same case, dial and buttons, but treat it as a future module revision rather than a firmware update to an existing Module 5757. The +1 hour helper shows how the hand advances on the 24-hour scale.',
        next: { chapter: 'proposal', lab: 'alarm', label: 'Next mode: Alarm' }
      }),
      completionPrompt: (d) => {
        const p = d.proposal;
        const summary = p ? `${p.gmtOffsetLabel} · second zone ${pad(p.gmtHour)}:${pad(d.clock.minute)}` : 'GMT saved';
        return { tag: 'DONE', text: `GMT mode: ${summary}. Pick another mode above, or continue to Alarm.` };
      }
    },

    alarm: {
      id: 'proposal-alarm', num: 'P', name: 'Proposal · Mode 7 Alarm', isProposal: true, modeId: 'alarm',
      title: 'Alarm mode — audible alarm, new hardware',
      lede: 'Alarm mode shows the alarm hour on the bold 24H guide ring while the window shows minutes (or OFF). A proper audible alarm needs new hardware: this proposal adds a piezo buzzer and driver to Module 5757, because stock Module 5757 cannot make sound through firmware alone. At the set time the buzzer sounds a repeating beep for about 20 seconds, and tapping A stops it sooner. The page starts in GMT mode at 06:58; cycle into Alarm mode and set 07:00 ON.',
      seed: { clockMs: Date.UTC(2026, 11, 21, 6, 58, 0), secondsMode: 6, gmtOffset: 0, batteryPercent: 100, alarm: { hour: 6, minute: 58, enabled: false } },
      helpers: [
        { id: 'testAlarmSound', label: 'Test alarm sound', title: 'Simulation helper: play the audible alarm beep pattern now (browser audio)' }
      ],
      steps: [
        cycleEntryStep(7, 'alarm', 'GMT', 6),
        {
          title: 'Open the alarm setting.',
          body: 'In Alarm mode, <strong>tap A briefly</strong>. The same gesture used for GMT opens the active mode’s setup. The setup has three fields, visited with <strong>C</strong>: hour → minute → on / off.',
          aside: alarmLabAside,
          promptTag: 'Step 02',
          prompt: 'Tap A briefly to open the alarm setting.',
          actions: [tapAction('A', 'Tap A · Set alarm', { kind: 'primary' })],
          isDone: ({ d }) => d.mode === 'smart-setting' && d.proposal && d.proposal.smartSetting && d.proposal.smartSetting.kind === 'alarm',
          hint: ({ d, engine }) => {
            if (engine.mode === 'stopwatch') return 'Press C to return to Timekeeping, then tap A.';
            if (d.proposal && d.proposal.secondsMode !== 7 && engine.mode === 'timekeeping') return 'You left Alarm mode. Hold D for 3 seconds until Mode 7 · Alarm returns, then tap A.';
            return null;
          },
          demo: [{ type: 'tap', button: 'A' }],
          demoAfter: 700
        },
        {
          title: 'Set the alarm hour.',
          body: 'The seconds hand points to the alarm hour on the same 24-hour scale as GMT; the window rolls 2-digit hours. <strong>D</strong> advances the hour and <strong>B</strong> moves it back. Press <strong>D</strong> once to change 06 → 07, then press <strong>C</strong> for minutes.',
          aside: alarmLabAside,
          promptTag: 'Adjust + C',
          prompt: 'Set the hour to 07 with D, then press C.',
          expectsAdjust: true,
          actions: [
            tapAction('D', '+1 hour', { repeat: true }),
            tapAction('B', '−1 hour', { repeat: true }),
            tapAction('C', 'Next: minute', { kind: 'primary' })
          ],
          isDone: ({ d }) => d.mode === 'smart-setting' && d.proposal && d.proposal.smartSetting && d.proposal.smartSetting.kind === 'alarm' && d.proposal.smartSetting.phase === 'minute',
          hint: ({ d, engine }) => {
            if (engine.mode !== 'smart-setting') return 'Alarm setting closed. Tap A to open it again; nothing was saved.';
            const s = d.proposal && d.proposal.smartSetting;
            if (s && s.kind === 'alarm' && s.phase === 'hour' && s.draft.hour !== 7) return `Hour is ${pad(s.draft.hour)} · press D to reach 07, then press C.`;
            return null;
          },
          demo: [{ type: 'tap', button: 'D' }, { type: 'tap', button: 'C' }],
          demoAfter: 650
        },
        {
          title: 'Set the alarm minute.',
          body: 'The seconds hand stays on the alarm hour; the window now rolls minutes <strong>00–59</strong>. From 58, press <strong>D</strong> twice to reach <strong>00</strong>, then press <strong>C</strong> for the on / off field.',
          aside: alarmLabAside,
          promptTag: 'Adjust + C',
          prompt: 'Set the minute to 00 with D, then press C.',
          expectsAdjust: true,
          actions: [
            tapAction('D', '+1 minute', { repeat: true }),
            tapAction('B', '−1 minute', { repeat: true }),
            tapAction('C', 'Next: on / off', { kind: 'primary' })
          ],
          isDone: ({ d }) => d.mode === 'smart-setting' && d.proposal && d.proposal.smartSetting && d.proposal.smartSetting.kind === 'alarm' && d.proposal.smartSetting.phase === 'enabled',
          hint: ({ d, engine }) => {
            if (engine.mode !== 'smart-setting') return 'Alarm setting closed. Tap A to open it again; nothing was saved.';
            const s = d.proposal && d.proposal.smartSetting;
            if (s && s.kind === 'alarm' && s.phase === 'minute' && s.draft.minute !== 0) return `Minute is ${pad(s.draft.minute)} · press D to reach 00, then press C.`;
            return null;
          },
          demo: [{ type: 'tap', button: 'D' }, { type: 'tap', button: 'D' }, { type: 'tap', button: 'C' }],
          demoAfter: 650
        },
        {
          title: 'Turn the alarm ON.',
          body: 'The window now shows <strong>ON</strong> or <strong>OFF</strong> with a dot above and below. Press <strong>D</strong> or <strong>B</strong> to toggle it. The hand continues pointing at the alarm hour; when enabled, the normal Alarm mode window will show the minute value instead of OFF.',
          aside: alarmLabAside,
          promptTag: 'Adjust',
          prompt: 'Press D to switch the alarm ON.',
          expectsAdjust: true,
          actions: [
            tapAction('D', 'Toggle on / off', { kind: 'primary' }),
            tapAction('B', 'Toggle on / off')
          ],
          isDone: ({ d }) => d.mode === 'smart-setting' && d.proposal && d.proposal.smartSetting && d.proposal.smartSetting.kind === 'alarm' && d.proposal.smartSetting.phase === 'enabled' && d.proposal.smartSetting.draft.enabled === true,
          hint: ({ d, engine }) => {
            if (engine.mode !== 'smart-setting') return 'Alarm setting closed. Tap A to open it again; nothing was saved.';
            const s = d.proposal && d.proposal.smartSetting;
            if (s && s.kind === 'alarm' && s.phase === 'enabled' && !s.draft.enabled) return 'Window shows OFF · press D or B to switch it ON.';
            return null;
          },
          demo: [{ type: 'tap', button: 'D' }],
          demoAfter: 650
        },
        {
          title: 'Save the alarm, then test the sound.',
          body: 'Press <strong>A</strong> to save. In Timekeeping, Alarm mode now shows <strong>07:00</strong> with the window showing the minute value. Use the <strong>Test alarm sound</strong> simulation helper below to hear the repeating piezo-buzzer beep (browser audio simulates the added hardware). <strong>Tap A</strong> on the watch to stop the sound.',
          aside: alarmLabAside,
          promptTag: 'Step 06',
          prompt: 'Tap A to save. Then, if you like, press “Test alarm sound” below to hear the buzzer pattern.',
          actions: [tapAction('A', 'Tap A · Save', { kind: 'primary' })],
          isDone: ({ d, res }) => d.mode === 'timekeeping' && res && res.action === 'finish-smart-setting' && d.proposal && d.proposal.secondsMode === 7,
          hint: ({ res }) => res && res.action === 'cancel-to-timekeeping'
            ? 'Setting cancelled; the alarm was not saved. Reset this mode or tap A to try again.'
            : null,
          demo: [{ type: 'tap', button: 'A' }],
          demoAfter: 800
        }
      ],
      completion: () => ({
        title: 'Alarm mode checked — 07:00 saved.',
        body: 'The setup follows the watch’s familiar grammar: A opens and saves, D / B adjust, C moves through hour → minute → on / off, and holding C cancels. At the alarm time the added piezo buzzer sounds a repeating beep for about 20 seconds; tapping A stops it sooner. While it sounds, B/C/D are ignored and the dial keeps showing normal watch information. After stopping, the selected seconds-hand mode resumes.',
        note: '<strong>New hardware required:</strong> an audible daily alarm needs a piezo buzzer and driver added to Module 5757. It cannot be delivered by firmware alone on stock hardware. Press <strong>Test alarm sound</strong> above (simulation only, browser audio) to hear the beep pattern, then tap A on the watch to stop it.',
        next: { chapter: 'proposal', lab: 'seconds', label: 'Back to Mode 1: Seconds' }
      }),
      completionPrompt: (d) => {
        if (d.proposal && d.proposal.alarmSounding) return { tag: 'SOUNDING', text: 'Alarm sounding · simulated piezo buzzer beep · tap A on the watch to stop it.' };
        return { tag: 'DONE', text: 'Alarm saved. Press “Test alarm sound” below to hear the beep and tap A to stop it. Pick another mode above, or wrap back to Seconds.' };
      }
    },


  };

  /* ======================================================================
     COACH RENDER
     ====================================================================== */
  function actionChipHTML(action, index, extraClass, extraAttrs) {
    const keys = action.keys.map((k) => `<span class="keycap">${k}</span>`).join('<span class="action-chip__plus" aria-hidden="true">+</span>');
    const repeat = action.repeat ? ' data-repeat="true" title="Click once, or press and hold to repeat" aria-description="Press and hold to repeat"' : '';
    const cls = ['action-chip', action.kind === 'primary' ? 'action-chip--primary' : action.kind === 'helper' ? 'action-chip--helper' : '', extraClass || ''].filter(Boolean).join(' ');
    return `<button type="button" class="${cls}" data-action-index="${index}"${repeat}${extraAttrs ? ' ' + extraAttrs : ''}>
      <span class="action-chip__keys">${keys}</span><span>${action.label}</span>${action.repeat ? '<span class="action-chip__repeat" aria-hidden="true">↻</span>' : ''}
    </button>`;
  }

  function renderStepAside(step, d) {
    if (!step.aside) return '';
    return typeof step.aside === 'function' ? step.aside(d) : step.aside;
  }

  function hintHTML(h) {
    if (!h) return '';
    const good = h.tone === 'good';
    return `<div class="hint ${good ? 'is-good' : ''}" role="status">${good ? ICON.good : ICON.warn}<span>${h.text}</span></div>`;
  }

  function helperButtonsHTML(ch) {
    if (!ch.helpers || !ch.helpers.length) return '';
    return `
      <div class="sim-helpers">
        <div class="sim-helpers__head">
          <span class="sim-helpers__tag">Simulation only</span>
          <span>Not watch controls — these only advance the proposal demo.</span>
        </div>
        <div class="sim-helpers__row">
          ${ch.helpers.map((h) => `<button type="button" class="helper-chip" data-helper="${h.id}" title="${h.title || ''}">${h.label}</button>`).join('')}
        </div>
      </div>`;
  }

  function proposalLabBarHTML() {
    const desc = {
      seconds: 'Live seconds · no setup',
      ampm: '12 AM · 6 PM · no setup',
      weekday: '12 Sun · 1–6 Mon–Sat · no setup',
      moon: 'Calculated phase · no setup',
      battery: '12 full · 6 empty · no setup',
      gmt: '24 h · Tap A to set',
      alarm: '24 h · Tap A to set'
    };
    return `
      <section class="proposal-mode-panel" aria-label="Proposal modes">
        <div class="proposal-mode-panel__head">
          <span class="proposal-mode-panel__title">Proposal modes · choose one</span>
          <span class="proposal-mode-panel__note"><span class="save-batt save-batt--inline" aria-hidden="true"></span>Modes 2–4 are battery-saving: hand parked, no continuous ticking</span>
        </div>
        <div class="proposal-mode-grid" role="group" aria-label="Proposal mode pages">
          ${PROPOSAL_MODES.map((m, i) => {
            const active = proposalLab === m.id;
            const levelLabel = modeLevelTag(m.id, m.level);
            const savingTag = m.saving ? '<span class="save-tag"><span class="save-batt" aria-hidden="true"></span>Battery-saving</span>' : '';
            return `<button type="button" class="pmode-card${active ? ' is-active' : ''}${m.saving ? ' is-saving' : ''}" data-proposal-mode="${m.id}" aria-pressed="${active ? 'true' : 'false'}">
              <span class="pmode-card__top"><span class="pmode-card__num">${i + 1}</span><span class="level-tag level-tag--${m.level}">${levelLabel}</span></span>
              <span class="pmode-card__name">${m.name}</span>
              <span class="pmode-card__desc">${desc[m.id]}</span>
              ${savingTag}
            </button>`;
          }).join('')}
        </div>
      </section>`;
  }

  function appendProposalBrief() {
    if (!dom.briefTemplate || !dom.coachContent) return;
    dom.coachContent.appendChild(dom.briefTemplate.content.cloneNode(true));
  }

  function renderCoach(opts = {}) {
    const ch = getCurrentChapter();
    if (!ch) return;
    const content = dom.coachContent;
    if (demoRunning && !completed) {
      // Demo runs on the current step; keep the rendered step synced.
    }
    const hadFocus = content.contains(document.activeElement);
    const d = engine.getDisplay(Date.now());
    const labBar = ch.isProposal ? proposalLabBarHTML() : '';
    const head = `
      ${labBar}
      <header class="coach-head">
        <p class="kicker"><span class="kicker__num">${ch.num}</span> ${ch.name} · ${ch.steps.length} steps</p>
        <h2 class="coach-title">${ch.title}</h2>
        <p class="coach-lede">${ch.lede}</p>
      </header>`;

    if (completed) {
      const comp = ch.completion(d);
      const dots = `<span class="kicker__num" aria-hidden="true">✓</span>`;
      const bonus = comp.bonus ? `
        <div class="complete-card__bonus">
          <h4>${comp.bonusTitle}</h4>
          <p>${comp.bonusText}</p>
          <div class="actions">
            ${actionChipHTML(chordAction(d.shifted ? 'Bring hands back' : 'Shift hands', { kind: 'accent' }), -1, 'action-chip--accent', 'data-coach-action="bonus-shift"')}
          </div>
        </div>` : '';
      const compMode = ch.isProposal && ch.modeId ? PROPOSAL_MODES.find((m) => m.id === ch.modeId) : null;
      const compTags = compMode
        ? `<div class="complete-card__tags"><span class="level-tag level-tag--${compMode.level}">${modeLevelTag(compMode.id, compMode.level)}</span>${compMode.saving ? '<span class="save-tag"><span class="save-batt" aria-hidden="true"></span>Battery-saving</span>' : ''}</div>`
        : '';
      content.innerHTML = `${head}
        <article class="complete-card">
          <span class="complete-card__mark">${ICON.checkBig}</span>
          <p class="kicker">${dots} Section complete</p>
          <h3>${comp.title}</h3>
          ${compTags}
          <p>${comp.body}</p>
          ${comp.note ? `<div class="complete-card__note">${comp.note}</div>` : ''}
          ${bonus}
          <div class="complete-actions">
            ${comp.next ? `<button type="button" class="btn btn--primary" data-coach-action="next" data-next="${comp.next.chapter}"${comp.next.lab ? ` data-next-lab="${comp.next.lab}"` : ''}>${comp.next.label}${ICON.arrow}</button>` : ''}
            <button type="button" class="btn btn--ghost" data-coach-action="replay">Restart section</button>
          </div>
        </article>
        ${ch.isProposal ? helperButtonsHTML(ch) : ''}`;
      if (ch.isProposal) appendProposalBrief();
      if (hadFocus && opts.keepFocus) {
        const bonusBtn = $('[data-coach-action="bonus-shift"]', content);
        if (bonusBtn) bonusBtn.focus({ preventScroll: true });
      }
      return;
    }

    const step = ch.steps[stepIndex];
    if (!step) return;
    const total = ch.steps.length;
    const stepNo = stepIndex + 1;
    const phaseBadge = step.phaseBadge ? step.phaseBadge(d) : '';
    const aside = renderStepAside(step, d);
    const actions = step.actions.map((a, i) => actionChipHTML(a, i)).join('');
    const demoLabel = demoRunning ? 'Stop demo' : 'Show me';
    content.innerHTML = `${head}
      <div class="coach-bar">
        <div class="coach-progress">
          <span class="coach-progress__label">Step <strong>${pad(stepNo)}</strong> / ${pad(total)}</span>
          <div class="progress-track" role="progressbar" aria-valuemin="1" aria-valuemax="${total}" aria-valuenow="${stepNo}" aria-label="Section progress"><span style="width:${(stepIndex / total) * 100}%"></span></div>
        </div>
        <button type="button" class="btn-demo ${demoRunning ? 'is-running' : ''}" data-coach-action="demo" aria-pressed="${demoRunning}">
          ${demoRunning ? '<span class="btn-demo__stop" aria-hidden="true"></span>' : ICON.play}
          <span>${demoLabel}</span>
        </button>
      </div>
      <article class="step-card ${opts.entering && !demoRunning ? 'is-entering' : ''}" id="stepCard" tabindex="-1" aria-labelledby="stepTitle">
        <div class="step-card__top">
          <span class="step-card__count">Step ${pad(stepNo)} <span>/ ${pad(total)}</span></span>
          <span class="step-card__phase" id="coachPhaseBadge"${phaseBadge ? '' : ' hidden'}>${phaseBadge}</span>
        </div>
        <h3 class="step-card__title" id="stepTitle">${step.title}</h3>
        <p class="step-card__body">${step.body}</p>
        <div id="coachAside"${aside ? '' : ' hidden'}>${aside}</div>
        <div class="actions" role="group" aria-label="Actions for this step">${actions}</div>
        <div id="coachHint">${hintHTML(hint)}</div>
      </article>
      ${ch.isProposal ? helperButtonsHTML(ch) : ''}
      <div class="coach-foot">
        <span>Tap = press · Hold = keep pressed · ring shows progress</span>
        <button type="button" data-coach-action="replay">Restart section</button>
      </div>`;

    if (ch.isProposal) appendProposalBrief();
    if (hadFocus && !demoRunning) {
      const card = $('#stepCard', content);
      if (card) card.focus({ preventScroll: true });
    }
  }

  function updateLiveCoach(d) {
    const ch = getCurrentChapter();
    if (!ch || completed) return;
    const step = ch.steps[stepIndex];
    if (!step) return;
    const badge = $('#coachPhaseBadge', dom.coachContent);
    if (badge && step.phaseBadge) {
      badge.textContent = step.phaseBadge(d);
      badge.hidden = false;
    }
    const aside = $('#coachAside', dom.coachContent);
    if (aside && typeof step.aside === 'function') {
      const html = step.aside(d);
      if (aside.innerHTML !== html) aside.innerHTML = html;
    }
  }

  /* ======================================================================
     STEP SYNC
     ====================================================================== */
  function setHint(text, tone) {
    if (text == null) {
      if (hint === null) return false;
      hint = null;
      return true;
    }
    tone = tone || 'warn';
    if (hint && hint.text === text && hint.tone === tone) return false;
    hint = { text, tone };
    return true;
  }

  function syncCoach(meta) {
    const ch = getCurrentChapter();
    if (!ch || completed) return;
    const res = meta.result || {};
    const d = engine.tick(Date.now());
    const source = meta.source || 'manual';

    // Leaving a screen before the chapter is done rewinds to the first step.
    // In Set time, A only completes the chapter on the final (day) step.
    const finishedSetTime = stepIndex === 5 && res.action === 'finish-setting';
    if (ch.id === 'set-time' && stepIndex > 0 && engine.mode === 'timekeeping' && !finishedSetTime) {
      stepIndex = 0;
      const msg = res.action === 'finish-setting'
        ? 'A closed the setting screen before you reached the day. Hold A for 2 seconds to start again.'
        : 'The setting screen closed without saving. Hold A for 2 seconds to open it again.';
      setHint(msg, 'warn');
      renderCoach();
      renderStage();
      if (source !== 'demo') announce('Setting closed. Step 1: ' + ch.steps[0].title);
      return;
    }
    if (ch.id === 'stopwatch' && stepIndex > 0 && engine.mode === 'timekeeping') {
      stepIndex = 0;
      setHint('You left Stopwatch Mode. Press C to enter it again.', 'warn');
      renderCoach();
      renderStage();
      if (source !== 'demo') announce('Stopwatch closed. Step 1: ' + ch.steps[0].title);
      return;
    }
    if (ch.id === 'hand-shift' && stepIndex === 1 && engine.mode !== 'stopwatch') {
      stepIndex = 0;
      setHint('You left Stopwatch Mode before the hands were shifted. Press C to enter it again.', 'warn');
      renderCoach();
      renderStage();
      if (source !== 'demo') announce('Stopwatch closed. Step 1: ' + ch.steps[0].title);
      return;
    }
    // If the user cycles away from the proposal mode this page is teaching,
    // rewind to the entry step so the Hold D 3 s chip is available again.
    if (ch.isProposal && ch.modeId && stepIndex > 0 && engine.mode === 'timekeeping' && d.proposal) {
      const targetIndex = PROPOSAL_MODES.findIndex((m) => m.id === ch.modeId) + 1;
      if (targetIndex > 0 && d.proposal.secondsMode !== targetIndex) {
        const targetMode = PROPOSAL_MODES[targetIndex - 1];
        stepIndex = 0;
        setHint(`You left ${targetMode.name} mode. Hold D for 3 seconds to cycle back to Mode ${targetIndex} · ${targetMode.name}.`, 'warn');
        renderCoach();
        renderStage();
        if (source !== 'demo') announce(`Left ${targetMode.name} mode. Step 1: cycle back to Mode ${targetIndex}.`);
        return;
      }
    }
    const finishedGmt = stepIndex === 3 && res.action === 'finish-smart-setting';
    if (ch.id === 'proposal-gmt' && stepIndex >= 2 && engine.mode !== 'smart-setting' && !finishedGmt) {
      stepIndex = 0;
      setHint(res.action === 'cancel-to-timekeeping'
        ? 'GMT setting cancelled; nothing was saved. Tap A to open it again.'
        : 'GMT setting closed before saving. Tap A to open it again.', 'warn');
      renderCoach();
      renderStage();
      if (source !== 'demo') announce('GMT setting closed. Step 1: ' + ch.steps[0].title);
      return;
    }
    const finishedAlarm = stepIndex === 5 && res.action === 'finish-smart-setting';
    if (ch.id === 'proposal-alarm' && stepIndex >= 2 && engine.mode !== 'smart-setting' && !finishedAlarm) {
      stepIndex = 0;
      setHint(res.action === 'cancel-to-timekeeping'
        ? 'Alarm setting cancelled; nothing was saved. Tap A to open it again.'
        : 'Alarm setting closed before saving. Tap A to open it again.', 'warn');
      renderCoach();
      renderStage();
      if (source !== 'demo') announce('Alarm setting closed. Step 1: ' + ch.steps[0].title);
      return;
    }
    const finishedAlign = stepIndex === 3 && res.action === 'finish-aligning';
    if (ch.id === 'alignment' && stepIndex > 0 && engine.mode !== 'aligning' && !finishedAlign) {
      stepIndex = 0;
      let msg;
      if (res.action === 'finish-aligning') msg = 'You saved before every target was set. Hold A for 5 seconds to run alignment again.';
      else if (res.action === 'cancel-to-timekeeping') msg = 'Alignment cancelled. Hold A for 5 seconds to start again.';
      else msg = 'Alignment closed. Hold A for 5 seconds to start again.';
      setHint(msg, 'warn');
      renderCoach();
      renderStage();
      if (source !== 'demo') announce('Alignment closed. Step 1: ' + ch.steps[0].title);
      return;
    }

    const step = ch.steps[stepIndex];
    if (!step) return;
    const done = !!step.isDone({ d, engine, res, meta, stepIndex });
    if (done) {
      stepIndex += 1;
      // Hand shift can complete the last two steps in one action (pressing C
      // restores the hands and leaves Stopwatch Mode at the same time).
      if (ch.cascade) {
        while (stepIndex < ch.steps.length && ch.steps[stepIndex].isDone({ d, engine, res, meta, stepIndex })) {
          stepIndex += 1;
        }
      }
      setHint(null);
      if (stepIndex >= ch.steps.length) {
        completed = true;
        const comp = ch.completion(d);
        if (source !== 'demo') announce('Section complete: ' + comp.title);
      } else if (source !== 'demo') {
        announce(`Step ${stepIndex + 1} of ${ch.steps.length}: ${ch.steps[stepIndex].title}`);
      }
      renderCoach({ entering: true });
      renderStage();
      return;
    }

    // Not done: decide whether to show a hint.
    let changed = false;
    if (res.ok && res.action === 'adjust' && step.expectsAdjust) {
      changed = setHint(null);
      updateLiveCoach(d);
    } else {
      let text = null;
      let tone = 'warn';
      if (!res.ok && res.message) text = res.message;
      if (step.hint) {
        const custom = step.hint({ d, engine, res, meta, stepIndex });
        if (custom) text = custom;
      }
      changed = setHint(text, tone);
    }
    if (changed) {
      renderCoach();
      renderStage();
      if (source !== 'demo' && hint) announce(hint.text);
    }
  }

  /* ======================================================================
     ASYNC GESTURES (demo + chips)
     ====================================================================== */
  function wait(ms, token) {
    return new Promise((resolve) => {
      let done = false;
      const entry = {
        resolve: (value) => {
          if (done) return;
          done = true;
          waiters.delete(entry);
          resolve(value);
        }
      };
      entry.timer = window.setTimeout(() => entry.resolve(token === epoch), ms);
      waiters.add(entry);
    });
  }

  function abortAsync() {
    epoch += 1;
    const list = Array.from(waiters);
    waiters.clear();
    list.forEach((w) => {
      window.clearTimeout(w.timer);
      w.resolve(false);
    });
    // Cancel any animated visuals (chips / demo), but leave raw pointer visuals alone.
    animatedVisuals.forEach((b) => {
      pressVisual(b, false);
      clearRing(b);
    });
    animatedVisuals.clear();
  }

  function pressVisual(button, on) {
    if (btnEls[button]) btnEls[button].classList.toggle('is-active', on);
    if (svgBtnEls[button]) svgBtnEls[button].classList.toggle('is-pressed', on);
  }

  function setRing(button, progress, visible) {
    const btn = btnEls[button];
    if (!btn) return;
    const p = clamp(progress, 0, 1);
    btn.classList.toggle('is-holding', !!visible);
    const ring = $('.watch-btn__ring', btn);
    if (ring) ring.style.strokeDashoffset = String(100 - p * 100);
  }

  function clearRing(button) {
    if (!btnEls[button]) return;
    btnEls[button].classList.remove('is-holding');
    const ring = $('.watch-btn__ring', btnEls[button]);
    if (ring) ring.style.strokeDashoffset = '100';
  }

  function setAnimVisual(button, on) {
    pressVisual(button, on);
    if (on) animatedVisuals.add(button);
    else animatedVisuals.delete(button);
  }
  function clearAnimVisual(button) {
    pressVisual(button, false);
    clearRing(button);
    animatedVisuals.delete(button);
  }

  function animateRing(button, durationMs, token) {
    return new Promise((resolve) => {
      if (prefersReduced()) {
        setRing(button, 1, true);
        resolve(token === epoch);
        return;
      }
      const start = performance.now();
      let rafId = 0;
      let finished = false;
      const entry = {
        resolve: (value) => {
          if (finished) return;
          finished = true;
          waiters.delete(entry);
          cancelAnimationFrame(rafId);
          resolve(value);
        }
      };
      waiters.add(entry);
      const step = () => {
        if (finished) return;
        if (token !== epoch) { entry.resolve(false); return; }
        const p = clamp((performance.now() - start) / durationMs, 0, 1);
        setRing(button, p, true);
        if (p >= 1) { entry.resolve(true); return; }
        rafId = requestAnimationFrame(step);
      };
      rafId = requestAnimationFrame(step);
    });
  }

  async function runAnimatedGesture(gesture, token, source) {
    if (!gesture) return null;
    const src = source === 'demo' ? 'demo' : 'chip';
    const isDemo = src === 'demo';
    const pace = isDemo ? DEMO_PACE : 1;
    if (gesture.type === 'tap') {
      const b = gesture.button;
      setAnimVisual(b, true);
      if (!(await wait((gesture.pre ?? 115) * pace, token))) { clearAnimVisual(b); return null; }
      const res = engine.tap(b, Date.now());
      afterEngineResult(res, { source: src, button: b, gesture: 'tap' });
      await wait((gesture.settle ?? 90) * pace, token);
      clearAnimVisual(b);
      return res;
    }
    if (gesture.type === 'hold') {
      const b = gesture.button;
      setAnimVisual(b, true);
      // A short lead-in before the ring starts so the highlighted button and
      // the start of the hold register before the progress begins.
      if (isDemo && !(await wait(220, token))) { clearAnimVisual(b); return null; }
      const completedRing = await animateRing(b, gesture.seconds * 1000, token);
      if (token !== epoch || !completedRing) { clearAnimVisual(b); return null; }
      const res = engine.hold(b, gesture.seconds, Date.now());
      afterEngineResult(res, { source: src, button: b, gesture: 'hold' });
      await wait((gesture.settle ?? 90) * pace, token);
      clearAnimVisual(b);
      return res;
    }
    if (gesture.type === 'chord') {
      setAnimVisual('B', true);
      if (!(await wait(isDemo ? 620 : (gesture.pre ?? 420), token))) { clearAnimVisual('B'); return null; }
      setAnimVisual('C', true);
      if (!(await wait(isDemo ? 220 : 150, token))) { clearAnimVisual('C'); clearAnimVisual('B'); return null; }
      const res = engine.toggleShift(Date.now());
      afterEngineResult(res, { source: src, gesture: 'chord' });
      await wait((gesture.settle ?? 110) * pace, token);
      clearAnimVisual('C');
      clearAnimVisual('B');
      return res;
    }
    if (gesture.type === 'helper') {
      const res = applyHelper(gesture.helper, Date.now());
      if (!res) return null;
      afterEngineResult(res, { source: src, gesture: 'helper' });
      await wait((gesture.settle ?? 260) * pace, token);
      return res;
    }
    return null;
  }

  function afterEngineResult(res, meta) {
    if (!res) return;
    const source = meta.source === 'demo' ? 'demo' : meta.source === 'chip' ? 'chip' : meta.source === 'keyboard' ? 'keyboard' : 'manual';
    if (res.action === 'cycle-seconds-mode') spinSecondToModeIndex(res.indexAngle);
    renderStage();
    if (res.action === 'enter-aligning') spinSecondHand();
    if (source !== 'demo') syncCoach({ result: res, meta: Object.assign({}, meta, { source }) });
    else if (res.message) {
      // Demo errors are surfaced through the coach step and not announced.
    }
    if (source === 'keyboard' && res.message) announce(res.message);
  }

  /* ======================================================================
     RAW POINTER INPUT (tap + press-and-hold) AND B + C CHORD
     ====================================================================== */
  function releaseAllPointers() {
    activePointers.forEach((st) => {
      if (st.cancel) st.cancel();
    });
    activePointers.clear();
    ['A', 'B', 'C', 'D'].forEach((b) => {
      pressVisual(b, false);
      clearRing(b);
    });
  }

  function startRingLoop(button, st, maxMs) {
    const step = () => {
      if (activePointers.get(button) !== st) return;
      const p = clamp((performance.now() - st.start) / maxMs, 0, 1);
      setRing(button, p, true);
      if ((st.kind === 'holdC' || st.kind === 'holdD') && p >= 1 && !st.consumed) {
        st.consumed = true;
        st.raf = 0;
        const res = engine.hold(button, st.kind === 'holdC' ? 1 : 3, Date.now());
        afterEngineResult(res, { source: 'manual', button, gesture: st.kind });
        return;
      }
      if (p < 1) st.raf = requestAnimationFrame(step);
    };
    st.raf = requestAnimationFrame(step);
  }

  function onButtonPointerDown(e, button) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (gestureBusy) return;
    if (activePointers.has(button)) return;
    if (demoRunning) stopDemo();
    if (gestureBusy) return;

    const btn = btnEls[button];
    if (e.pointerId != null) {
      try { btn.setPointerCapture(e.pointerId); } catch (_) {}
    }

    const st = {
      pointerId: e.pointerId,
      start: performance.now(),
      kind: 'tap',
      raf: 0,
      lightTimer: 0,
      consumed: false,
      chordUsed: false,
      repeatDelay: 0,
      repeatTimer: 0,
      cancel: null
    };
    activePointers.set(button, st);
    pressVisual(button, true);

    const mode = engine.mode;
    const isAdjustMode = mode === 'setting' || mode === 'aligning' || mode === 'smart-setting';

    if (button === 'A' && mode === 'timekeeping') {
      st.kind = 'holdA';
      startRingLoop(button, st, 5000);
    } else if (button === 'C' && mode === 'stopwatch' && activePointers.has('B')) {
      // Hold B + press C: hand-shift chord.
      const bSt = activePointers.get('B');
      if (bSt && bSt.kind === 'bLight') {
        bSt.chordUsed = true;
        window.clearTimeout(bSt.lightTimer);
        bSt.lightTimer = 0;
      }
      st.kind = 'chordC';
      const res = engine.toggleShift(Date.now());
      afterEngineResult(res, { source: 'manual', button, gesture: 'chord' });
    } else if (button === 'C') {
      st.kind = 'holdC';
      startRingLoop(button, st, 1000);
    } else if (button === 'D' && mode === 'timekeeping') {
      st.kind = 'holdD';
      startRingLoop(button, st, 3000);
    } else if ((button === 'B' || button === 'D') && isAdjustMode) {
      st.kind = 'repeat';
      const fire = () => {
        const res = engine.tap(button, Date.now());
        afterEngineResult(res, { source: 'manual', button, gesture: 'repeat' });
      };
      fire();
      st.repeatDelay = window.setTimeout(() => {
        if (activePointers.get(button) !== st) return;
        st.repeatTimer = window.setInterval(() => {
          if (activePointers.get(button) !== st) return;
          fire();
        }, 65);
      }, 380);
    } else if (button === 'B') {
      st.kind = 'bLight';
      st.lightTimer = window.setTimeout(() => {
        if (activePointers.get(button) !== st) return;
        if (st.chordUsed) return;
        st.lightTimer = 0;
        const res = engine.tap('B', Date.now());
        afterEngineResult(res, { source: 'manual', button, gesture: 'tap' });
      }, 150);
    } else {
      st.kind = 'tap';
    }

    st.cancel = () => {
      cancelAnimationFrame(st.raf);
      window.clearTimeout(st.lightTimer);
      window.clearTimeout(st.repeatDelay);
      window.clearInterval(st.repeatTimer);
      st.raf = 0; st.lightTimer = 0; st.repeatDelay = 0; st.repeatTimer = 0;
    };
  }

  function onButtonPointerEnd(e, button, cancelled) {
    const st = activePointers.get(button);
    if (!st || (e.pointerId != null && st.pointerId !== e.pointerId)) return;
    const pendingLight = st.kind === 'bLight' && !st.chordUsed && st.lightTimer !== 0;
    activePointers.delete(button);
    if (st.cancel) st.cancel();
    pressVisual(button, false);
    clearRing(button);
    if (cancelled) return;

    const elapsed = performance.now() - st.start;
    let res = null;

    if (st.kind === 'holdA') {
      if (elapsed >= 5000) res = engine.hold('A', 5, Date.now());
      else if (elapsed >= 2000) res = engine.hold('A', 2, Date.now());
      else res = engine.tap('A', Date.now());
    } else if (st.kind === 'holdC') {
      if (!st.consumed) res = engine.tap('C', Date.now());
    } else if (st.kind === 'holdD') {
      if (!st.consumed) res = engine.tap('D', Date.now());
    } else if (st.kind === 'bLight') {
      if (pendingLight) {
        res = engine.tap('B', Date.now());
      }
    } else if (st.kind === 'tap') {
      res = engine.tap(button, Date.now());
    }

    if (res) afterEngineResult(res, { source: 'manual', button, gesture: st.kind });
  }

  /* ======================================================================
     COACH CLICKS (action chips)
     ====================================================================== */
  function switchProposalLab(lab) {
    if (!PROPOSAL_LABS[lab] || lab === proposalLab) return;
    proposalLab = lab;
    restartChapter();
  }

  function applyHelper(id, now) {
    switch (id) {
      case 'plus1h':
        engine.advanceSimulatedTime(60 * 60 * 1000);
        return { ok: true, action: 'helper', helper: id, message: 'Simulation: advanced clock by 1 hour.' };
      case 'plus12h':
        engine.advanceSimulatedTime(12 * 60 * 60 * 1000);
        return { ok: true, action: 'helper', helper: id, message: 'Simulation: advanced clock by 12 hours.' };
      case 'plus1day':
        engine.advanceSimulatedTime(24 * 60 * 60 * 1000);
        return { ok: true, action: 'helper', helper: id, message: 'Simulation: advanced clock by 1 day.' };
      case 'plus1week':
        engine.advanceSimulatedTime(7 * 24 * 60 * 60 * 1000);
        return { ok: true, action: 'helper', helper: id, message: 'Simulation: advanced clock by 1 week.' };
      case 'drainBattery':
        engine.drainBattery(25);
        return { ok: true, action: 'helper', helper: id, message: 'Simulation: battery gauge drained by 25%.' };
      case 'testAlarmSound':
        return engine.triggerAlarm(now);
      default:
        return null;
    }
  }

  function runHelper(id) {
    if (gestureBusy) return;
    if (demoRunning) stopDemo();
    if (gestureBusy) return;
    const res = applyHelper(id, Date.now());
    if (!res) return;
    afterEngineResult(res, { source: 'manual', gesture: 'helper' });
    if (res.ok && res.message) announce(res.message);
  }

  function onCoachClick(e) {
    const modeBtn = e.target.closest('[data-proposal-mode]');
    if (modeBtn) {
      switchProposalLab(modeBtn.dataset.proposalMode);
      return;
    }
    const helperBtn = e.target.closest('[data-helper]');
    if (helperBtn) {
      runHelper(helperBtn.dataset.helper);
      return;
    }
    const ctrl = e.target.closest('[data-coach-action]');
    if (ctrl) {
      const action = ctrl.dataset.coachAction;
      if (action === 'demo') {
        if (demoRunning) stopDemo();
        else startDemo();
        return;
      }
      if (action === 'replay') {
        restartChapter();
        return;
      }
      if (action === 'next') {
        if (ctrl.dataset.nextLab) proposalLab = ctrl.dataset.nextLab;
        selectChapter(ctrl.dataset.next, { scroll: true });
        return;
      }
      if (action === 'bonus-shift') {
        if (gestureBusy || demoRunning) return;
        runChipGesture({ type: 'chord' }).then(() => {
          if (completed) renderCoach({ keepFocus: true });
        });
        return;
      }
    }

    const chip = e.target.closest('.action-chip[data-action-index]');
    if (!chip || gestureBusy) return;
    const ch = getCurrentChapter();
    if (!ch || completed) return;
    const step = ch.steps[stepIndex];
    if (!step) return;
    const idx = Number(chip.dataset.actionIndex);
    const action = step.actions[idx];
    if (!action) return;

    if (action.repeat) {
      // Pointer presses are handled on pointerdown (click once, hold to repeat).
      // Only keyboard / assistive clicks (detail === 0) come through here.
      if (e.detail === 0) runRepeatChip(action.gesture, true);
    } else {
      runChipGesture(action.gesture);
    }
  }

  function onCoachPointerDown(e) {
    const chip = e.target.closest('.action-chip[data-action-index]');
    if (!chip || gestureBusy) return;
    const ch = getCurrentChapter();
    if (!ch || completed) return;
    const step = ch.steps[stepIndex];
    if (!step) return;
    const action = step.actions[Number(chip.dataset.actionIndex)];
    if (!action || !action.repeat) return;
    e.preventDefault();
    if (demoRunning) stopDemo();
    if (gestureBusy) return;
    try { chip.setPointerCapture(e.pointerId); } catch (_) {}
    const st = { chip, delay: 0, interval: 0, done: false };
    chip.classList.add('is-active');
    const fire = () => {
      const res = engine.tap(action.gesture.button, Date.now());
      afterEngineResult(res, { source: 'chip', button: action.gesture.button, gesture: 'repeat' });
    };
    fire();
    activePointers.set('__chipRepeat', st);
    st.delay = window.setTimeout(() => {
      if (activePointers.get('__chipRepeat') !== st) return;
      st.interval = window.setInterval(() => {
        if (activePointers.get('__chipRepeat') !== st) return;
        fire();
      }, 65);
    }, 380);
    st.cancel = () => {
      window.clearTimeout(st.delay);
      window.clearInterval(st.interval);
      chip.classList.remove('is-active');
    };
  }

  function endChipRepeat(e) {
    const st = activePointers.get('__chipRepeat');
    if (!st) return;
    activePointers.delete('__chipRepeat');
    if (st.cancel) st.cancel();
    if (!e || e.type === 'pointercancel') return;
    // A quick click already fired once on pointerdown; nothing more to do.
  }

  async function runChipGesture(gesture) {
    if (gestureBusy) return;
    if (demoRunning) stopDemo();
    gestureBusy = true;
    const token = ++epoch;
    dom.coachContent.setAttribute('aria-busy', 'true');
    try {
      await runAnimatedGesture(gesture, token, 'chip');
    } finally {
      gestureBusy = false;
      dom.coachContent.removeAttribute('aria-busy');
    }
  }

  async function runRepeatChip(gesture) {
    // Keyboard / screen-reader activation of a repeat chip: one adjustment.
    if (gestureBusy) return;
    if (demoRunning) stopDemo();
    gestureBusy = true;
    const token = ++epoch;
    try {
      await runAnimatedGesture(gesture, token, 'chip');
    } finally {
      gestureBusy = false;
    }
  }

  /* ======================================================================
     DEMO
     ====================================================================== */
  let demoRun = 0;

  function stopDemo() {
    if (!demoRunning) return;
    demoRun += 1;
    demoRunning = false;
    abortAsync();
    renderCoach();
    renderStage();
  }

  async function startDemo() {
    const ch = getCurrentChapter();
    if (!ch) return;
    releaseAllPointers();
    abortAsync();
    const myRun = ++demoRun;
    resetRunState(activeChapter);
    demoRunning = true;
    renderCoach();
    renderStage();
    const token = ++epoch;

    const demoMs = (ms) => Math.round(ms * DEMO_PACE);
    try {
      // Brief settling beat after "Show me" resets the section.
      if (!(await wait(380, token))) return;
      let guard = 0;
      while (demoRun === myRun && !completed && stepIndex < ch.steps.length && guard++ < 40) {
        const step = ch.steps[stepIndex];
        const stepAtStart = stepIndex;
        if (step.demoDelay) {
          if (demoRun !== myRun || !(await wait(demoMs(step.demoDelay), token))) break;
        }
        const actions = step.demo || [];
        let advanced = false;
        for (let i = 0; i < actions.length; i++) {
          if (demoRun !== myRun || token !== epoch) return;
          const act = actions[i];
          if (act.type === 'wait') {
            if (!(await wait(demoMs(act.ms), token))) return;
            continue;
          }
          const res = await runAnimatedGesture(act, token, 'demo');
          if (demoRun !== myRun || token !== epoch) return;
          syncCoach({ result: res, meta: { source: 'demo', gesture: act } });
          if (!completed && stepIndex === stepAtStart && res && res.action === 'cycle-seconds-mode') {
            // Let the mode-index pause play out before the step can complete.
            const revealWait = (WE.PROPOSAL_SPIN_MS || 900) + (WE.PROPOSAL_INDEX_MS || 1300) + (WE.PROPOSAL_SETTLE_MS || 350) + 220;
            if (!(await wait(revealWait, token))) return;
            syncCoach({ result: res, meta: { source: 'demo', gesture: act } });
          }
          if (stepIndex !== stepAtStart || completed) { advanced = true; break; }
          if (act.settle) {
            if (!(await wait(demoMs(act.settle), token))) return;
            if (stepIndex !== stepAtStart || completed) { advanced = true; break; }
          }
        }
        if (!advanced && !completed) {
          setHint('The demo paused here. Press Reset to try again.', 'warn');
          renderCoach();
          renderStage();
          break;
        }
        if (step.demoAfter) {
          if (!(await wait(demoMs(step.demoAfter), token))) return;
        }
      }
    } finally {
      if (demoRun === myRun) {
        demoRunning = false;
        renderCoach();
        renderStage();
      }
    }
  }

  /* ======================================================================
     CHAPTER LOADING / RESET
     ====================================================================== */
  function resetRunState(id) {
    stopAlarmAudio();
    hint = null;
    stepIndex = 0;
    completed = false;
    wheelShown = null;
    lastMode = null;
    lastRevealActive = false;
    demoRunning = false;
    if (id === 'proposal') {
      const ch = PROPOSAL_LABS[proposalLab] || PROPOSAL_LABS.seconds;
      proposalEngine.reset(Object.assign({}, ch.seed));
    } else if (id === 'set-time') {
      engine.reset({ clockMs: Date.UTC(2026, 11, 21, 11, 58, 30) });
    } else if (id === 'alignment') {
      engine.reset({ misalignment: { second: 4, minutes: 3, day: 2 } });
    } else {
      engine.reset();
    }
    const d = engine.tick(Date.now());
    lastReadoutCache = { value: '', date: '', note: '', status: '', dots: '' };
    lastPromptCache = { text: '', tag: '', cls: null };
    initHandsImmediate(d);
    // Reset the wheel immediately (no roll from the previous chapter).
    wheelShown = { kind: d.wheel.kind, top: String(d.wheel.top), center: String(d.wheel.center), bottom: String(d.wheel.bottom) };
    cancelWheelAnims();
    dom.wheelOld.innerHTML = '';
    dom.wheelNew.innerHTML = wheelMarkup(wheelShown);
    dom.wheelNew.style.opacity = '1';
    dom.wheelNew.style.transform = 'translateY(0)';
    dom.readoutDots.innerHTML = '';
    return d;
  }

  function updateChrome() {
    const isProposal = activeChapter === 'proposal';
    dom.app.dataset.chapter = activeChapter;
    dom.app.classList.toggle('is-reference', activeChapter === 'reference');
    dom.app.classList.toggle('is-proposal', isProposal);
    document.body.classList.toggle('is-proposal', isProposal);
    if (dom.manualMasthead) dom.manualMasthead.hidden = isProposal;
    if (dom.proposalMasthead) dom.proposalMasthead.hidden = !isProposal;
    if (dom.proposalBadge) dom.proposalBadge.hidden = !isProposal;
    if (dom.brandSub) setText(dom.brandSub, isProposal ? 'Concept Proposal' : 'Operation Manual');
    if (dom.headerMeta) setText(dom.headerMeta, isProposal
      ? 'Unofficial proposal · Multi-purpose seconds hand'
      : 'Interactive manual · GMC-2500-1A · Module 5757');
    if (dom.headerDocLink) {
      dom.headerDocLink.setAttribute('href', isProposal
        ? 'https://github.com/nullhack/gshock-2500-proposal/blob/main/FORMAL_PROPOSAL.md'
        : 'https://github.com/nullhack/gshock-2500-proposal/blob/main/MANUAL.md');
      setText(dom.headerDocLink, isProposal ? 'Formal proposal' : 'Markdown manual');
    }
    document.title = isProposal
      ? 'Unofficial proposal: Multi-purpose seconds hand · G-SHOCK 2500 concept'
      : 'G-SHOCK 2500 · Interactive Operation Manual';
    $$('.tab', dom.tabs).forEach((tab) => {
      const on = tab.dataset.chapter === activeChapter;
      tab.classList.toggle('is-active', on);
      tab.setAttribute('aria-selected', on ? 'true' : 'false');
      tab.tabIndex = on ? 0 : -1;
    });
    // Keep the active tab in view in the horizontally scrolling mobile strip.
    const activeTab = $(`.tab[data-chapter="${activeChapter}"]`, dom.tabs);
    if (activeTab && dom.tabs.scrollWidth > dom.tabs.clientWidth + 4) {
      const target = Math.max(0, activeTab.offsetLeft - 24);
      try { dom.tabs.scrollTo({ left: target, behavior: prefersReduced() ? 'auto' : 'smooth' }); } catch (_) { dom.tabs.scrollLeft = target; }
    }
  }

  function selectChapter(id, opts = {}) {
    const valid = id === 'reference' || id === 'proposal' || CHAPTERS[id] ? id : 'timekeeping';
    stopAlarmAudio();
    releaseAllPointers();
    abortAsync();
    demoRun += 1;
    demoRunning = false;
    activeChapter = valid;
    if (opts.hash !== false) {
      try { history.replaceState(null, '', `#${valid}`); } catch (_) {}
    }
    updateChrome();
    if (valid === 'reference') {
      dom.coachContent.innerHTML = '';
      dom.coachContent.appendChild(dom.refTemplate.content.cloneNode(true));
      announce('Reference: button operations, specifications and troubleshooting.');
      if (opts.scroll) scrollToCoach();
      return;
    }
    const d = resetRunState(valid);
    renderCoach();
    renderStage(d);
    requestAnimationFrame(fitWatch);
    if (opts.scroll) scrollToCoach();
  }

  function restartChapter() {
    if (activeChapter === 'reference') return;
    releaseAllPointers();
    abortAsync();
    demoRun += 1;
    demoRunning = false;
    const d = resetRunState(activeChapter);
    renderCoach();
    renderStage(d);
    requestAnimationFrame(fitWatch);
    announce('Section restarted.');
  }

  function scrollToCoach() {
    const reduce = prefersReduced();
    dom.coach.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  }

  /* ======================================================================
     FIT + TICK LOOP + INIT
     ====================================================================== */
  function fitWatch() {
    if (activeChapter === 'reference') return;
    const wrap = dom.watchWrap;
    const ws = dom.watchStage;
    const availW = wrap.clientWidth - 4;
    const availH = wrap.clientHeight - 4;
    if (availW <= 0 || availH <= 0) return;
    const ratio = 680 / 800;
    const width = Math.max(120, Math.min(availW, availH * ratio));
    ws.style.width = `${Math.floor(width)}px`;
    ws.style.height = `${Math.floor(width / ratio)}px`;
  }

  function tick() {
    if (activeChapter === 'reference') return;
    const d = engine.tick(Date.now());
    const revealing = !!(d.proposal && d.proposal.reveal && d.proposal.reveal.active);
    if (revealing) {
      lastRevealActive = true;
    } else if (lastRevealActive && !d.locked && !demoRunning && activeChapter === 'proposal') {
      lastRevealActive = false;
      syncCoach({ result: { ok: true, action: 'reveal-complete' }, meta: { source: 'auto' } });
    }
    renderStage(d);
    updateLiveCoach(d);
  }

  function bindEvents() {
    // Browsers only allow audio after a user gesture; prime the audio context
    // once so the scheduled/simulated buzzer can play when an alarm sounds.
    const primeAudio = () => { ensureAlarmAudio(); };
    document.addEventListener('pointerdown', primeAudio, { once: true, capture: true, passive: true });
    document.addEventListener('keydown', primeAudio, { once: true, capture: true });

    // Watch buttons: pointer hold engine + keyboard/screen-reader click.
    const labels = { A: 'top left', B: 'top right', C: 'bottom left', D: 'bottom right' };
    ['A', 'B', 'C', 'D'].forEach((b) => {
      const btn = btnEls[b];
      btn.addEventListener('contextmenu', (e) => e.preventDefault());
      btn.addEventListener('pointerdown', (e) => onButtonPointerDown(e, b));
      btn.addEventListener('pointerup', (e) => onButtonPointerEnd(e, b, false));
      btn.addEventListener('pointercancel', (e) => onButtonPointerEnd(e, b, true));
      btn.addEventListener('lostpointercapture', (e) => {
        if (activePointers.has(b)) onButtonPointerEnd(e, b, false);
      });
      btn.addEventListener('click', (e) => {
        if (e.detail !== 0) return;
        if (gestureBusy) return;
        if (demoRunning) stopDemo();
        if (gestureBusy) return;
        const res = engine.tap(b, Date.now());
        afterEngineResult(res, { source: 'keyboard', button: b, gesture: 'tap' });
      });
    });

    // Coach (delegated). Repeat-chip release is tracked on window so it still ends
    // if a re-render replaces the chip mid-hold.
    dom.coachContent.addEventListener('click', onCoachClick);
    dom.coachContent.addEventListener('pointerdown', onCoachPointerDown);
    window.addEventListener('pointerup', endChipRepeat);
    window.addEventListener('pointercancel', endChipRepeat);

    // Tabs
    dom.tabs.addEventListener('click', (e) => {
      const tab = e.target.closest('.tab');
      if (!tab) return;
      selectChapter(tab.dataset.chapter, { scroll: true });
    });
    dom.tabs.addEventListener('keydown', (e) => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
      const tabs = $$('.tab', dom.tabs);
      const idx = tabs.indexOf(document.activeElement);
      if (idx < 0) return;
      e.preventDefault();
      let next = idx;
      if (e.key === 'ArrowLeft') next = (idx - 1 + tabs.length) % tabs.length;
      if (e.key === 'ArrowRight') next = (idx + 1) % tabs.length;
      if (e.key === 'Home') next = 0;
      if (e.key === 'End') next = tabs.length - 1;
      tabs[next].focus();
      selectChapter(tabs[next].dataset.chapter, { scroll: true });
    });

    // Optional in-page section links
    $$('[data-goto]').forEach((el) => {
      el.addEventListener('click', () => selectChapter(el.dataset.goto, { scroll: true }));
    });
    dom.brand.addEventListener('click', (e) => {
      e.preventDefault();
      window.scrollTo({ top: 0, behavior: prefersReduced() ? 'auto' : 'smooth' });
    });
    dom.resetBtn.addEventListener('click', restartChapter);

    // Track whether the visitor is navigating by keyboard, so watch-button focus
    // rings only appear for keyboard users (and never fight the hold ring).
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Tab') document.documentElement.classList.add('keyboard-nav');
    }, true);
    window.addEventListener('pointerdown', () => {
      document.documentElement.classList.remove('keyboard-nav');
    }, true);

    // Resize
    if (window.ResizeObserver) {
      const ro = new ResizeObserver(() => fitWatch());
      ro.observe(dom.watchWrap);
    }
    window.addEventListener('resize', fitWatch, { passive: true });
  }

  function init() {
    dom.app = $('#main');
    dom.tabs = $('.tabs');
    dom.coach = $('#coach');
    dom.coachContent = $('#coachContent');
    dom.brand = $('.brand');
    dom.resetBtn = $('#resetBtn');
    dom.statusLabel = $('#statusLabel');
    dom.readoutValue = $('#readoutValue');
    dom.readoutDate = $('#readoutDate');
    dom.readoutNote = $('#readoutNote');
    dom.readoutDots = $('#readoutDots');
    dom.promptBox = $('#stagePrompt');
    dom.promptTag = $('#promptTag');
    dom.promptText = $('#promptText');
    dom.watchSvg = $('#watchSvg');
    dom.watchWrap = $('#watchWrap');
    dom.watchStage = $('#watchStage');
    dom.stage = $('#stage');
    dom.wheelOld = $('#wheelOld');
    dom.wheelNew = $('#wheelNew');
    dom.minuteTicks = $('#minuteTicks');
    dom.hourMarkers = $('#hourMarkers');
    dom.subdialTicks = $('#subdialTicks');
    dom.refTemplate = $('#tpl-reference');
    dom.briefTemplate = $('#tpl-proposal-brief');
    dom.modeIndexOverlay = $('#modeIndexOverlay');
    dom.scale24Overlay = $('#scale24Overlay');
    dom.manualMasthead = $('#manualMasthead');
    dom.proposalMasthead = $('#proposalMasthead');
    dom.proposalBadge = $('#proposalBadge');
    dom.brandSub = $('#brandSub');
    dom.headerMeta = $('#headerMeta');
    dom.headerDocLink = $('#headerDocLink');

    ['A', 'B', 'C', 'D'].forEach((b) => {
      btnEls[b] = $(`.watch-btn[data-button="${b}"]`);
      svgBtnEls[b] = $(`#svgBtn${b}`);
    });
    handEls.hour = $('#handHour');
    handEls.minute = $('#handMinute');
    handEls.second = $('#handSecond');

    liveRegion = document.createElement('div');
    liveRegion.className = 'sr-only';
    liveRegion.id = 'liveRegion';
    liveRegion.setAttribute('aria-live', 'polite');
    liveRegion.setAttribute('aria-atomic', 'true');
    document.body.appendChild(liveRegion);

    buildFace();
    buildModeIndexOverlay();
    buildScale24Overlay();
    bindEvents();

    const hash = (location.hash || '').replace('#', '');
    const initial = hash === 'reference' || hash === 'proposal' || CHAPTERS[hash] ? hash : 'timekeeping';
    selectChapter(initial, { hash: false, scroll: false });

    window.setInterval(() => {
      if (!document.hidden) tick();
    }, 100);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
