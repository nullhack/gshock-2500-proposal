# Engineering Proposal: Multi-Purpose Seconds Hand for the G-SHOCK 2500 Series

**Future Module 5757 platform concept — seven-mode seconds-hand display**

| | |
| --- | --- |
| **To** | Casio Computer Co., Ltd. — Watch Engineering Team (Module Development) and Product Planning |
| **From** | nullhack, independent concept author (GitHub: [@nullhack](https://github.com/nullhack)) |
| **Date** | 21 December 2026 |
| **Version** | 1.1 — engineering review draft |
| **Status** | Unsolicited concept for feasibility discussion only |
| **Reference product** | G-SHOCK 2500 Series (GMC-2500-1A, Module 5757) |
| **Supporting materials** | [Live interactive simulator](https://nullhack.github.io/gshock-2500-proposal/) · source and tests on `gh-pages` |

> **Notice.** This is an unsolicited, unofficial proposal, not Casio documentation or a product announcement. It is based only on Casio's public Module 5757 operation guide and the watch's exterior. The author has no access to Casio firmware, schematics or internal specifications; technical assumptions require verification by Casio engineers. G-SHOCK is a trademark of Casio Computer Co., Ltd.

---

## 1. Proposal summary

Module 5757's small-seconds hand normally ticks once per second. Holding D for three seconds enters second-hand sleep and parks it at 6 o'clock, saving energy but displaying no information.

This proposal replaces that single sleep state with a **seven-mode seconds-hand cycle** advanced by the same **D hold of 3 seconds** in Timekeeping:

**Seconds · AM / PM · Weekday · Moon phase · Battery · GMT · Alarm**

The idea is deliberately small: reuse the existing hand, dial, window and four buttons. It does not propose new buttons, a digital display or a redesigned case.

**Tier 1 — probably only a firmware update of the existing watch.** Modes 1–4, the D-hold cycle and replacement of sleep are expected to require firmware changes only, with no new movement, dial, buttons or sensors, subject to program-memory and timing confirmation. This would give the idle seconds hand much more functionality while keeping the battery-saving behaviour almost intact for Modes 2–4: instead of sitting permanently at 6 o'clock, the hand is parked between rare updates (two steps a day, one step a day, or about two ticks a day). Seconds mode remains available at the current ticking rate. Whether already-shipping watches could receive such an update in the field is a separate service decision; the existing hardware itself is unchanged.

**Tier 2 — extended / new module firmware.** GMT offset storage and configuration, plus Alarm setup logic, need persistent settings and additional firmware. A new module program may be required; field deployment beyond a firmware-only Tier 1 change is not assumed.

**Tier 3 — hardware revision.** An audible alarm requires a piezo buzzer and driver. A trustworthy battery gauge requires voltage sensing. Additional window strings may require wheel printing/tooling.

**Requested action:** a feasibility review of **Tier 1** first, and feedback on the hardware points in Section 4. No product commitment is requested.

---

## 2. Proposed behaviour

### 2.1 Mode cycle

Hold **D for 3 seconds** in Timekeeping to advance one mode; the cycle wraps.

| Mode | Hand reading | Window | Update cadence | Setup | Tier |
| --- | --- | --- | --- | --- | --- |
| **M1 Seconds** | Live seconds, 0–59 | Date | 1 step/second | None | 1 |
| **M2 AM / PM** | 12 = AM, 6 = PM | Date | 2 steps/day | None | 1 · battery-saving |
| **M3 Weekday** | 12 = Sun, 1–6 = Mon–Sat | Date | 1 step/day | None | 1 · battery-saving |
| **M4 Moon phase** | 12 new · 3 first quarter · 6 full · 9 last quarter (clockwise) | Date | ~2 ticks/day average | None | 1 · battery-saving |
| **M5 Battery** | Right-half gauge: 12 = full → 6 = empty / replacement | Date | Static until level changes | None | 3 (true gauge) |
| **M6 GMT** | Second-zone hour on 24-hour scale (15°/hour) | Date | 1 step/hour | Tap A; B/D adjust | 2 |
| **M7 Alarm** | Alarm hour on 24-hour scale (15°/hour) | Minutes 00–59 when ON; `OFF` when disabled | Static until edited or triggered | Tap A; hour → minute → on/off | 2 setup · 3 sound |

### 2.2 Selection, feedback and persistence

On a completed D hold of 3 seconds in Timekeeping:

1. The seconds hand makes one full clockwise turn.
2. It pauses briefly at the selected mode's clock position (1 o'clock = M1 … 7 o'clock = M7) to identify the mode.
3. It settles on the mode's live reading and resumes that mode's update cadence.

Illustrative prototype timing is ~0.9 s turn, ~1.3 s index pause and ~0.35 s settle. Buttons other than C are ignored during the transition (~2.55 s); C remains the official fast-hand escape. The mode index and 24-hour guide ring are simulator aids, not proposed dial printing.

- The selected mode persists across Stopwatch, official time/date setting, alignment and hand shift. Those functions temporarily use the seconds hand as officially documented; the selected mode resumes on return to Timekeeping.
- A fresh battery / cleared state starts in **M1 Seconds**.
- D hold 3 s is accepted only in Timekeeping when no setting, transition or other lock is active.
- M2–M4 provide the battery-saving function previously served by sleep: no continuous ticking, with the hand parked between rare updates.

### 2.3 Mode notes

- **M1 Seconds:** normal running seconds; no new behaviour.
- **M2 AM / PM:** matches the existing setting convention (seconds hand at 0 s = AM, 30 s = PM), now reused as a persistent read-only display.
- **M3 Weekday:** Sunday = 12 (0), Monday = 1 … Saturday = 6; advances at date rollover.
- **M4 Moon phase:** firmware computes lunar phase angle from the stored calendar/time using a standard lunar-phase formula with periodic corrections (Meeus-style solar/lunar longitude terms) rather than a fixed mean-cycle counter. No radio, app sync or calibration is required. Average motion is about 12° per day; actual speed varies with the Moon's orbit.
- **M5 Battery:** 12 = full (100%), 3 = 50%, 6 = empty / needs replacement (0%). Simulator labels Full ≥80%, Good ≥55%, Low ≥30%, Needs replacement <30% are illustrative only. A firmware-only estimate from age/service counters would be approximate; a trustworthy gauge needs voltage sensing.
- **M6 GMT:** 12 o'clock = 00/24 h, 3 = 06, 6 = 12, 9 = 18. Offset range is whole hours −12…+14, wrapping. Half-hour offsets and automatic DST are not included. Tap A enters offset setting; D = +1 h, B = −1 h (hold repeats); A saves, hold C 1 s cancels. The draft is previewed by the hand and is not applied until saved.
- **M7 Alarm:** hour shown on the hand, minutes or `OFF` in the window. Tap A opens setup: C advances through hour → minute → on/off, B/D adjust the active field, A saves, hold C 1 s cancels. When enabled and the clock reaches the set time in any mode or screen, the added buzzer beeps for about 20 seconds and stops automatically. Tap A stops it sooner; while sounding, B/C/D are ignored and the dial continues showing normal information. Stopping the buzzer does not open settings or save a draft.

---

## 3. Interaction specification

### 3.1 Button grammar

| Context | A | B | C | D |
| --- | --- | --- | --- | --- |
| **Timekeeping — read-only M1–M5** | Tap: ignored. Hold 2 s: time setting. Hold 5 s: alignment | LED light | Enter Stopwatch | Hold 3 s: cycle mode |
| **Timekeeping — editable M6–M7** | Tap: open setup. Hold 2 s: time setting. Hold 5 s: alignment | LED light | Enter Stopwatch | Hold 3 s: cycle mode |
| **Smart setting (GMT / alarm)** | Save and return to Timekeeping | Adjust backward; hold repeats | Next field | Adjust forward; hold repeats |
| **Smart setting cancel** | — | — | Hold 1 s: cancel without saving | — |
| **Alarm sounding (any context)** | Tap: stop sound | Ignored | Ignored | Ignored |
| **Official setting, alignment, Stopwatch** | As official Module 5757 | As official | As official | As official |

### 3.2 Priority and edge rules

1. **Alarm sounding outranks other input:** only A is accepted; it stops the buzzer without saving a draft, changing mode or opening settings. If the alarm fires during setup, the next A performs the normal save.
2. **Transition lock:** non-C input is ignored during the full turn, index pause and settle. C may enter Stopwatch as the official fast-hand escape; the selected mode resolves deterministically before returning to Timekeeping.
3. **Official functions take precedence:** time/date setting and alignment temporarily own the seconds hand and display; on save or cancel the selected proposal mode resumes. Stopwatch and hand shift behave as officially documented.
4. **Alarm is orthogonal to dial state:** it can trigger in Timekeeping, Stopwatch, setting or alignment and does not alter the underlying mode. A read-only mode's A tap is ignored, but the official A holds (2 s / 5 s) still work.
5. **Calendar rollover:** weekday and moon phase update from the same calendar/time source; midnight, leap-day and year rollover must be verified on target firmware.

---

## 4. Engineering impact

### 4.1 What is reused and what changes

| Area | Tier 1: M1–M4 + cycling (firmware update to existing watch) | Tier 2: GMT / alarm setup logic | Tier 3: hardware-dependent features |
| --- | --- | --- | --- |
| **Exterior / mechanism** | Reused: case, dial, four buttons, hand drive, 3-row window, main hands | Reused | Buzzer, driver and acoustic path; voltage sensor; possible wheel tooling |
| **Firmware** | Mode state machine, transition timing, weekday exposure, lunar calculation; sleep replaced by M2–M4 parking | GMT offset storage/preview; alarm hour/minute/enable fields and match logic | Buzzer pattern/timeout; gauge reading/mapping |
| **Persistent state** | Selected mode | GMT offset, alarm settings | Sensor calibration/level state |
| **Display** | Existing seconds-hand positions and current date window | Need to display `OFF`, `ON`, signed offsets and 2-digit values in the 3-row window | New wheel glyphs if current inventory cannot render them |
| **Power** | Lower hand-step duty in M2–M4; calculation cadence must fit existing budget | Minimal added configuration state | Buzzer peak/average current; sensor sampling current |
| **Service / production** | Probable firmware update of the existing watch; new production firmware build required; field-update path is a separate service decision | Extended/new module program likely | New hardware revision |

### 4.2 Energy and display notes

- **Battery-saving intent:** M2–M4 preserve the core benefit of second-hand sleep — the hand does not tick continuously — while still showing useful information. M1 is the baseline ticking mode. No measured current figures are claimed; actual hand-drive energy, MCU calculation duty and sleep current must be measured.
- **24-hour legibility:** on a 12-hour dial, 00 and 12 both map to 12 o'clock, and 06/18 both map to 3/9 o'clock. The simulator's labelled 24H guide ring is documentation UI; production would rely on printed markers and the operation manual unless a dial change is chosen.
- **Ambiguity:** 1–6 o'clock is used both for the transient mode index (1–7) and live weekday readings (Mon–Sat; Sunday = 12). The entry pause and readout identify the mode number; the manual must teach the distinction.
- **Window strings:** current letter/dot codes (`ST`, `HS`, `G`, dots) differ from multi-character strings such as `OFF`, `ON`, `+5` or `−3`. Confirm whether the existing wheel and driver can produce them before relying on Tier 2 UI.

### 4.3 Points to validate on Casio hardware

1. **Tier 1 firmware headroom:** existing program-memory, timer/interrupt and hand-drive resources for the state machine, weekday, lunar calculation and low-rate positioning.
2. **Seconds-hand positioning:** ability to step to 6°, 15° and 30° positions and arbitrary lunar angles without accuracy or power penalties.
3. **Window capability:** whether existing printing/driver supports the strings needed by Tier 2/3 or requires tooling.
4. **Hardware integration:** space, sealing, acoustic path and electrical budget for a piezo buzzer; accuracy, placement and sampling duty for voltage sensing.

---

## 5. Prototype evidence and limitations

A working interactive simulator is available at <https://nullhack.github.io/gshock-2500-proposal/>. Its source code and automated tests are maintained on the repository's `gh-pages` branch.

- **24 automated tests pass:** 11 cover official Module 5757 behaviour; 13 cover proposal cycle order, transition locking, mode mappings, lunar accuracy against known phase dates, GMT/alarm setup, alarm priority/auto-stop/recovery, battery gauge, persistence and simulation helpers.
- Browser flows have been exercised in headless Chromium across official sections, proposal guided modes, auto-demos and responsive layouts.

The prototype validates interaction logic and documentation consistency only. It does **not** validate firmware memory, electrical design, hand-drive accuracy, power consumption, acoustics, sensor performance, mechanical fit, water/shock resistance, tooling or manufacturing. Casio engineering validation is required for all hardware-related claims.

---

## 6. References

- Casio, *Operation Guide, Module 5757* (July 2026): <https://support.casio.com/global/en/wat/manual/5757_en/>
- PDF: <https://www.casio.com/content/dam/casio/global/support/manuals/watches/pdf/57/5757/qw5757_EN.pdf>
- G-SHOCK 2500 Series product information: <https://gshock.casio.com/us/products/analog/2500/>
- Interactive simulator: <https://nullhack.github.io/gshock-2500-proposal/>
- Official-behaviour manual: [MANUAL.md](MANUAL.md)
