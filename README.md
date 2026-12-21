# G-SHOCK 2500 — Interactive Manual & Multi-Purpose Seconds-Hand Proposal

A local, zero-build visual manual for the **G-SHOCK 2500 Series** analog watch (**GMC-2500-1A**, **Module 5757**) — together with an **unofficial engineering concept** for a seven-mode multi-purpose seconds hand.

> **Unofficial fan project.** This repository is not affiliated with, sponsored by, or endorsed by Casio Computer Co., Ltd. It is not Casio documentation. G-SHOCK is a trademark of Casio Computer Co., Ltd. The official watch behaviour is documented separately from the speculative proposal.

## Start here

| If you want to… | Read or open |
| --- | --- |
| Review the proposal as a formal engineering document | [FORMAL_PROPOSAL.md](FORMAL_PROPOSAL.md) |
| Explore the concept in the interactive simulator | Open `index.html` → **Proposal · Multi-purpose seconds hand** tab |
| Read the design brief behind the proposal tab | [PROPOSAL.md](PROPOSAL.md) |
| Learn to operate the real Module 5757 watch | [MANUAL.md](MANUAL.md) or the eight official tabs in `index.html` |
| Run or inspect the logic | `watch-engine.js` and `tests/` |

## What this project contains

### 1. Official-behaviour visual manual

Eight guided sections matching Module 5757's actual functions and controls:

1. **Timekeeping** — layout, mode navigation, hold C for 1 second.
2. **Stopwatch** — start, stop, resume, reset, 30-minute range, exit and reset.
3. **Set time & date** — A hold 2 seconds, hour/minute, year/month/day, cancel.
4. **Alignment** — A hold 5 seconds, second hand → main hands → day indicator.
5. **Battery save** — second-hand sleep via D hold 3 seconds in Timekeeping.
6. **LED light** — B in Timekeeping and Stopwatch, fast-hand lockout.
7. **Hand shift** — B + C in Stopwatch Mode.
8. **Reference** — button matrix, operations by function, specifications, troubleshooting.

The manual includes an original SVG illustration of the GMC-2500-1A, four working side buttons, pointer and keyboard input, hold-progress rings, action chips, and a **Show me** playback for each section.

### 2. Unofficial Proposal Mode

The **Proposal · Multi-purpose seconds hand** tab sits outside the eight official sections and is clearly labelled **Unofficial**. It has its own red visual identity, masthead, simulator engine, and the seven-mode seconds-hand cycle:

**Seconds → AM / PM → Weekday → Moon phase → Battery → GMT → Alarm → Seconds**

- Hold **D for 3 seconds** in Timekeeping to advance the seconds-hand mode.
- Each transition makes a full clockwise turn, pauses briefly on the mode number position (1 o'clock = Mode 1 … 7 o'clock = Mode 7), then shows the live reading.
- **Modes 2–4 (AM / PM, Weekday, Moon phase)** are grouped as **battery-saving** modes: the hand is parked between rare updates instead of ticking every second.
- Each mode has its own guided page with a seeded state, steps, live callout, **Show me** playback, and clearly marked simulation-only helper chips.
- **GMT** setup uses the existing button grammar: tap A to open/save, B/D to adjust, C next, hold C cancel.
- **Alarm** is an **audible** alarm in the concept. It requires a new hardware revision adding a piezo buzzer and driver to Module 5757; the simulator represents it with browser Web Audio beeps.

### What actually changes

| Tier | Features | Requirement |
| --- | --- | --- |
| **Firmware only** | Seconds, AM/PM, Weekday, Moon phase, D-hold cycling, removal of sleep | Same movement class, dial, hands, buttons and window mechanism; new production firmware required, not a field update |
| **Extended / new module firmware** | GMT offset storage and setup; alarm setup logic | New module program with non-volatile settings; reuse of the same exterior hardware may be possible |
| **Hardware revision** | Audible alarm, true battery gauge, possibly new window glyphs | Piezo buzzer + driver, battery voltage sensing, and/or wheel printing/tooling changes |

See [FORMAL_PROPOSAL.md](FORMAL_PROPOSAL.md) for the full technical proposal and open questions for Casio engineering.

## Quick start

No build step, no framework, and no runtime network requests. Fonts are self-hosted.

- **Open `index.html` directly** in a modern browser, or
- Serve the folder locally:

  ```bash
  python3 -m http.server 8765
  # http://127.0.0.1:8765/
  ```

## Using the interactive manual

- **Tap** a watch button, or its letter badge, to press once.
- **Press and hold** a button for timed holds. The progress ring fills around the key; the A ring has a notch at 2 seconds and completes at 5 seconds.
- **B + C chord:** hold B and press C while B is still held (pointer/touch), or use the “Hold B, press C” action chip for a clean chord.
- **Action chips** run the same gesture as a step, including real-time holds. Repeat chips step once on click and repeat while held.
- **Show me** restarts and plays the current section automatically; any control input cancels the demo.
- **Reset** or **Restart section** returns to the section's seeded state.
- **Keyboard:** Tab moves through tabs, step actions and watch keys; Enter activates watch keys (tap only); Left/Right arrows move between section tabs.

## Repository layout

