# Unofficial Proposal — Multi-Purpose Seconds Hand

**Concept for the G-SHOCK 2500 Series (GMC-2500-1A, Module 5757)**

> **This is a proposal, not Casio documentation and not a feature of Module 5757.** It is an exploratory design study for a future module program or hardware revision. The official watch behaviour is documented separately in [MANUAL.md](MANUAL.md). G-SHOCK is a trademark of Casio Computer Co., Ltd.; this project is not affiliated with or endorsed by Casio.

The interactive version lives in the **Proposal** tab of `index.html` (red theme, separate masthead and simulator). This document is the informal design brief behind that tab. For the formal engineering document addressed to Casio's watch engineering team, see [FORMAL_PROPOSAL.md](FORMAL_PROPOSAL.md).

---

## 1. The idea

Replace the current **second-hand sleep** state with a **seven-mode seconds-hand cycle** in Timekeeping Mode. The small-seconds subdial becomes a multi-purpose dial:

1. **Seconds** — the normal running seconds hand.
2. **AM / PM** — 12 o’clock = AM, 6 o’clock = PM.
3. **Weekday** — 1–7 o’clock = Monday–Sunday.
4. **Moon phase** — 12 = new moon, 3 = first quarter, 6 = full moon, 9 = last quarter.
5. **GMT** — a second time zone’s hour on a 24-hour scale.
6. **Alarm** — the alarm hour on the same 24-hour scale.
7. **Battery** — a right-half gauge: 12 o’clock = full, 6 o’clock = empty / needs replacement.

Hold **D** for 3 seconds in Timekeeping to advance one mode:

1. **Full turn** — the hand makes one full clockwise rotation.
2. **Mode index pause** — it pauses for about 1.3 s at the mode number position (1 o’clock = Mode 1 … 7 o’clock = Mode 7). The manual UI highlights `Mode N of 7`, displays the mode name in place of the live reading, and shows a temporary numbered index overlay around the subdial (documentation UI only — nothing is printed on the watch).
3. **Live reading** — the hand moves to the selected mode’s functional reading and resumes normal operation.

Buttons other than C are locked through the spin, pause and settle (~2.6 s); C can still enter Stopwatch as the official fast-hand escape. The cycle wraps:

**Seconds → AM / PM → Weekday → Moon phase → Battery → GMT → Alarm → Seconds**

**Battery-saving group:** Modes **2 AM / PM**, **3 Weekday** and **4 Moon phase** are explicitly grouped as battery-saving modes. Their hand is parked between rare updates instead of ticking continuously.

The selected mode persists across Stopwatch, time setting and alignment. Stopwatch, setting and alignment temporarily use the seconds hand exactly as the official watch does; on return to Timekeeping the selected proposal mode resumes. A new battery starts at Seconds.

### Why second-hand sleep is no longer needed

Second-hand sleep parks the hand at 30 to save energy. Useful display modes do the same job more elegantly:

| Mode | How often the hand moves | Relative activity |
| --- | --- | --- |
| Seconds | Every second | Baseline |
| AM / PM | Noon and midnight | 2 steps / day |
| Weekday | Once a day, at the date change | 1 step / day |
| Moon phase | Continuously slow; about 2 subdial ticks a day | ~2 steps / day |
| GMT | Once an hour | 24 steps / day |
| Alarm | Static until edited or triggered | None while displayed |
| Battery | Static until the level changes | None while displayed |

Staying in Seconds mode consumes the same as today. Choosing any parked-hand mode gives battery saving while keeping the seconds hand informative. The old one-touch sleep state is intentionally removed.

---

## 2. Mode reference

### M1 · Seconds — firmware only

- Hand: live seconds 0–59.
- Window: date.
- Moves once per second.
- No setup.

### M2 · AM / PM — firmware only

- Hand: **12 o’clock = AM**, **6 o’clock = PM**.
- Window: date.
- Moves at noon and midnight.
- Reuses the exact AM/PM convention already used while setting the time (0 s = AM, 30 s = PM).
- No setup.

### M3 · Weekday — firmware only

- Hand: 1–7 o’clock positions, **Monday = 1 … Sunday = 7**.
- Window: date.
- Moves once a day at the date rollover.
- The calendar already knows the day of week internally; displaying it is new firmware logic.
- No setup.

### M4 · Moon phase — firmware only

