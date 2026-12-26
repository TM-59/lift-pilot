# Moments of achievement and showing progress (part A of parent #33)

The effects live only in the drawing layer (`cheer()` in `web/app.mjs`, `#cheer` in `web/style.css`); the C values, landing checks, runway, story numbers and bench are only read.
The text is `cheer.*` in `web/i18n.mjs` (en / ja).

## A1 (#66): story landings and hop arrivals

The kind is decided by comparing the C values before and after each step (`landingKind`). Whether to celebrate follows the C banner:
`clear_hop` in `src/ferry.c` does not raise the "strip made" banner when arriving at a heavy scene (buyer, mill, doors) or the ending (coast), so nothing is celebrated there.

| Moment | What C tells | What fills the screen | Seconds |
|---|---|---|---|
| Landing made (made) | the hop advances and `banner = 1` (FB_CLEAR) | the whole flight view: golden rays, 36 paper pieces (positions from their index, no randomness), a huge "STRIP MADE" (with its Japanese translation) shrinking like a stamp, a 0.36 s shake, "Hop n / 5 cleared" | 1.8 |
| Outlanding (out) | `outlandings` grows and the hop stays | a brown curtain over the whole screen, a huge "OUTLANDED", "attempt n / 3 on this hop", a shake. No paper (no celebration) | 1.4 |
| On by trailer (trailer, a failure) | `trailered` grows (3 outlandings on the same hop) | a grey curtain over the whole screen, a huge "ON BY TRAILER", a shake. No paper | 1.6 |
| Landing that arrives at a heavy scene or the ending (landed) | the hop advances and `banner = 0` | only a faint shadow at the bottom and a small "Down". No rays, paper or shake (heavy scenes are not celebrated) | 1.2 |
| Stall (in progress) | while `stall = 1` | a red band around the edge of the screen (pulsing between 4 and 14 px). The "STALL" label at the bottom left stays | while it lasts |

- Presses pass through `#cheer` (`pointer-events: none`), so scene choices and controls stay usable during the effects. The story's progress and clock do not change.
- With reduced motion (`prefers-reduced-motion: reduce`), only the colour of the rays and the text appear; paper, stamp, shake and edge pulse stop (the edge band is fixed at 6 px).
- No sound was added (there is no way to layer sound effects over the BGM, and the rule of the story's quiet was given priority). It is left as a gap in parent #33.
- Verify: `flyFerry` in `make smoke` checks, over 2 different flights, that the number of success effects = C's `loud`, that success never appears for heavy scenes or the ending, that the number of outlanding and trailer effects = C's `outlandings`, and that mill and doors open with the quiet mark. The capture run writes one image per kind to `build/cheer-shots/`.

## A2 (#67): show approach progress with a corner gauge

Only during the story flight, the gauge `#gauge` sits at the bottom right of the flight view (above the wind label on PC, in the bottom-right corner in portrait). Every value is read from the C state.

| Gauge part | C value | How it looks |
|---|---|---|
| Progress bar | `x`, `strip`, `length`; the start of the attempt = `x` of the first sample | ▶ on the bar is the current position, the ochre bar is the runway (position and length) |
| Distance to the runway | `strip − x` (m → km, 2 decimals) | ⇥ and the number. The same value as the "TO THE STRIP" instrument below |
| Battery | `charge` (seconds), `motor` | a battery-shaped bar (the share of the largest charge since the attempt started) and seconds. Without a motor, a dotted empty battery and "no motor" |
| LOW | `lowOn` | the gauge's edge turns ochre with a "LOW" label. The LOW label at the bottom left stays |

- The angle of attack and the flight path angle are not shown on the gauge (so the commanded angle of attack and the path angle are not confused). The flight path chart, the instruments below and the controls are not hidden. The gauge disappears during scenes and the ending.
- With reduced motion it reads the same, because it only has static parts. In portrait, the warnings at the bottom left are narrowed by the gauge's width so they do not overlap.

## A3 (#68): summarise each hop's result and the ending

When a hop ends (success, trailer or quiet landing), one line is logged from the C values (`logHop`): the time from the start of the hop to touchdown (all attempts included), the number of outlandings on that hop, and the battery and motor after touchdown.

| Screen | What it shows | Tone |
|---|---|---|
| Scenes that open at the end of a hop (weir, orchard) | that hop's line (✓ landed on the strip / ⇢ trailer / · down, time, outlandings, motor seconds left) | green edge |
| Heavy scenes (mill, doors) | the same line | grey edge (no celebration) |
| Ending (The breaker's yard) | the lines of all 5 hops, the total flight time, the outlanding and trailer counts, and whether the glider arrived carrying its motor | grey edge. If the story lost the motor, it says "Arrived without a motor." as it is (not hidden by celebration) |

- The log is display only. It never applies the story, battery or choice results twice (it only reads the C values and does not call `_fw_answer` or similar).
