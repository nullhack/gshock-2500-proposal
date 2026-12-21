# G-SHOCK 2500 — Interactive Manual & Seven-Mode Seconds-Hand Proposal

An unofficial, browser-based visual manual for the **G-SHOCK 2500 Series** analog watch (**GMC-2500-1A**, **Module 5757**), together with a clearly separated engineering concept for a seven-mode multi-purpose seconds hand.

## Open the interactive site

**→ [Launch the G-SHOCK 2500 interactive manual and proposal](https://nullhack.github.io/gshock-2500-proposal/)**

No installation or account is needed. The site presents both the official-behaviour manual and the unofficial proposal in one place.

> **Unofficial fan project.** Not affiliated with, sponsored by, or endorsed by Casio Computer Co., Ltd. This is not Casio documentation. G-SHOCK is a trademark of Casio Computer Co., Ltd. Official watch behaviour is documented separately from the speculative proposal.

## Start here

| If you want to… | Open |
| --- | --- |
| Explore the interactive manual and proposal demo | [Interactive site (GitHub Pages)](https://nullhack.github.io/gshock-2500-proposal/) |
| Read the formal proposal to Casio engineering | [FORMAL_PROPOSAL.md](FORMAL_PROPOSAL.md) |
| Learn to operate the real Module 5757 watch | [MANUAL.md](MANUAL.md) |

## What the interactive site offers

### Official visual manual — Module 5757

Eight guided sections follow the watch's actual functions and controls:

1. **Timekeeping** — layout, mode navigation and the C hold.
2. **Stopwatch** — start, stop, resume, reset and the 30-minute range.
3. **Set time & date** — the full setting sequence and cancellation.
4. **Alignment** — the 5-second hold and three alignment targets.
5. **Battery save** — second-hand sleep.
6. **LED light** — illumination and fast-hand lockout.
7. **Hand shift** — B + C in Stopwatch Mode.
8. **Reference** — button matrix, specifications and troubleshooting.

The manual uses an original SVG illustration of the GMC-2500-1A with working side buttons, hold-progress rings, guided steps, action chips and **Show me** playback for each section. It supports pointer/touch and keyboard input.

### Unofficial Proposal tab — seven-mode seconds hand

A separate **red** tab labelled **Unofficial** presents the speculative concept without mixing it into official content:

**Seconds → AM / PM → Weekday → Moon phase → Battery → GMT → Alarm → Seconds**

- Hold **D for 3 seconds** in Timekeeping to advance modes.
- Each change turns the hand once, pauses briefly at the mode's numbered position, then shows the live reading.
- **Modes 2–4** (AM/PM, Weekday, Moon phase) park the hand between rare updates as battery-saving modes. **Tier 1 (Modes 1–4) probably requires only a firmware update of the existing watch**: the idle seconds hand becomes much more useful while the battery-saving behaviour remains almost intact.
- **GMT** and **Alarm** configuration reuse the watch's existing button grammar; the alarm is audible only in the concept and requires new hardware.
- The formal technical rationale, feasibility tiers and hardware requirements for Casio are in [FORMAL_PROPOSAL.md](FORMAL_PROPOSAL.md).

## Accuracy and scope

- **Prototype, not hardware validation.** The interactive site demonstrates behaviour and interaction logic only; it does not validate electronics, power use, acoustics, materials, water/shock resistance or manufacturing.
- **Official vs. unofficial.** The eight official sections describe Module 5757 as published by Casio. The Proposal tab is an unsolicited fan concept and is not part of Module 5757.
- **Conventions and omissions.** The official guide does not specify B/D adjustment direction; the site uses **D = forward, B = back**. Real-watch idle timeouts (roughly 2–3 minutes in setting/alignment and 1 hour for hand shift) are not simulated.
- **Illustrative proposal details.** The seven-position mode index, 24-hour guide ring, battery-level labels and browser-generated alarm beeps are simulation aids; stock Module 5757 has no sound transducer. Moon-phase, battery-sensing and new window-glyph requirements are identified as engineering questions in the formal proposal.

## Sources and attribution

- [Casio Operation Guide, Module 5757](https://support.casio.com/global/en/wat/manual/5757_en/) — official behaviour source.
- [Module 5757 PDF manual](https://www.casio.com/content/dam/casio/global/support/manuals/watches/pdf/57/5757/qw5757_EN.pdf)
- [G-SHOCK 2500 Series product information](https://gshock.casio.com/us/products/analog/2500/)
- The original SVG watch illustration was drawn after studying GMC-2500-1A product photography; no Casio imagery is bundled.
- The interactive site uses the Anton, Barlow and IBM Plex Mono typefaces, self-hosted under the SIL Open Font License.

**Trademark and affiliation notice:** G-SHOCK is a trademark of Casio Computer Co., Ltd. This is an unofficial, fan-made project and engineering concept, not affiliated with, endorsed by, or produced by Casio. All product names and trademarks belong to their respective owners.
