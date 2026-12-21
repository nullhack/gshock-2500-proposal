# G-SHOCK 2500 — Interactive Operation Manual

A local, zero-build visual manual for the **G-SHOCK 2500 Series** analog watch (**GMC-2500-1A**, Module 5757). It combines a button-by-button operation manual with an interactive SVG watch that responds to the four real buttons.

- **Open `index.html`** directly in a modern browser, or serve the folder:
  ```bash
  python3 -m http.server 8765
  # http://127.0.0.1:8765/
  ```
- No frameworks, no build step, no runtime network requests. Fonts are self-hosted.

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Page shell, inline SVG watch (original artwork), SVG controls, Reference section template. |
| `styles.css` | Layout, manual typography, responsive/sticky stage, SVG states and motion. |
| `app.js` | SVG animation, button/pointer/chord handling, guided sections, auto-demo, Reference rendering. |
| `watch-engine.js` | Pure state engine (no DOM) for Module 5757 button behavior and display states, plus an opt-in `firmware: 'proposal'` branch for the unofficial concept. |
| `MANUAL.md` | Complete rewritten operation manual in Markdown — content source of truth for official Module 5757 behaviour. |
| `PROPOSAL.md` | Written brief for the unofficial multi-purpose seconds-hand proposal (not Casio documentation). |
| `tests/engine.test.js` | 11 Node tests for official Module 5757 behaviour (`node --test tests/engine.test.js`). |
| `tests/proposal.test.js` | 8 Node tests for the opt-in proposal firmware (`node --test tests/proposal.test.js`). |
| `assets/fonts/` | Anton, Barlow, IBM Plex Mono (WOFF2) with their SIL OFL licence texts. |

## Sections

The manual is organised by the watch's actual modes and functions rather than a general "basics" chapter:

1. **Timekeeping** — Mode 1: display layout, C mode navigation, hold C for 1 second.
2. **Stopwatch** — Mode 2: start, stop, resume, stop, reset, exit.
3. **Set time & date** — A 2-second hold, hour/minute with AM/PM flag, year/month/day wheels.
4. **Alignment** — A 5-second hold, second hand → main hands → day indicator (`HS`).
5. **Battery save** — second-hand sleep: D 3-second hold on/off in Timekeeping.
6. **LED light** — B in Timekeeping and Stopwatch; limitations.
7. **Hand shift** — B + C in Stopwatch Mode.
8. **Reference** — button matrix, operations by function, specifications, troubleshooting, prototype notes.

### Unofficial proposal tab

The **Proposal · Multi-purpose seconds hand** tab is deliberately outside the eight official sections. It switches the page into a red **Proposal Mode** with its own masthead (“Multi-purpose seconds hand”, “Unofficial firmware proposal · not a Casio feature”), a persistent proposal badge on the stage, and a separate simulator engine. Switching back to any official tab restores the normal orange manual identity.

The concept replaces second-hand sleep (D hold 3 s) with a seven-mode seconds-hand cycle: Seconds → AM / PM → Weekday → Moon phase → Battery → GMT → Alarm. Each D-hold transition makes a full clockwise turn, pauses at the mode-number position (Mode 1 at 1 o’clock … Mode 7 at 7 o’clock) with a UI mode-index overlay and readout label, then moves to that mode’s live reading. Modes **2–4 (AM/PM, Weekday, Moon phase)** are grouped and badged as **battery-saving** modes because the hand is parked between rare updates.

After opening the tab, a **proposal mode grid** presents all seven modes as separate cards; each card opens its own guided page with seeded simulator state, steps, Show me playback and clearly marked simulation-only helpers. A proposal brief below the page separates firmware-only ideas from extended-firmware and hardware-dependent ones. Alarm is an **audible** alarm: it requires a new hardware revision adding a piezo buzzer and driver to Module 5757. In the simulator the buzzer is represented by a Web Audio beep pattern; the dial keeps showing normal watch information while it sounds. See [PROPOSAL.md](PROPOSAL.md) for the full written brief.

