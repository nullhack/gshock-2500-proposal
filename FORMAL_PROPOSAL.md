# Engineering Proposal: Multi-Purpose Seconds Hand for the G-SHOCK 2500 Series

**Future Module 5757 platform concept — seven-mode seconds-hand display**

| | |
| --- | --- |
| **To** | Casio Computer Co., Ltd. — Watch Engineering Team (Module Development) and Product Planning |
| **From** | nullhack, independent concept author (GitHub: [@nullhack](https://github.com/nullhack)) |
| **Date** | 21 December 2026 |
| **Version** | 1.0 — engineering review draft |
| **Status** | Unsolicited concept for feasibility discussion only |
| **Reference product** | G-SHOCK 2500 Series (GMC-2500-1A, Module 5757) |
| **Supporting materials** | [Live interactive simulator](https://nullhack.github.io/gshock-2500-proposal/) (source and tests maintained on the repository's `gh-pages` branch) |

> **Important notice.** This is an unsolicited, unofficial design proposal. It is not Casio documentation, not a product announcement, and not a commitment or request for a product decision. The author has no access to Casio schematics, firmware, internal specifications, or confidential information; all statements about Module 5757 are based only on Casio's public operation guide and the physical exterior of the watch. G-SHOCK is a trademark of Casio Computer Co., Ltd. Any technical assumptions in this document require verification by Casio engineers.

---

## 1. Executive summary

Module 5757 in the G-SHOCK 2500 Series has a small analog seconds hand that normally ticks once per second. Its existing battery-save state (“second-hand sleep”, entered by holding D for three seconds in Timekeeping) parks that hand at the 6 o'clock position. The hand is then idle, saving energy but conveying no information.

This proposal suggests replacing that single sleep state with a **seven-mode seconds-hand cycle** in Timekeeping, advanced by the same **D hold for three seconds** gesture:

1. **Seconds** — normal running seconds.
2. **AM / PM** — 12 o'clock = AM, 6 o'clock = PM.
3. **Weekday** — 1–7 o'clock = Monday–Sunday.
4. **Moon phase** — 12 = new, 3 = first quarter, 6 = full, 9 = last quarter.
5. **Battery** — right-half gauge, 12 = full → 6 = empty / needs replacement.
6. **GMT** — second-zone hour on a 24-hour scale.
7. **Alarm** — alarm hour on a 24-hour scale; alarm minutes/OFF in the date window.

The concept is designed around the existing four buttons, dial aperture, hands and 3-row window. It does not propose a new case, extra buttons, a digital display or a field firmware update.

The proposal has three distinct implementation tiers:

- **Tier 1 — firmware only (candidate):** Modes 1–4, cycling logic and removal of sleep. The same movement hardware, dial and button layout are retained, subject to program-memory, timer and power-budget review.
- **Tier 2 — extended / new module firmware:** Modes 6–7 configuration logic and a stored GMT offset, likely requiring a new module program and non-volatile state. Existing watches are not assumed to be upgradeable.
- **Tier 3 — hardware revision:** an audible alarm requires a piezo buzzer and driver; a trustworthy battery gauge requires voltage sensing; additional window strings may require wheel tooling.

**Requested action:** a preliminary feasibility review of the Tier 1 concept and feedback on the assumptions and open questions in Section 10. No product commitment is requested.

---

## 2. Scope and status

### 2.1 In scope

- Functional behaviour of the seven seconds-hand modes.
- Button interaction, configuration flows and interaction with existing official functions.
- Mapping of features to firmware, module-program and hardware-change tiers.
- Identification of engineering constraints, risks and questions for Casio.

### 2.2 Out of scope

- Detailed electronic or mechanical design, PCB layout, gear train changes or housing design.
- Certification, regulatory, manufacturing, cost or schedule analysis.
- Claims about available ROM, RAM, timer, display-driver or non-volatile-memory capacity.
- A request to modify existing shipping products or provide field updates.

### 2.3 Baseline assumption

The concept assumes a **future production module program or hardware revision**, not a field update to existing Module 5757 watches. The author does not know whether Module 5757 is firmware-updateable; existing units should be assumed not to be.

---

## 3. Current baseline and design rationale

### 3.1 Official Module 5757 behaviour relevant to this proposal

Based on Casio's public [Operation Guide, Module 5757](https://support.casio.com/global/en/wat/manual/5757_en/):

- Analog timekeeping with hour and minute hands, a small-seconds subdial at 9 o'clock, and a 3-row date window at 3 o'clock.
- Four side buttons A, B, C, D.
- Timekeeping Mode, Stopwatch Mode (30-minute range, 1-second units), time/date setting, hand alignment, and hand-shift functions.
- **Second-hand sleep:** holding D for three seconds in Timekeeping parks the seconds hand at the 30-second (6 o'clock) position. The clock continues running.
- **Setting grammar:** A hold 2 s enters time/date setting; B/D adjust, C advances fields, A saves, hold C cancels.
- **Alignment:** A hold 5 s starts alignment; C advances between second hand, main hands and day wheel; A saves.
- **Fast-hand handling:** the minute hand advances in 20-second steps; B light and hand shift are disabled during fast-hand motion; hold C for 1 second returns to Timekeeping from another mode.

### 3.2 Opportunity

The seconds subdial already has 60 positions and is driven by existing hand-drive hardware. Several low-rate pieces of information — AM/PM, weekday, lunar phase, a second time zone's hour, a battery level — can be represented with that same hand at much lower step rates than once per second. Grouping these into parked-hand modes preserves a battery-saving option while making the hand useful.

### 3.3 Design goals

1. **Reuse existing hardware** — no new buttons, no dial cut-outs, no additional display element.
2. **Preserve official grammar** — A holds, B light, C stopwatch exit, hold C dismiss, stopwatch and alignment remain unchanged.
3. **Energy awareness** — low-cadence modes park the hand between updates; Seconds remains available at today's cadence.
4. **Clear feedback during selection** — a full turn and brief indexed pause identify the selected mode before the live reading begins.
5. **Clearly separate firmware ideas from hardware requests** — no silent assumption that sound or voltage sensing is free.

---

## 4. Proposed user-facing behaviour

### 4.1 Mode cycle

Hold **D for 3 seconds** in Timekeeping to advance one mode. The cycle wraps:

**M1 Seconds → M2 AM / PM → M3 Weekday → M4 Moon phase → M5 Battery → M6 GMT → M7 Alarm → M1 Seconds**

| Mode | Hand reading | Window reading | Update cadence | Setup | Capability tier |
| --- | --- | --- | --- | --- | --- |
| **M1 Seconds** | Live seconds, 60 positions | Date | 1 step/second | None | Tier 1 |
| **M2 AM / PM** | 12 = AM, 6 = PM | Date | 2 steps/day | None | Tier 1 |
| **M3 Weekday** | 1–7 o'clock = Mon–Sun | Date | 1 step/day | None | Tier 1 |
| **M4 Moon phase** | 12 new, 3 first quarter, 6 full, 9 last quarter, clockwise | Date | ~2 ticks/day average | None | Tier 1 |
| **M5 Battery** | Right-half gauge: 12 = full → 6 = empty/replacement | Date | Static until level changes | None proposed | Tier 3 (true gauge) |
| **M6 GMT** | Second-zone hour on 24-hour scale (15°/hour) | Date | 1 step/hour | Tap A; B/D adjust | Tier 2 |
| **M7 Alarm** | Alarm hour on 24-hour scale (15°/hour) | Minutes 00–59 when ON; `OFF` when disabled | Static until edited or triggered | Tap A; hour → minute → on/off | Tier 2 logic, Tier 3 sound |

**Battery-saving group:** M2, M3 and M4 have no continuous ticking; their hands rest between rare updates. M1 remains the baseline one-step-per-second mode. The present sleep state is intentionally replaced by this cycle.

### 4.2 Entry sequence and feedback

On a successful D hold of 3 seconds in Timekeeping:

1. **Full turn:** the seconds hand rotates one complete clockwise revolution.
2. **Mode-index indication:** it pauses briefly at the selected mode's clock position (1 o'clock = M1 … 7 o'clock = M7) so the wearer can count/identify the mode.
3. **Settle:** the hand moves to the live reading for that mode and resumes the mode's normal update cadence.

Prototype timing (illustrative and open to tuning): ~0.9 s full turn, ~1.3 s index pause, ~0.35 s settle. Buttons other than C are ignored during the transition (~2.55 s total) to avoid corrupting state; C remains available as the existing fast-hand escape. The mode-index display on the simulator is a documentation aid; no new dial printing is required or assumed.

### 4.3 Persistence and defaults

- The selected mode persists across Stopwatch, official time/date setting, alignment and hand shift. Those functions temporarily use the seconds hand exactly as the official design does; the selected mode resumes on return to Timekeeping.
- A fresh battery / cleared state starts in **M1 Seconds**.
- D hold 3 s only changes the mode when in Timekeeping and not inside another setting or lockout.
- The mode change is a normal Timekeeping interaction; it does not disturb the main hands, date or clock.

---

## 5. Mode specifications

### M1 · Seconds

- **Hand:** live seconds, 0–59.
- **Window:** current date.
- **Cadence:** one 6° step per second.
- **Setup:** none.
- **Tier:** 1 — firmware only.

### M2 · AM / PM

- **Hand:** 12 o'clock = AM; 6 o'clock = PM (180° separation).
- **Window:** date.
- **Cadence:** two transitions per day, at noon and midnight.
- **Relationship to existing UI:** matches the official setting convention where the seconds hand at 0 s denotes AM and at 30 s denotes PM.
- **Setup:** none.
- **Tier:** 1 — firmware only.

### M3 · Weekday

- **Hand:** 1 o'clock = Monday, 2 = Tuesday, … 7 = Sunday (ISO ordering).
- **Window:** date.
- **Cadence:** one 30° step per day at date rollover.
- **Assumption:** the calendar logic already tracks weekday internally; exposing it requires new logic but no new sensor.
- **Ambiguity note:** positions 1–7 are reused by the mode index. Because the index is only a transient entry pause, the live weekday reading is positional only and the wearer must distinguish “mode selection” from “weekday reading” by timing/context and documentation.
- **Setup:** none.
- **Tier:** 1 — firmware only.

### M4 · Moon phase

- **Hand:** one clockwise revolution per lunar cycle: 12 = new moon, 3 = first quarter, 6 = full moon, 9 = last quarter.
- **Window:** date.
- **Cadence:** continuous low-rate progression, about 12° per day on average (~2 subdial ticks/day); the exact angle varies with the Moon's orbital speed.
- **Calculation:** firmware computes the lunar phase angle from the stored calendar/time using a standard lunar-phase formula with periodic corrections (Meeus-style solar/lunar ecliptic longitude terms), anchored by a reference epoch. The prototype uses this approach rather than a constant mean-cycle counter.
- **Sync:** no radio, app sync or user calibration is assumed.
- **Setup:** none.
- **Tier:** 1 — firmware only, subject to numerical/storage review.

### M5 · Battery

- **Hand:** right-half fuel gauge; 12 o'clock = full (100%), 3 o'clock = 50%, 6 o'clock = empty / needs replacement (0%). Remaining left-half positions are not used.
- **Window:** date.
- **Cadence:** static until the measured level changes.
- **Simulator labels (illustrative, not normative):** Full ≥ 80%, Good ≥ 55%, Low ≥ 30%, Needs replacement < 30%.
- **Hardware requirement:** a truthful gauge requires voltage sensing/comparison hardware and a suitable measurement schedule. A firmware-only estimate based on battery age, step counts or service timer would be approximate and is not proposed as a replacement for real sensing.
- **Setup:** none.
- **Tier:** 3 — hardware revision.

### M6 · GMT

- **Hand:** second time zone's hour on a 24-hour scale: 12 o'clock = 00/24 h, 3 = 06 h, 6 = 12 h, 9 = 18 h; each hour is 15° (2.5 subdial ticks). On a 12-hour dial this is visually ambiguous without a guide, so the interactive simulator shows a documentation-only 24H overlay ring; the watch itself would rely on its printed markers and manual.
- **Window:** date in normal display.
- **Cadence:** one 15° step per hour.
- **Offset range:** whole hours −12 … +14, wrapping at the ends. Half-hour offsets are not included in this proposal; a 60-position hand could support finer steps if desired, but the setup and display would need rethinking.
- **Setup:** tap A in Timekeeping while M6 is active to open offset setting. Window shows signed offset; hand previews the resulting second-zone hour. D = +1 h, B = −1 h (hold to repeat); A saves; hold C 1 s cancels without saving. Draft is not applied until saved.
- **Persistence:** offset stored across mode changes and power loss; storage method depends on module architecture.
- **No automatic DST:** the offset is manual; DST changes require user adjustment.
- **Tier:** 2 — extended/new module firmware (stored offset and setup logic).

### M7 · Alarm

- **Hand:** alarm hour on the same 24-hour scale as GMT.
- **Window:** alarm minutes (00–59) when enabled; `OFF` when disabled. A new alarm defaults to OFF.
- **Cadence:** static while displayed.
- **Setup:** tap A while M7 is active to open setup. C advances through **hour → minute → on/off**. D/B adjust the current field (D/B toggles on/off); A saves; hold C 1 s cancels without saving. In field order, hour display uses the hand and window shows 2-digit hour; minute display uses the window; enabled field shows `ON`/`OFF` with supporting dots per existing wheel capability (to be confirmed).
- **Trigger:** when the clock reaches the saved hour and minute with the alarm enabled, the added buzzer plays a repeating beep for about 20 seconds and stops automatically.
- **Interaction while sounding:** **tap A stops the sound.** B, C and D are ignored while sounding; stopping the sound does not open settings. If the alarm fires during configuration or another mode, A still stops it first; a subsequent A performs the normal save/open action.
- **Dial behaviour:** the hands and window keep showing normal timekeeping/current mode information; the alarm does not repurpose the dial.
- **Hardware requirement:** a working audible alarm requires a **new piezo buzzer and driver**. Stock Module 5757 has no known sound transducer; firmware alone cannot add audio. The simulator uses browser Web Audio only as a stand-in.
- **Tier:** configuration logic is Tier 2; audible sound is Tier 3 hardware.

---

## 6. Interaction and state-machine specification

### 6.1 Button grammar

| Context | A | B | C | D |
| --- | --- | --- | --- | --- |
| **Timekeeping — read-only mode (M1–M5)** | Tap: ignored; Hold 2 s: official time setting; Hold 5 s: official alignment | LED light | Enter Stopwatch | Hold 3 s: cycle mode |
| **Timekeeping — editable mode (M6–M7)** | Tap: open setup; Hold 2 s: official time setting; Hold 5 s: official alignment | LED light | Enter Stopwatch | Hold 3 s: cycle mode |
| **Smart setting (GMT/alarm)** | Tap: save and return to Timekeeping | Adjust backward; hold repeats | Next field | Adjust forward; hold repeats |
| **Smart setting (cancel)** | — | — | Hold 1 s: cancel without saving | — |
| **Alarm sounding (any context)** | Tap: stop sound | Ignored | Ignored | Ignored |
| **Official setting / alignment / Stopwatch** | As official Module 5757 | As official | As official | As official |

Existing A holds (2 s setting, 5 s alignment) remain official even when a proposal mode is active. A short tap is currently unused in Timekeeping and is assigned only for editable proposal modes; read-only modes explicitly ignore it.

### 6.2 Mode-transition lock

- A D hold of 3 s is accepted only in Timekeeping outside other locks/settings.
- During the full turn, index pause and settle, non-C inputs are ignored. C may still enter Stopwatch, consistent with fast-hand handling; if C exits to Stopwatch, the mode transition must resolve safely (proposal: complete selection or leave prior mode deterministically—implementation to define and test).
- The selected mode only changes after the D hold completes, not on a shorter press.

### 6.3 Priority rules

1. **Alarm sounding** outranks all input: only A is accepted and it stops the buzzer. It does not save a setting, change mode or enter Stopwatch.
2. **Fast-hand / transition lock** ignores conflicting input except the documented C escape.
3. **Official time/date setting and alignment** temporarily own the seconds hand and display; on save or cancel, the selected proposal mode and interval state resume.
4. **Stopwatch** uses the seconds hand for elapsed seconds as officially documented. Exiting or resetting returns to the selected proposal mode (hold C 1 s exits and resets).
5. **Alarm trigger** can occur in any mode or screen, including inside Stopwatch or a setting screen, and does not alter the underlying state.

### 6.4 Edge cases to define during implementation

- Cycling when the selected mode is editable or a setting is unsaved: proposal only accepts cycle in Timekeeping idle with no draft; D hold is ignored otherwise.
- Alarm firing exactly while entering Stopwatch or during alignment: state transitions must not lose the selected proposal mode; the alarm-sounding state is orthogonal to dial mode.
- Month/date rollover for weekday and moon phase: both update from the same calendar tick; behavior across midnight, leap day and year rollover must be tested.
- Battery replacement: selected mode and GMT/alarm settings reset to defaults unless retained by the module's power architecture; proposal default is M1 Seconds, GMT offset +0, alarm OFF.
- Locale: weekday ordering fixed Mon–Sun for this proposal; localization is a product decision.

---

## 7. Engineering impact and feasibility tiers

### 7.1 Feature-to-impact matrix

| Subsystem | Tiers 1–2: modes, cycle, setup | Tier 3: battery gauge | Tier 3: audible alarm | Potential wheel/tooling impact |
| --- | --- | --- | --- | --- |
| **MCU program memory** | New mode state machine, calendar/weekday, lunar calculation, offset storage, setup flows | ADC/comparator reading and gauge mapping | Alarm match logic and sound driver control | Text strings if not already supported |
| **RAM / persistent state** | Selected mode, GMT offset, alarm hour/minute/enable | Calibration/level state | Alarm settings already in Tier 2 | — |
| **Timers / interrupts** | Low-rate mode updates and button timing; lunar update scheduling | Periodic voltage sampling | Buzzer pattern timing and 20 s timeout | — |
| **Hand drive** | Existing 60-position seconds drive; low-rate steps; no new motor assumed | Parked at analog level | No change to drive during sound | — |
| **Window / display** | Existing numerals plus alpha codes; `OFF`, `ON`, signed offsets, 2-digit values may or may not be supported by current wheel | Date unchanged | Minutes/OFF display | Possible wheel print/tooling change for new glyphs |
| **Power** | Reduced duty cycle in M2–M4; lunar calculation frequency to budget | Sensor/sample current | Buzzer peak and average current; may affect battery life | — |
| **Mechanical** | None proposed | Sensor/placement | Buzzer, acoustic path, sealing, shock/water resistance, space | — |
| **Serviceability** | New production firmware build, not field update | — | New hardware revision | — |

### 7.2 Tier 1 — firmware only (candidate)

**Includes:** M1–M4, D-hold cycling, removal/replacement of second-hand sleep, transition lock, mode persistence across modes.

**Conditional on Casio engineering confirming:**

- Sufficient program memory for lunar calculation tables/algorithm, calendar weekday, state machine and setup logic.
- Available timer/RTC architecture for low-rate lunar steps and midnight updates.
- Ability to drive the existing seconds hand to arbitrary step positions with acceptable accuracy and energy.
- No conflict with official setting/alignment/stopwatch/fast-hand logic.
- Removal of sleep satisfies product requirements or the cycle is considered a superseding battery-save design.

**Not required:** new case, dial, buttons, hand motor, sensor or buzzer.

### 7.3 Tier 2 — extended / new module firmware

**Includes:** M6 GMT (stored offset, setup preview, 24-hour reading), M7 configuration logic (hour/minute/enabled fields), alarm matching and stop priority.

**Key implications:**

- New module program build, likely new production firmware; existing watches are assumed not field-updateable.
- Non-volatile storage or battery-backed retention for GMT offset and alarm settings, depending on existing architecture.
- Additional display strings (`OFF`, `ON`, signed offsets). If existing wheel inventory lacks these glyphs, a tooling change moves that part into Tier 3.
- Validation of how 15° (2.5 ticks) hourly steps are driven; half-step/positioning behavior should be checked on hardware.

### 7.4 Tier 3 — hardware revision

1. **Audible alarm (M7):** piezo buzzer plus driver, mechanical/acoustic integration, space and sealing validation, drive current and EMC considerations, 20-second timeout logic. Without this, M7 could exist only as silent configuration/display, which is not the proposed feature.
2. **Battery gauge (M5):** voltage sensing/comparator, sampling method, load compensation and threshold calibration. Labels should be defined by engineering, not by this concept.
3. **Window glyphs:** any additional printed characters/symbols required for offsets, `ON`/`OFF`, or 2-digit values.

---

## 8. Power and battery considerations

The proposal is motivated by energy awareness, but it does not claim measured savings. Qualitative expectations:

- **M1 Seconds:** same continuous ticking duty as current normal mode.
- **M2 AM/PM:** two hand steps per day vs 86,400 seconds/day; negligible continuous drive.
- **M3 Weekday:** one step per day.
- **M4 Moon phase:** about two ticks per day average, with periodic computation (frequency and cost must fit the MCU budget).
- **M5 Battery:** static unless sensing updates the hand.
- **M6 GMT:** 24 steps per day.
- **M7 Alarm:** static; alarm adds buzzer load only when triggered.

Engineering validation needed: actual current per hand step, quiescent MCU cost of lunar/calendar calculations, sensor sampling cost, buzzer peak/average current and effect on battery-life targets under Casio's test conditions.

---

## 9. Display and legibility considerations

- **24-hour ambiguity:** a 24-hour scale on a 12-hour subdial maps 00 and 12 to 12 o'clock and 06/18 to 3/9 o'clock; without labels, an observer cannot distinguish AM/PM from the hour alone. The simulator's labelled 24H ring is documentation UI only. If printed markings are undesirable, the product manual must teach the mapping.
- **Weekday vs mode index:** both use 1–7 o'clock. The transient entry pause identifies mode number; the live weekday reading is intended to be learned via the manual.
- **Right-half battery gauge:** the 12-to-6 clockwise path occupies half the dial; readings are qualitative, not a precision instrument.
- **Moon phase:** eight compass positions are conventional; the hand moves continuously between them.
- **No new labels on the dial:** the concept assumes the existing 3-row window and dial print are unchanged except where Tier 3 tooling is explicitly noted.

---

## 10. Assumptions, risks and open questions for engineering

### 10.1 Assumptions

1. The proposal targets a future module program or hardware revision, not existing units.
2. Existing button hardware supports simultaneous hold detection and 3-second timing as already used for sleep.
3. The existing seconds hand can be positioned to the required angles with sufficient accuracy and acceptable power.
4. Existing firmware architecture can support the additional state and persistent settings, subject to verification.
5. The date wheel already supports or can be extended to support proposal strings; otherwise window-related features require tooling.
6. No radio, Bluetooth or smartphone sync exists in this concept; moon phase, weekday and GMT are computed/stored locally.

### 10.2 Risks

- **Program-memory pressure** from lunar ephemeris terms and state logic.
- **Buzzer integration** in a shock-resistant, water-resistant case: space, sealing, acoustic output, battery peak current.
- **Battery sensing** accuracy across temperature, load and cell aging; false “needs replacement” indication.
- **Power regression** if lunar calculations or sensor sampling run too often.
- **User confusion** between mode index, weekday positions and 24-hour readings without additional markers.
- **Multi-step hand drive** reliability for 15°/2.5-tick hourly positions and arbitrary lunar angles.
- **Tooling cost** for new window glyphs.
- **Scope creep:** adding features beyond a future revision or affecting existing product behaviour.

### 10.3 Questions for Casio engineering

| ID | Question |
| --- | --- |
| **Q1** | Is Module 5757 firmware fixed at manufacture, or is there any production/lifecycle path for a new module program? |
| **Q2** | What program-memory and RAM headroom remains for a Tier 1 state machine, calendar weekday logic and a periodic-term lunar calculation? |
| **Q3** | What timer/interrupt and RTC facilities are available for low-rate hand positioning without increasing sleep current? |
| **Q4** | Can the existing 3-row window display all required strings (`OFF`, `ON`, signed offsets, 2-digit minutes), or would new wheel printing/tooling be needed? |
| **Q5** | What is the hand-drive resolution and energy per step for arbitrary seconds-hand positions? |
| **Q6** | Is there space, acoustic path and electrical budget for a piezo buzzer in a future 2500-series movement, and how would it affect water/shock resistance and battery life? |
| **Q7** | Is battery voltage sensing feasible in the existing form factor, and what measurement accuracy/duty cycle is realistic? |
| **Q8** | How does Casio evaluate removal of the existing second-hand sleep feature against product requirements? |
| **Q9** | Would a manual whole-hour GMT offset be acceptable, or are half-hour offsets/DST expectations incompatible with this dial? |
| **Q10** | Is the 2500 Series / Module 5757 platform planned for future revisions where this concept could be evaluated? |

---

## 11. Prototype evidence and limitations

An interactive reference simulator demonstrates the proposed behaviour and is available at <https://nullhack.github.io/gshock-2500-proposal/>. Its source code and automated tests are maintained on the repository's `gh-pages` branch so the main branch remains focused on the written documents.

- The simulator implements the official Module 5757 state machine and an opt-in proposal mode. Official behaviour remains unchanged when the proposal mode is unused.
- Its 24 automated tests (11 for official Module 5757 behaviour and 13 for the proposal) cover cycle order and wrap, transition/index pause and input locking, read-only vs editable A-tap handling, GMT offset setup and cancel, alarm setup, trigger priority and auto-stop, persistence, battery gauge mapping, and lunar-phase calculations checked against known new/full/quarter dates.
- The browser UI has been exercised in headless Chromium across all guided flows, auto-demos and responsive layouts.

**What the prototype verifies:** interaction logic, state-machine consistency, display mapping and documentation clarity.

**What it does not verify:** electrical feasibility, firmware size/timing, hand-drive accuracy, power consumption, acoustic output, sensor performance, mechanical fit, water/shock resistance, tooling, cost or regulatory compliance. The simulator is not a Casio prototype and should not be treated as validation of a production design.

---

## 12. Suggested next steps

1. **Preliminary triage (casual):** confirm whether the Tier 1 concept is architecturally plausible and worth further review.
2. **Requirements review:** identify which modes are desirable, which should be cut, and whether removing sleep is acceptable.
3. **Tier 1 feasibility check:** memory, timers, hand-drive and power assessment with a lab movement.
4. **Tier 2 study:** persistent settings and window glyph constraints for GMT/alarm configuration.
5. **Tier 3 study (only if Tier 1–2 are attractive):** buzzer, battery sensing and tooling trade-offs.

The author would welcome technical corrections, feasibility feedback or a request for further detail on any section.

---

## 13. References

- Casio Computer Co., Ltd., *Operation Guide, Module 5757* (published July 2026): <https://support.casio.com/global/en/wat/manual/5757_en/>
- PDF: <https://www.casio.com/content/dam/casio/global/support/manuals/watches/pdf/57/5757/qw5757_EN.pdf>
- G-SHOCK 2500 Series product information: <https://gshock.casio.com/us/products/analog/2500/>
- Live interactive simulator: <https://nullhack.github.io/gshock-2500-proposal/> (source and automated tests on the `gh-pages` branch)
- Official-behaviour manual: [MANUAL.md](MANUAL.md)

---

## Appendix A — Proposed requirement summary

These identifiers are for discussion; they are not a Casio specification. “T1/T2/T3” denote the tiers in Section 7.

| ID | Requirement | Tier | Notes |
| --- | --- | --- | --- |
| FR-01 | D hold 3 s in Timekeeping advances one mode with wrap M7 → M1 | T1 | Only when idle in Timekeeping |
| FR-02 | Transition shows full turn, mode-index pause, then live reading | T1 | Non-C locked during transition; C escape retained |
| FR-03 | M1 shows live seconds and date | T1 | Baseline cadence |
| FR-04 | M2 shows AM at 12, PM at 6, updating twice daily | T1 | Battery-saving |
| FR-05 | M3 shows Monday–Sunday at 1–7 o'clock, updating at date rollover | T1 | Battery-saving |
| FR-06 | M4 shows computed moon phase, 12 = new, 3 = first quarter, 6 = full, 9 = last quarter | T1 | Periodic corrections; no sync |
| FR-07 | Selected mode persists across Stopwatch, setting, alignment and hand shift | T1 | Resumes on return to Timekeeping |
| FR-08 | A tap opens setup only in M6/M7; read-only modes ignore A tap | T2 logic | A holds 2 s/5 s unchanged |
| FR-09 | GMT setup adjusts whole-hour offset −12…+14, previews, saves with A, cancels with hold C | T2 | Stored across power loss subject to hardware |
| FR-10 | Alarm setup fields hour → minute → enabled, previews, saves with A, cancels with hold C | T2 logic | Default OFF |
| FR-11 | Enabled alarm triggers at matching hour/minute with auto-stop ~20 s | T3 | Requires buzzer |
| FR-12 | While alarm sounds, only A is accepted and stops sound without side effects | T2/T3 | Applies in any mode/screen |
| FR-13 | M5 displays battery level as right-half gauge, 12 full → 6 empty | T3 | True gauge needs voltage sensing |
| FR-14 | New window glyphs do not alter mechanism; tooling impact assessed | T3 if needed | `OFF`, `ON`, signed/custom values |

## Appendix B — Glossary

- **Module 5757:** Casio analog watch movement used in the G-SHOCK 2500 Series reference watch.
- **Timekeeping Mode:** normal time display mode.
- **Smart setting:** the proposal's A-tap configuration state for M6 GMT and M7 Alarm, reusing the official B/D/C/A/hold-C grammar.
- **Fast-hand lock:** official behaviour where conflicting button input is ignored while hands move rapidly after a mode change.
- **Battery-saving modes:** M2–M4, where the seconds hand is parked between low-frequency updates.
- **Tier 1 / 2 / 3:** firmware-only candidate, extended/new module firmware, and hardware-revision categories used in this document.
- **Synodic month:** average lunar phase cycle of about 29.53 days; the proposal uses a phase-angle calculation rather than a fixed counter.
