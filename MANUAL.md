# G-SHOCK 2500 Series — Operation Manual

**Module 5757 · GMC-2500-1A · Analog watch**

This is an unofficial, rewritten operation manual for the G-SHOCK 2500 Series analog watch, based on Casio's *Operation Guide, Module No. 5757* (published July 2026). It covers what the four buttons do, how the watch's modes and displays behave, and how to carry out each procedure. The same material is presented on the [live interactive site](https://nullhack.github.io/gshock-2500-proposal/).

- Official guide: <https://support.casio.com/global/en/wat/manual/5757_en/>
- Official PDF: <https://www.casio.com/content/dam/casio/global/support/manuals/watches/pdf/57/5757/qw5757_EN.pdf>
- G-SHOCK is a trademark of Casio Computer Co., Ltd. This manual is not affiliated with or endorsed by Casio.
- **Unofficial proposal:** an exploratory concept (a seven-mode multi-purpose seconds hand) is kept separate from this official-behaviour manual in the formal engineering document [FORMAL_PROPOSAL.md](FORMAL_PROPOSAL.md) and the **Proposal** tab of the [live interactive site](https://nullhack.github.io/gshock-2500-proposal/). Nothing from that proposal is part of Module 5757.

> Throughout this manual: **tap** means press and release; **hold** means keep the button pressed for the stated time. In the interactive version, a ring around the button key fills while you hold.

---

## 1. Overview

The watch is a two-hand analog watch with two running modes and several button-operated functions:

| Mode / state | What it does |
| --- | --- |
| **Timekeeping Mode** | Normal timekeeping. Hour and minute hands, small-seconds subdial at 9 o'clock, three-row window at 3 o'clock showing the date. |
| **Stopwatch Mode** | Measures elapsed time up to 30 minutes in 1-second units. Seconds appear on the small-seconds subdial; elapsed minutes appear in the 3 o'clock window. |
| **Time setting** | Entered from Timekeeping by holding A for 2 seconds. Sets hour/minute, year, month and day. |
| **Alignment** | Entered from Timekeeping by holding A for 5 seconds. Corrects the second hand, hour/minute hands and day indicator. |
| **Second-hand sleep** | A battery-saving state inside Timekeeping Mode. Holding D for 3 seconds parks the small-seconds hand at 30. |
| **LED light** | Illuminates the dial for about 1.5 seconds with afterglow. |
| **Hand shift** | In Stopwatch Mode, moves the hour and minute hands aside for an unobstructed view of the display. |

### Display and hands

- **Hour hand** — short main hand.
- **Minute hand** — long main hand; advances in 20-second steps during normal timekeeping.
- **Small-seconds hand** — subdial at 9 o'clock. Shows seconds in Timekeeping and Stopwatch; shows AM/PM while setting the time; is the first alignment target.
- **Window at 3 o'clock (day indicator)** — normally shows the date with the next date above and the previous date below. It also displays `ST`, stopwatch minutes, calendar fields being set, and `HS` during alignment.

### Buttons

```
        A  (top left)        B  (top right)


        C  (bottom left)     D  (bottom right)
```

| Button | Main roles |
| --- | --- |
| **A** | Hold 2 s: open time setting. Hold 5 s: open alignment. In setting/alignment: save and exit. In Stopwatch: reset once stopped. |
| **B** | LED light (Timekeeping/Stopwatch). In setting/alignment: adjust back; hold to scroll. With C in Stopwatch: hand shift. |
| **C** | Cycle Timekeeping ↔ Stopwatch. Hold 1 s from any mode: return to Timekeeping (resets the stopwatch if running or paused). In setting/alignment: next field/target; hold 1 s cancels. |
| **D** | Stopwatch start / stop / resume. In Timekeeping: hold 3 s toggles second-hand sleep. In setting/alignment: adjust forward; hold to scroll. |

---

## 2. Button matrix

| Mode / screen | A | B | C | D |
| --- | --- | --- | --- | --- |
| **Timekeeping** | Hold 2 s: time setting. Hold 5 s: alignment. | Tap: LED light (≈1.5 s). | Tap: enter Stopwatch. Hold 1 s: stay in Timekeeping. | Hold 3 s: second-hand sleep on/off. |
| **Stopwatch** | Tap: reset to zero (after stopping). | Tap: LED light. **Hold B + press C:** shift hands. | Tap: exit when idle. Hold 1 s: exit and reset. | Tap: start / stop / resume. |
| **Setting** (from Timekeeping: hold A 2 s) | Tap: save and exit. | Tap: adjust back. Hold: scroll fast. | Tap: next field. Hold 1 s: cancel without saving. | Tap: adjust forward. Hold: scroll fast. |
| **Alignment** (from Timekeeping: hold A 5 s) | Tap: save and exit. | Tap: adjust back. Hold: scroll fast. | Tap: next target. Hold 1 s: cancel without saving. | Tap: adjust forward. Hold: scroll fast. |

**Direction note:** the official guide says to use B and D to adjust values but does not state which direction each button moves. This manual uses **D = forward, B = back**, matching D as the stopwatch's advance button.

---

## 3. Timekeeping Mode

Timekeeping Mode is the normal operating mode.

- The main hands show the current hour and minute.
- The small-seconds hand ticks once per second.
- The window at 3 o'clock shows the date: **next date above, current date in the centre, previous date below**.
- The minute hand moves in **20-second steps** during normal timekeeping.

### 3.1 Entering and leaving modes

1. From Timekeeping, **tap C** to enter Stopwatch Mode. The window briefly displays `ST` before returning to the date.
2. From an idle Stopwatch, **tap C** to return to Timekeeping.
3. From any mode, **hold C for at least 1 second** to return to Timekeeping. If a stopwatch measurement was running or paused, that hold also resets it to zero.

### 3.2 LED light

- In Timekeeping or Stopwatch, **tap B** to illuminate the dial for about 1.5 seconds; the light fades with afterglow.
- Illumination is disabled while the hands are moving at high speed.
- Inside setting or alignment screens, B adjusts values instead of turning on the light. See Section 7.

### 3.3 Second-hand sleep (battery save)

- In Timekeeping, **hold D for 3 seconds** to park the small-seconds hand at 30.
- **Hold D for 3 seconds again** to cancel; the hand resumes from the current second.
- The hour and minute hands and the date continue normally while the second hand sleeps.
- Casio rates battery life at approximately **5 years** with sleep enabled and **2 years** with it disabled (new battery, one 1.5-second illumination per day).
- This function is switched only from Timekeeping Mode. See Section 6.

---

## 4. Stopwatch Mode

The stopwatch measures elapsed time up to **30 minutes** in **1-second** increments. There is one measuring function: elapsed time.

### 4.1 Display

- **Seconds:** small-seconds subdial at 9 o'clock.
- **Minutes:** window at 3 o'clock. When the stopwatch is idle, the window briefly shows `ST`, then returns to the date; once timing starts, the window shows elapsed minutes (0, 1, 2, … 30).
- The hour and minute hands continue normal timekeeping and may cover the display; use hand shift (Section 8) to move them aside.

### 4.2 Measuring elapsed time

1. From Timekeeping, **tap C** to enter Stopwatch Mode.
2. **Tap D** to start. (Timing can be started even while `ST` is still displayed in the window.)
3. **Tap D** to stop.
4. **Tap D** to resume from the stored reading. Repeat start/stop as needed.
5. After stopping, **tap A** to reset the reading to zero.

Notes:

- Holding **C for at least 1 second** while timing is in progress or paused returns to Timekeeping and resets the stopwatch to zero.
- Pressing **C** while the stopwatch is idle (not started) returns to Timekeeping; pressing C while it is running or paused does not exit — use the 1-second hold.
- Pressing **A** while the stopwatch is running does not reset it; stop first.
- The measurement range is 30 minutes. In the interactive prototype, the stopwatch halts at 30:00 and must be reset with A.

---

## 5. Setting the time and date

The setting screen runs in a fixed order from Timekeeping Mode:

**hour & minute → year tens → year ones → month → day**

### 5.1 Procedure

1. Enter **Timekeeping Mode**.
2. **Hold A for at least 2 seconds** to open the setting screen. The small-seconds hand indicates AM or PM, and the hour and minute can now be adjusted.
3. **Use B and D to set the hour and minute.**
   - D advances one minute; B moves back one minute.
   - Holding B or D scrolls at high speed.
   - **Small-seconds hand at 0 s (12 o'clock) = AM.**
   - **Small-seconds hand at 30 s (6 o'clock) = PM.**
4. **Press C** to move to the year tens digit.
5. **Use B and D to set the year tens digit**, then press C.
6. **Use B and D to set the year ones digit**, then press C.
7. **Use B and D to set the month**, then press C.
8. **Use B and D to set the day.**
9. **On a time signal, press A.** The seconds reset to zero, the hands start running, and the window returns to the saved date.

### 5.2 How values behave

- **Years:** 2000–2099. The tens and ones digits are set separately (for 2026: tens = 2, ones = 6).
- **Months:** 1–12.
- **Days:** wrap within valid dates for the selected month and year. If changing the year or month makes the current day invalid (for example 31 February), the day is reduced to the last valid date.
- **Leap years** are handled automatically for 2000–2099.
- **Window reading:** top = next value, centre = current value, bottom = previous value.
- **Cancelling:** holding **C for 1 second** leaves the setting screen without saving. Tapping A before the day step ends the setting screen early; the default sequence should be followed to set every field.
- **Automatic exit (real watch):** the setting operation closes by itself after about two or three minutes without a button press.

---

## 6. Second-hand sleep (battery save)

Second-hand sleep is a **power-saving state within Timekeeping Mode**. It is not a separate mode.

### 6.1 Switching it on and off

1. Make sure the watch is in **Timekeeping Mode**.
2. **Hold D for 3 seconds.** The small-seconds hand moves to **30** and stops there.
3. **Hold D for 3 seconds again** to cancel. The hand moves to the current second and resumes normal ticking.

The state label `Second-hand sleep` is shown in the interactive stage's readout when active.

### 6.2 What it does and does not do

- It fixes the small-seconds hand at the 30-second position to reduce battery consumption.
- The hour hand, minute hand and date continue normally.
- It is switched only from Timekeeping Mode. In Stopwatch Mode, D controls the stopwatch instead.
- Stopwatch, setting and alignment use the second hand for their own purposes while active. Once Timekeeping resumes, the hand returns to the parked 30-second position until sleep is cancelled with D.
- Battery life (new battery): approximately **5 years** with second-hand sleep enabled; approximately **2 years** disabled. Casio's test condition is one illumination of 1.5 seconds per day.

---

## 7. Illumination (LED light)

The LED illuminates the dial for reading in the dark.

1. In **Timekeeping Mode** or **Stopwatch Mode**, **tap B**.
2. The LED lights the dial for about **1.5 seconds** and fades with afterglow. Tapping B again while lit restarts the illumination.

Limitations:

- Illumination is **disabled while the hands are moving at high speed**. Buttons other than C are briefly ignored during high-speed hand movement; C remains available for mode navigation.
- While a **setting or alignment** screen is displayed, **B adjusts the setting** rather than turning on the light.
- The light may flicker when turning on or off.

---

## 8. Shifting the hands (hand shift)

Hand shift moves the hour and minute hands temporarily aside so the small-seconds dial and the 3 o'clock window are easier to read. It works in **Stopwatch Mode**.

### 8.1 Procedure

1. Enter **Stopwatch Mode** with C.
2. **While holding B, press C.** The hour and minute hands swing up and left, clearing the display. Timing continues unchanged; the small-seconds hand and window keep showing elapsed seconds and minutes.
3. To restore the hands, **hold B and press C again**.
4. Pressing **C** to change the mode also restores the hands to their normal positions.
5. On the watch, if the hands are left shifted and no operation is performed for about **1 hour**, they return automatically.

The shifted state is shown on the interactive stage by the hour and minute hands moving clear of the window and the readout note `Hands shifted`.

---

## 9. Hand and day indicator alignment

Strong magnetism or impact can cause the hands or the day indicator to go out of alignment. Alignment corrects them in three stages: second hand, hour and minute hands, day indicator.

### 9.1 Procedure

1. Enter **Timekeeping Mode**.
2. **Hold A for at least 5 seconds.** At 2 seconds the time-setting screen appears; keep A held. After 5 seconds the small-seconds hand completes one full rotation — release A after that rotation and the alignment adjustments become available.
3. **Align the second hand:** use B and D until the small-seconds hand points straight up at **60** (the 0-second position). Press **C**.
4. **Align the hour and minute hands:** use B and D until both hands point straight up at **12 o'clock**. Press **C**.
5. **Align the day indicator:** use B and D to roll the window until **HS is centred** — a dot above and `G` below. Press **A** to save and return to Timekeeping.
6. While alignment is being configured, the watch exits the operation automatically after about **two or three minutes** without a button press.

### 9.2 Notes on the interactive demonstration

- The demonstration watch begins with offsets of **+4 seconds**, **+3 minutes** and **+2 clicks**.
- Counts wrap as they do on a wheel or dial:
  - Second hand: moving D 56 times from +4 returns it to 0, just as moving B 4 times does.
  - Hour/minute hands: they align at 12 whenever the offset is a multiple of 12 hours (720 minutes).
  - Day wheel: it has three stations; from +2, pressing D once also brings `HS` to the centre (offset 3 = a full turn of the three-station wheel).
- Pressing **A** or holding **C for 1 second** before the final step closes alignment early. In the interactive version this rewinds the section to step 1; on exiting, the prototype restores the simulated hands to normal.
- If you save at the final step while any target is not aligned, the completion card lists the remaining offsets.

---

## 10. Troubleshooting

| Symptom | Cause / action |
| --- | --- |
| Not sure which mode the watch is in. | Hold **C for 1 second** to return to Timekeeping. The hour and minute hands may shift slightly as Timekeeping returns. Stopwatch briefly shows `ST` on entry. |
| Buttons do not respond. | The hands are moving at high speed after a change. Only **C** responds until they stop. Wait for the hands to settle. |
| The second hand is stopped at 30. | Second-hand sleep is on. Hold **D for 3 seconds** in Timekeeping Mode to cancel it. |
| Time is correct, but hands or date look wrong. | Strong magnetism or impact can affect alignment. Run the 5-second **A** alignment procedure. |
| The day indicator sits between days. | The day indicator is out of alignment. Centre **HS** in the window during the last alignment step. |
| LED light does not turn on. | The hands may be moving at high speed, or the watch may be in a setting/alignment screen where **B** adjusts values. |

For issues not covered by button operations (water resistance, battery replacement, care), see the official guide linked at the top of this file.

---

## 11. Specifications

| Item | Value |
| --- | --- |
| **Accuracy at normal temperature** | ±15 seconds per month |
| **Timekeeping** | Hour, minute (20-second hand movement), second, date (full auto-calendar from 2000 to 2099) |
| **Stopwatch** | Measuring unit: 1 second · Measuring range: 30 minutes · Measuring functions: elapsed time |
| **Other functions** | LED light (afterglow) · Second-hand sleep (fixes the second hand at the 30-second position) · Hand shift |
| **Power supply** | CR1025 × 1 · nominal voltage 3 V |
| **Battery life** | Approximately 2 years with second-hand sleep disabled; approximately 5 years with second-hand sleep enabled. Condition: illumination once (1.5 seconds) per day. |

Specifications are subject to change by Casio.

---

## 12. Interactive manual — sections and emulation notes

The accompanying [live interactive site](https://nullhack.github.io/gshock-2500-proposal/) is organised into eight official manual sections, plus a separate unofficial Proposal tab:

1. **Timekeeping** — Timekeeping Mode and C mode navigation.
2. **Stopwatch** — Stopwatch Mode, start/stop/resume/reset/exit.
3. **Set time & date** — the full setting sequence, with a fixed 11:58 AM start so the demo can cross noon.
4. **Alignment** — the 5-second hold and the three alignment targets.
5. **Battery save** — second-hand sleep, switched on and off.
6. **LED light** — illumination in Timekeeping and Stopwatch.
7. **Hand shift** — B + C in Stopwatch Mode.
8. **Reference** — button matrix, specifications and troubleshooting.

### 12.1 Emulated from Module 5757

- C cycles Timekeeping ↔ Stopwatch; holding C for 1 second returns to Timekeeping, and resets an active or paused stopwatch.
- A 2-second hold opens time setting; A 5-second hold opens alignment; during the alignment spin, buttons other than C are locked.
- AM/PM indication at 0 s / 30 s while setting hour and minute; the hour hand sweeps a full 24 hours.
- Rolling year/month/day fields, 2000–2099 auto-calendar and date clamping.
- Second-hand sleep via D 3-second hold in Timekeeping only.
- Stopwatch seconds on the small-seconds dial, minutes in the window, 1-second increments and 30-minute range.
- B + C hand shift in Stopwatch Mode, including its effect while the stopwatch is running.
- LED light for approximately 1.5 seconds with afterglow, disabled while buttons are locked during high-speed hand movement.
- Hand alignment wrap-around: targets are considered aligned when they land on their marks, not only at one numeric value.

### 12.2 Deliberate prototype conventions

- **B and D direction:** D = forward, B = back (not specified by Casio).
- **Stopwatch reset:** A resets only after the stopwatch is stopped; pressing A while running does nothing.
- **Leaving Stopwatch:** tapping C exits only when the stopwatch is idle; holding C for 1 second exits and resets from any stopwatch state.
- **Stopwatch limit:** the prototype halts at 30:00 and requires A to reset. The official guide gives the 30-minute range without describing the display behavior at the limit.
- **Idle timeouts:** the real watch exits setting/alignment after 2–3 idle minutes and restores shifted hands after about 1 hour. The prototype does not run these timers; it waits for the visitor.
- **Second-hand sleep persistence:** the prototype keeps sleep set across Stopwatch, setting and alignment until it is cancelled with D 3 seconds in Timekeeping.
- **Alignment exit:** saving or cancelling resets the simulated hands to normal Timekeeping; remaining offsets are reported on the completion card.
- **Time setting early exit:** holding C for 1 second cancels without saving; pressing A early closes the setting screen (the section rewinds to step 1 in the interactive flow).

### 12.3 Source and assets

- Written from Casio's official Module 5757 Operation Guide (published July 2026).
- Watch illustration is original SVG artwork drawn for this project after consulting official product photographs of the GMC-2500-1A. No Casio artwork or photography is bundled.
- Typefaces: Anton, Barlow and IBM Plex Mono, self-hosted under the SIL Open Font License.
- Prototype, 2026. Unofficial; not affiliated with or endorsed by Casio.