Configuration is integrated with the official button grammar: read-only Modes 1–5 ignore A-tap; GMT (Mode 6) and Alarm (Mode 7) open setup with A-tap using ID-based mode checks. A holds (2 s time setting, 5 s alignment), C Stopwatch, B light and hold-C cancel remain official. Non-C buttons are locked during the mode-index pause. The alarm can sound in any mode/screen, including setup; while sounding, only A is accepted and it stops the buzzer first (a second A saves setup).

## Using the interactive watch

- **Tap** a watch button (or its letter badge) to press it once.
- **Press and hold** a button to hold it. A progress ring fills around the key. The A ring reaches 100% at 5 seconds and has a notch at 2 seconds; release between 2 and 5 seconds for time setting, or after 5 seconds for alignment.
- **B + C chord:** hold B on the watch and press C while B is still held (mouse, touch or multi-pointer), or use the "Hold B, press C" action chip. The chip performs the chord cleanly without flashing the LED.
- **Action chips** below each step run the same gesture (including real-time holds) for keyboard, touch or convenience. Repeat chips (`+1`, `−1`) step once on click and repeat when held.
- **Show me** restarts the current section and plays it automatically. Touching any control cancels the demo and hands control back to you.
- **Reset** (stage header) or **Restart section** returns the section to its seeded state.
- Keyboard: Tab moves through tabs, step actions and watch keys; Enter activates watch keys (tap only — holds use action chips). Left/Right arrows move between section tabs.

## How the emulation works

`watch-engine.js` is a deterministic state machine. `app.js` renders it into the SVG and runs the lesson coach.

Emulated from the official Module 5757 guide:

- **Timekeeping Mode:** hour/minute from the simulated clock; small-seconds hand ticks each second; minute hand advances in 20-second jumps; date wheel shows next/current/previous day; window briefly shows `ST` after entering Stopwatch and then returns to the date.
- **Stopwatch Mode:** D start/stop/resume, A reset only while stopped, 30-minute range with a halt at the limit; seconds on the subdial, minutes in the window; active timing cannot be exited with a C tap (hold C 1 second exits and resets).
- **Time setting:** hold A 2 seconds; second hand points at 0 s (AM) or 30 s (PM); hour/minute adjustment sweeps 24 hours; C advances through year tens, year ones, month, day; B/D step or repeat-scroll; A saves and starts from zero seconds; hold C 1 second cancels without saving; 2000–2099 auto-calendar with day clamping and field wrapping.
- **Alignment:** hold A 5 seconds; second hand spins one turn; buttons other than C are locked during the spin; adjust second hand to 0, hour/minute to 12, day wheel to centred `HS`; C advances, A saves; alignment wraps (e.g. 4 + 56 seconds returns to 0; day +2 then D once lands on `HS`).
- **Second-hand sleep:** D 3 seconds toggles only in Timekeeping; the subdial parks at 30 while clock time keeps running; the sleep state persists across mode changes in this simulation until cancelled with D in Timekeeping.
- **LED light:** B in Timekeeping/Stopwatch lights the dial for about 1.5 seconds; disabled during the fast-hand lockout and replaced by value adjustment inside setting/alignment screens.
- **Hand shift:** B + C in Stopwatch toggles the hour/minute hands clear of the display; pressing C to leave idle Stopwatch restores them.
- **Step-aware coach:** documented early exits and regressions rewind the section with an explanatory hint (for example leaving Stopwatch during a Stopwatch step, or pressing A before the day step in setting). Hand-shift can complete its last two steps at once when C restores the hands and leaves Stopwatch.

## Deliberate prototype conventions