| File | Purpose |
| --- | --- |
| `index.html` | Page shell, inline SVG watch artwork and overlays, tabs, stage, Reference and proposal brief templates. |
| `styles.css` | Layout, typography, responsive sticky stage, official orange theme and scoped red Proposal Mode theme. |
| `app.js` | SVG animation, pointer/keyboard handling, guided sections, Show me demos, audio, proposal UI and helpers. |
| `watch-engine.js` | Pure DOM-free state machine for official Module 5757 behaviour plus opt-in `firmware: 'proposal'` logic. |
| `MANUAL.md` | Complete operation manual in Markdown for official Module 5757 behaviour. |
| `PROPOSAL.md` | Informal design brief and simulator companion for the proposal tab. |
| `FORMAL_PROPOSAL.md` | Formal engineering proposal addressed to Casio's watch engineering team. |
| `tests/engine.test.js` | 11 Node tests for official Module 5757 behaviour. |
| `tests/proposal.test.js` | 13 Node tests for the opt-in proposal firmware. |
| `assets/fonts/` | Anton, Barlow and IBM Plex Mono (WOFF2) with their SIL OFL licence files. |

## How the emulation works

`watch-engine.js` is a deterministic state machine; `app.js` renders its display into the SVG stage and drives the lesson coach.

Official behaviour emulated from the public Module 5757 guide includes:

- **Timekeeping:** hour/minute, small-seconds hand ticking each second, 20-second minute-hand jumps, 3-row date wheel.
- **Stopwatch:** D start/stop/resume, A reset only while stopped, 30-minute range, seconds on the subdial and minutes in the window, hold C 1 second to exit and reset.
- **Time/date setting:** A hold 2 seconds; seconds hand at 0 s (AM) or 30 s (PM); hour/minute, year tens/ones, month and day fields; B/D adjust and repeat; A saves; hold C cancels; 2000–2099 auto-calendar.
- **Alignment:** A hold 5 seconds; second hand, main hands and day indicator (`HS`) adjusted in turn; C advances, A saves.
- **Second-hand sleep:** D hold 3 seconds in Timekeeping parks the subdial at 30 while the clock keeps running.
- **LED and hand shift:** B lights the dial for about 1.5 seconds; B + C in Stopwatch toggles hand shift; fast-hand lockouts prevent conflicting actions.
- **Step-aware coach:** leaving the required mode or making an early exit rewinds the section with an explanatory hint.

For the full official operation reference, see [MANUAL.md](MANUAL.md). For the proposal specification and implementation notes, see [PROPOSAL.md](PROPOSAL.md) and [FORMAL_PROPOSAL.md](FORMAL_PROPOSAL.md).

## Tests

```bash
node --test tests/engine.test.js tests/proposal.test.js
```

**24 tests** cover:

- Official Module 5757 behaviour (11 tests): mode cycling and stopwatch flash, stopwatch start/stop/resume/reset/limit/exit, time setting, AM/PM flip, calendar wrapping/clamping, cancel, alignment wrap and early-save reporting, sleep persistence, LED lockouts, hand shift and fast-hand lock.
- Proposal behaviour (13 tests): seven-mode cycle order/wrap, mode-index reveal pause and input lock, battery-saving metadata, AM/PM and weekday positions, lunar-phase accuracy against known new/full/quarter dates using periodic longitude corrections, battery gauge mapping (12 = full, 6 = empty), read-only A-tap rejection vs GMT/Alarm setup, GMT offset setting and cancellation, audible alarm state and A-stop priority, B/C/D blocking while sounding, 20-second auto-stop, alarm during setup, state persistence, and simulation helpers.

The browser UI has also been checked in headless Chromium for official sections, proposal guided flows and auto-demos, keyboard/pointer interaction, responsive layouts, audio simulation and console errors.

## Prototype assumptions and limitations

- **Simulator, not hardware validation.** The engine verifies behavioural logic only. It does not validate electrical design, firmware memory, power consumption, acoustic performance, water/shock resistance or manufacturing.
- **B/D direction:** the public guide does not state which of B or D moves forward; this prototype uses **D = forward, B = back**.
- **No idle auto-exit:** real setting/alignment screens time out after roughly 2–3 idle minutes and shifted hands restore after about 1 hour; the prototype omits those timers.
- **Demonstration timing:** mode transition delays (~0.9 s spin, ~1.3 s index pause, ~0.35 s settle) and helper animations are illustrative UI timings.
- **Documentation-only overlays:** the seven-position mode index and the 24-hour guide ring are simulator aids; they are not printed on the watch.
- **Alarm audio:** Web Audio beeps represent a hypothetical piezo buzzer; stock Module 5757 has no software-only way to produce sound.
- **Moon phase:** computed in firmware-style math with periodic astronomical corrections; the simulator evaluates it from the simulated clock. Casio engineering would need to assess numerical accuracy and storage constraints for a real module.
- **Battery gauge:** thresholds Full / Good / Low / Needs replacement are illustrative UI labels; the proposal does not define voltage thresholds or sensing hardware.
- **Alarm, battery sensor and window glyphs:** these are explicitly hardware or tooling questions, not assumed to be firmware-only changes.

## Sources and attribution

- [Casio Operation Guide, Module 5757](https://support.casio.com/global/en/wat/manual/5757_en/) (published July 2026) — official behaviour source.
- [Module 5757 PDF manual](https://www.casio.com/content/dam/casio/global/support/manuals/watches/pdf/57/5757/qw5757_EN.pdf).
- [G-SHOCK 2500 Series product information](https://gshock.casio.com/us/products/analog/2500/).
- GMC-2500-1A product photography was studied as a design reference for the original SVG illustration; no Casio imagery is bundled.

Fonts are licensed under the SIL Open Font License — see `assets/fonts/OFL-*.txt` and `assets/fonts/LICENSES.md`.

**Trademark and affiliation notice:** G-SHOCK is a trademark of Casio Computer Co., Ltd. This is an unofficial, fan-made prototype and engineering concept. It is not affiliated with, endorsed by, or produced by Casio. All product names and trademarks belong to their respective owners.