- Hand: one full turn per lunar cycle, averaging **29.53 days**.
- Mapping: **12 = new moon, 3 = first quarter, 6 = full moon, 9 = last quarter** (moving clockwise).
- Window: date.
- Moves about 12° per day (~2 subdial ticks/day).
- Calculation: the firmware computes the lunar phase angle from the stored calendar/time and a stored reference epoch using a standard lunar-phase formula with periodic corrections (Meeus-style ecliptic longitude terms). This accounts for the Moon’s varying orbital speed instead of assuming a constant 29.53-day interval.
- No radio, app sync or ongoing calibration is required; the hand simply follows the computed phase angle as the calendar/time advances.
- No setup in the current flow.

### M5 · Battery — true gauge needs sensor hardware

- Hand: right-half fuel gauge. **12 o’clock = full (100%) → 6 o’clock = empty / needs replacement (0%)**.
- Intermediate points: 3 o’clock = 50%, for example.
- Labels used by the simulator: Full (≥80%), Good (≥55%), Low (≥30%), Needs replacement (<30%).
- Static until the level changes.
- A truthful gauge needs **voltage sensing hardware**. Without it, firmware could only estimate from battery age/service counters, which is approximate. The simulator tags this mode as requiring voltage-sensor hardware.

### M6 · GMT — extended firmware

- Hand: second time zone’s **hour** on a 24-hour scale:
  - 12 o’clock = 0 h / 24 h
  - 3 o’clock = 6 h
  - 6 o’clock = 12 h
  - 9 o’clock = 18 h
  - Therefore each hour is 15° (2.5 subdial ticks). On an ordinary 12-hour clock face 15° looks like 30 minutes, so the simulator displays a **bold 24H guide ring** around the subdial in GMT and Alarm modes, labelled `00 · 03 · 06 · 09 · 12 · 15 · 18 · 21` with a tick for every hour and a red `24H` flag. The guide ring is documentation UI only, not dial printing.
- Window: date in normal display.
- Moves once an hour.
- Requires a stored UTC offset and a setup screen. The same exterior hardware could work, but Module 5757 is not field-updatable — this is a **new module program / revision**, not a user firmware download.
- Offset range: −12 … +14 hours in 1-hour steps.

### M7 · Alarm — audible alarm, new hardware required

- Hand: alarm **hour** on the same 24-hour scale, with the same bold 24H guide ring shown in the simulator.
- Window: **alarm minutes (00–59)** when ON; **OFF** when disabled.
- Static while displayed.
- Setup has three fields: hour → minute → on/off.
- **Working alarm with sound requires new hardware:** a piezo buzzer and driver added to Module 5757. Stock Module 5757 cannot produce sound through firmware alone, which is why Alarm belongs to the bigger hardware-change tier.
- At the alarm time the buzzer sounds a repeating beep pattern (auto-stop after about 20 seconds). The dial keeps showing normal watch information.
- **Tap A stops the sound.** While sounding, B / C / D are ignored; stopping the sound does not open settings. The alarm can sound in any mode or screen, including configuration.
- The simulator plays a synthesized beep pattern through Web Audio to represent the added buzzer.

---

## 3. Setting flow — natural to the existing buttons

### The gesture: short-press A to configure the active mode

Short-press **A** is unused in Timekeeping Mode today. The proposal assigns it one job:

> **Tap A to configure the active editable mode.**

- Editable modes: **GMT** and **Alarm**. Read-only modes (Seconds, AM/PM, Weekday, Moon phase, Battery) ignore the A tap.
- The official holds are untouched:
  - **A hold 2 s** — official time/date setting.
  - **A hold 5 s** — official alignment.
- Inside a proposal setting screen, the existing grammar is reused exactly:
  - **A** — open / save and exit
  - **B** — adjust back; hold to scroll
  - **D** — adjust forward; hold to scroll
  - **C** — next field
  - **Hold C 1 s** — cancel without saving

This is why the flow feels native: it is the same “A enters/saves, C advances, B/D adjust, hold C cancels” pattern the watch already teaches in its time and alignment screens.

### GMT setup

1. Hold D 3 s until **M6 · GMT** is active.
2. **Tap A** to open the offset setting. The window rolls signed offsets (top = next, centre = current, bottom = previous); the seconds hand previews the resulting second-zone hour live.
3. **D** = +1 hour, **B** = −1 hour (hold repeats). Range −12 … +14 wraps.
4. **A** saves and returns to Timekeeping. **Hold C 1 s** cancels.

Example in the simulator: local 10:08 at GMT+5 → seconds hand points to 15 h on the 24-hour scale, main hands keep showing local time, window returns to the date. Each hour, the hand steps to the next hour.