- **B/D direction:** the official guide says to use B and D to adjust but does not state which direction. This prototype uses **D = forward, B = back**.
- **A reset only after stopping:** the documented sequence stops with D before resetting with A; pressing A while the prototype stopwatch is running does nothing.
- **C exit only when idle:** the prototype does not let a short C tap exit a started stopwatch; hold C for 1 second exits/resets. The 30-minute limit also halts and requires A to reset (Casio specifies the range but not the limit behavior).
- **Idle auto-exits:** the real watch leaves setting/alignment after about 2–3 idle minutes and restores shifted hands after about 1 hour. The prototype does not run those timers.
- **Alignment exit:** saving/cancelling resets simulated hands to normal Timekeeping; the completion card reports offsets that were still active at save time.
- **Fixed demo start for setting:** the Set time & date section starts at 11:58 AM on 21 Dec 2026 so the automatic demo can cross noon and visibly flip the AM/PM hand from 0 s to 30 s. Other sections use the live local time.
- **Watch illustration:** original SVG built for this project after studying official product images of the **GMC-2500-1A** (brushed steel octagonal bezel that is wider than it is tall, matching cushion-shaped aperture with flat top/bottom and rounded sides, elliptical marker ring, small-seconds subdial at 9, 3-row window at 3, resin strap that flares into steel lug housings, four side buttons). It is an illustration, not a pixel replica or a Casio asset. The SVG carries no A/B/C/D labels; those are accessible HTML overlays. The page uses a plain white background so the illustration and manual content carry the hierarchy.

## Tests and verification

```bash
node --test tests/engine.test.js tests/proposal.test.js
```

Official tests cover C mode cycling and ST flash, stopwatch start/stop/resume/reset/limit/exit, time-setting sequence, AM/PM flip, calendar wrapping and clamping, cancel, alignment wrap and early-save reporting, second-hand sleep persistence, LED lockouts, hand shift, and fast-hand lock. Proposal tests cover the D-hold cycle order and wrap (Seconds → AM/PM → Weekday → Moon → Battery → GMT → Alarm), mode-index reveal pause and lock, battery-saving metadata for Modes 2–4, AM/PM and weekday positions, lunar-phase accuracy against known new/full/quarter dates via the periodic longitude calculation, battery gauge mapping (12 = full, 6 = empty / replacement), read-only A-tap rejection vs ID-based GMT/Alarm setup, GMT display and offset setting with wrap/cancel, alarm setup and audible `alarmSounding` state (normal dial kept intact), A-to-stop priority, B/C/D blocking while sounding, 20-second auto-stop, automatic trigger during setup, mode persistence through Stopwatch and official setting, and simulation time helpers.

Browser verification was done with headless Chromium: all seven official guided sections' auto-demos reach completion, manual flows, hold progress rings, raw pointer B+C chord, chip repeat-on-hold, keyboard tab arrows and watch-key Enter, sticky stage layout at 1440×920 and 390×844, Reference rendering; plus the Proposal tab's red theme/masthead swap, seven-card mode grid, battery-saving badges, mode-index reveal pause before live readings, each mode's guided page and auto-demo, reordered Battery → GMT → Alarm flow, GMT setup, alarm setup, audible alarm state with browser beep and A-to-stop, battery drain helpers, proposal brief layout and restoration of official chrome, at desktop and mobile widths.

## Sources

- Casio Operation Guide, Module 5757 (published July 2026): <https://support.casio.com/global/en/wat/manual/5757_en/>
- PDF: <https://www.casio.com/content/dam/casio/global/support/manuals/watches/pdf/57/5757/qw5757_EN.pdf>
- G-SHOCK 2500 Series product information: <https://gshock.casio.com/us/products/analog/2500/>
- Product photo of GMC-2500-1A used as a design reference (not bundled): ShockBase watch database / official product imagery.

## Attribution

Unofficial, fan-made prototype. G-SHOCK is a trademark of Casio Computer Co., Ltd. Not affiliated with or endorsed by Casio. Fonts are licensed under the SIL Open Font License — see `assets/fonts/OFL-*.txt`.
