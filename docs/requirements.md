# Requirements

Written from the code, the tests and the bench output. Numbers come from `src/`, `tests/`,
`docs/narrative/` and the playability-gate measurement.

## Who, when, for what

- People curious about how a glider flies try, in a few minutes, how speed becomes height
  and why a steady glide lands softly. The flight laboratory (manual approach, trimmed landing,
  speed ↔ height) is for that, without a story.
- **The Last Ferry** (five hops, about 10–20 minutes) asks the same skill under pressure:
  reach each grass strip with a limited battery, in still air, sinking air or a headwind,
  while the club's last motor glider is flown down the valley to the man who bought her.
  Two choices change the flight that follows (the line past the quarry, and whether the
  motor is taken out at Mill Strip) and which of two endings you read.

## Devices and input

| Device | Input | What it does |
|---|---|---|
| PC | Keyboard | W/S angle of attack, R/F throttle, P pause (laboratory and ferry) |
| PC / phone | Pointer / touch | Sliders and the − / + buttons set the angle of attack and throttle; every scene answer, start, pause and reset is a button |
| Phone, upright | Touch only | The goal and the next step, then the flight view (about 62 % of the screen height), then a quick row (− Nose, + Nose, Motor 0%, Motor 100%) on screen; the full controls and instruments follow |
| Phone, sideways | Touch only | The flight view on the left at the screen height, controls and the ferry brief on the right |

Above the flight view, on every device, two lines say the goal (`GOAL`: where to land, how far,
the strip length) and the next step (`NEXT`): what to do now and with which control, chosen from
the C state (stall, near the ground and sinking, LOW with or without battery, the motor still
running, the nose far from 4°, paused, a scene to answer, a hard landing). The control it names
is outlined. The instruments carry words as well as units (`under 2 m/s to land`,
`m forward per m down`, `LOW when needed > made`).

Everything can be started and finished without a keyboard. There is no persistence, sound
or server API. The browser downloads only local files.

## Acceptance

### Physics and story (`make test`, `make bench`, `make story-check`, `make plots`)

- The flight model's own tests: best L/D within 1 % of 1/(2√(CD0·k)) ≈ 28.9, lift peak at the
  stall angle, steady glide stays steady, energy conservation without drag, phugoid period
  within 10 % of Lanchester's π√2·V/g, touchdown rating, renderer bounds.
- The browser adapter equals the flight model for 1,200 steps; native and WASM trajectories
  agree within 1e−8 (smoke); CSV/SVG/GIF outputs are unchanged by `make plots`.
- The ferry: in still air with no story numbers it equals `flight_step` frame for frame.
  Scene order hangar → weir → orchard → buyer → mill → doors → coast in every bench seed,
  both endings reached, every story number (`[mech]`), the quiet heavy scenes (`[quiet]`
  buyer, mill, doors) and both choices' trade (`[choice]`).
- `docs/narrative/*.json` must match a re-run in the Debian 13 toolchain byte for byte.

### Playability gate (iPhone-like, upright 375×812 and sideways 812×375, DPR 3, touch only)

| Item | Condition |
|---|---|
| ① Load | the canvas or text appears |
| ② Progress by tapping | the first goal (the ferry's first scene answered, the Kestrel airborne) within 25 s |
| ③ Console errors | 0, both orientations |
| ④ Words | every drawn word 14 CSS px or larger, canvas labels included |
| ⑤ Targets | every target 44×44 CSS px or larger (buttons, links, sliders, labels) |
| ⑥ Orientation | no sideways overflow; the flight view covers half the screen or more |
| ⑦ Direction | not applicable: the flight is longitudinal, there is no screen direction to steer |

### The goal and the next step (bug #10, `make smoke` → `guide`)

| Condition | Measured on |
|---|---|
| `GOAL` and `NEXT` are shown and equal `__tmGate.objective()` / `hint()` | welcome, scene, gliding, LOW, stall × 375×812, 812×375, 667×375, 1440×1000 |
| 14 CSS px or larger, inside the screen, over none of the view, instruments, quick row, alerts or control panel | the same 20 states |
| the quick row (4 buttons, 44 CSS px or larger) is on screen without scrolling | 375×812 |
| LOW asks for Motor 100%, a stall for nose down, the laboratory's start and hard landing say what to do | each orientation and the laboratory |

A first-time reader's understanding is judged by these, not by the local VLM playtest (a reference value).

## Not verified

A human first play, real phones (Safari), other browsers and a real GPU are not verified.
The emotion values in `docs/narrative/beats.json` are the author's; an independent review has
not been done. No public deployment has been made.

## Requirement IDs and tests (M61)

The `make check` trace collects only CTest testcases (`tests/ctest/CMakeLists.txt`) named with an ID below.
The mapping is a declared name, not a proof that the requirement is met. The limits are the Acceptance section above.

### REQ-glide-physics
Point-mass glider: best L/D within 1 % of 1/(2√(CD0·k)), lift peak at the stall angle, steady glide, energy without drag,
phugoid within 10 % of Lanchester, touchdown rating; the browser adapter equals the flight model for 1,200 steps.
Tests: `test_flight`, `test_observer`.

### REQ-pitch-model
Rigid-body pitch model (`src/pitch.c`): eigenvalue solver, trim as an equilibrium, short-period and corrected phugoid within 5 %,
elevator step, divergence behind the neutral point, RK4 step limit.
Tests: `test_pitch`.

### REQ-airfoil
Thin wing section (`src/airfoil.c`): lift slope within 5 % of 2π for the flat plate and two cambers, zero-lift angle within 5 % of −2h,
no flat-plate moment about the quarter chord.
Tests: `test_airfoil`.

### REQ-lifting-line
Prandtl's lifting line (`src/lifting.c`): the elliptic wing's C_L and C_Di within 1 % of 2πα/(1 + 2/A) and C_L²/(πA) and e within 1e-3 of 1 for A = 4, 6, 8, 12;
rectangular and tapered wings have e < 1 and more induced drag.
Tests: `test_lifting`.

### REQ-actuator-disc
Axial actuator disc (`src/propeller.c`): match ideal propulsive efficiency within 1e-10 and
momentum and power balances within 1e-9 in SI units. Static thrust delivers zero useful power.
Tests: `test_propeller`.

### REQ-rocket
Rocket equation (`src/rocket.c`): the simulated burnout speed within 0.5 % (held to 1e-9) of v_e ln(m0/mf) for one and two stages,
the gravity loss g t_b, and the best split of two stages at the geometric mean of the start mass and the payload.
Tests: `test_rocket`.

### REQ-cruise
Long-range cruise (`src/cruise.c`): the simulated range of a cruise climb within 1e-9 of Breguet (V/c)(L/D) ln(W0/W1), of a level cruise
within 1e-9 of the arctangent formula, and the planned fuel burned over exactly the planned distance.
Tests: `test_cruise`.

### REQ-ferry
The Last Ferry: equals `flight_step` with no story numbers, scene order, both endings, every story number, quiet heavy scenes,
both choices' trade, and the representative `docs/narrative/` rows byte for byte.
Tests: `test_ferry`, `story_bench --check`.