### Alarm setup

1. Hold D 3 s until **M7 · Alarm** is active.
2. **Tap A** to open setup. The three fields are visited with **C**:
   1. **Hour** — hand points to the hour on the 24-hour scale; window rolls 2-digit hours (00–23). D/B adjust.
   2. **Minute** — window rolls minutes 00–59. D/B adjust. Hand stays on the alarm hour.
   3. **On / Off** — window shows ON or OFF with dots above/below. D or B toggles.
3. **A** saves. **Hold C 1 s** cancels.
4. In normal Alarm mode, the hand shows the saved hour and the window shows the saved minute value, or `OFF` if disabled.
5. When the alarm time is reached, the added piezo buzzer plays a repeating beep. Tap A on the watch to stop it. The simulator’s **Test alarm sound** helper (simulation only, browser audio) plays the same beep pattern on demand.

---

## 4. Capability levels — what is actually required

| Level | Features | What it means |
| --- | --- | --- |
| **Firmware only** | M1 Seconds, M2 AM/PM, M3 Weekday, M4 Moon phase, D-hold cycling, removal of sleep | Same movement, dial, hands, buttons, LED and window mechanism. Moon phase is calculated by firmware from the stored calendar/time and reference epoch with periodic corrections; no sync is required. |
| **Extended firmware** | M6 GMT with stored offset + setup (and the Alarm setup UI logic) | Same exterior hardware but a **new module program** with non-volatile settings. Existing Module 5757 units cannot be upgraded in the field as far as this project knows. |
| **Bigger / hardware changes** | **M7 Alarm (piezo buzzer)**, true battery voltage gauge, extra window glyphs | Piezo buzzer + driver added to the movement for a real audible alarm; voltage sensing/comparator for a trustworthy battery reading; possibly additional date-wheel printing for symbols such as `+5`, `−3`, `OFF`. App/radio sync would also be an external hardware/platform change; it could add automatic time-zone/local-time setting. |

### Window glyph note

The existing 3-row wheel already displays letter codes (`ST`, `HS`, dots, `G`) as well as numerals, so the concept assumes firmware can drive a small set of service strings (`OFF`, `ON`, signed offsets, 2-digit minutes/hours). If the existing wheel does not carry the necessary glyphs, that is a print/tooling change rather than a mechanism change.

### Unchanged from Module 5757

- Case, dial print, four buttons, crystal, strap.
- Timekeeping main hands, date wheel, 20-second minute-hand jumps.
- Stopwatch Mode and its 30-minute range.
- Official time/date setting (A hold 2 s) and alignment (A hold 5 s), including hold C cancel.
- LED light (B in Timekeeping/Stopwatch) and hand shift (B + C in Stopwatch).
- Fast-hand lockout rules; proposal cycling locks non-C buttons through the full turn, the mode-index pause and settle, with C still available as on the official watch.
- **Configuration integration:** A tap opens settings only in GMT (6) and Alarm (7) while in Timekeeping and not during the mode-index pause. A holds 2 s / 5 s remain official time setting and alignment. Inside setup, B/D adjust, C next, A save, hold C cancel. Official setting/alignment temporarily take over the hand and restore the selected proposal mode afterwards. The audible alarm can fire in any mode/screen; while sounding, only A is accepted and it stops the buzzer before any other action (including saving setup or opening settings).

---

## 5. Interactive demo structure

After opening the **Proposal** tab, a mode grid shows all seven modes as separate selectable cards — like the main manual’s section grid. Each card opens its own guided page with its own seeded simulator state, steps, **Show me** playback, live callout and mode strip in the stage readout. Simulation-only helpers are clearly styled and never presented as watch controls.

Every mode page begins one mode back so the first step is always a real **D hold 3 s** cycling into the selected mode; the rest of the page explores that mode:

1. **Seconds** — starts in Alarm; hold D 3 s to wrap into Seconds (mode index 1 → live seconds). Explains live seconds, the cycle loop and why sleep was removed.
2. **AM / PM** — starts in Seconds; cycle into AM / PM (hand at 12 for AM), then press the simulation `+12 hours` action chip to cross noon and watch the hand swing to 6 for PM.
3. **Weekday** — starts in AM / PM on Monday; cycle into Weekday (1 o’clock), then press `+1 day` to step to Tuesday (2 o’clock).
4. **Moon phase** — starts in Weekday; cycle into Moon phase, then press `+1 day` or `+1 week` to advance the lunar hand.
5. **Battery** — starts in Moon phase; cycle into Battery (Mode 5, 100% full at 12). Three presses of `Drain 25%` reach 25% (Needs replacement), then one more reaches 0% at 6 o’clock.
6. **GMT** — starts in Battery (Mode 5) at 10:08; cycle into GMT (Mode 6, 24-hour scale), tap A to open the offset setting, press D five times for GMT+5, then tap A to save. Simulation helpers `+1 hour` / `+12 hours` show hourly stepping.
7. **Alarm** — starts in GMT (Mode 6) at 06:58; cycle into Alarm (Mode 7, 06:58 OFF), tap A to open, set hour 07 (D) + C → minute 00 (D, D) + C → ON (D) → save (A). The `Test alarm sound` helper plays the browser-audio beep pattern; tap A on the watch to stop it.

A static proposal brief sits below the guided content in every proposal view, covering the mode table, capability levels, setting grammar, battery-saving rationale and caveats.

---

## 6. Scope and design notes

- Weekday numbering: **Monday = 1 … Sunday = 7** (ISO ordering).
- Battery gauge: **12 = full, 6 = empty / needs replacement**, right half of the dial only.
- Moon phase: calculated by firmware from the stored calendar/time and a reference epoch using a standard lunar-phase formula with periodic corrections. No radio, app sync or calibration step is required; the displayed phase and hand follow the computed angle.
- Alarm sound explicitly requires new hardware (piezo buzzer + driver). A working audible alarm is not a firmware-only feature on stock Module 5757.
- GMT offsets: whole hours (−12 … +14). Half-hour offsets (for example India UTC+5:30) are not included; the 60-tick dial could represent them with finer steps if needed.
- Battery gauge thresholds (Full/Good/Low/Needs replacement) are illustrative UI labels; the proposal does not define voltage thresholds.
- The mode index uses clock positions 1–7 (Mode N at N o’clock). Because Weekday also uses 1–7 o’clock for Monday–Sunday, the pause, readout mode name and temporary UI index overlay distinguish “mode number” from the live Weekday reading.

---

## 7. Simulator implementation notes

- `watch-engine.js` supports an opt-in `firmware: 'proposal'` mode. With no option (or `firmware: 'official'`), Module 5757 behaviour is unchanged and all official tests pass.
- Proposal state: `secondsMode` (1–7), `gmtOffset`, `alarm { hour, minute, enabled }`, `batteryPercent`, temporary `smartSetting` drafts, and a transient `alarmSounding` state (`ALARM_SOUND_MS = 20000`).
- `display.proposal` carries mode metadata, live readings, the alarm/smart-setting state and `alarmSounding` / remaining time. The dial display is never overridden by the alarm. Official display fields are still emitted so the same SVG stage can render both.
- Moon phase uses Meeus-style lunar/solar ecliptic longitude calculations (`moonPhaseAngle(clockMs)` in `watch-engine.js`) with periodic terms, not a fixed mean-cycle counter; `moonInfo()` returns the resulting phase angle, phase name, illumination and equivalent age.
- Proposal-only simulation helpers: `advanceSimulatedTime(ms)`, `setBatteryPercent(percent)`, `drainBattery(step)`, `triggerAlarm()`.
- Alarm auto-trigger occurs when the simulated clock crosses into the enabled alarm minute in any mode, including setup. While `alarmSounding` is active, A returns `alarm-stop`; B/C/D return `alarm-sounding` and do nothing. Manual `triggerAlarm()` is the Test alarm sound simulation helper (requires saved, enabled alarm outside setup). Web Audio in `app.js` plays a two-beep pattern every 650 ms while sounding and stops with the engine state.
- The page keeps a separate proposal engine instance and a proxy facade so official sections never share state with the proposal tab.
- Proposal theme (red), mode grid, helpers, live callouts and brief are CSS/JS scoped to `body.is-proposal` and `activeChapter === 'proposal'`.

---

## 8. Source and status

- Official watch reference for the base behaviour: [Casio Operation Guide, Module 5757](https://support.casio.com/global/en/wat/manual/5757_en/) (published July 2026).
- Official manual rewrite: [MANUAL.md](MANUAL.md).
- Formal engineering proposal: [FORMAL_PROPOSAL.md](FORMAL_PROPOSAL.md).
- Status: exploratory concept for discussion. Not an official Casio feature, not a product announcement, and not validated against Casio firmware or hardware.
