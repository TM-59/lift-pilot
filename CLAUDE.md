# Lift Pilot

A longitudinal flight simulator in C11 + libm. The physics source of truth is `src/flight.c`.
It has the terminal version, CSV/SVG/GIF output, and a browser version that runs the same C computation as WASM.

- Point-mass model, still air, constant density. The game, the laboratory and the story use the model with a first-order lag in the angle of attack (`src/flight.c`).
  The rigid-body model with pitch rate, longitudinal static stability and an elevator is the separate `src/pitch.c` (M2 #2); only the browser pitch laboratory (`src/pitch_lab.c`, `web/pitch-lab.mjs`) and `./lift-pilot --pitch` use it.
  `flight_step` is left unchanged so the existing CSV/SVG/GIF and story JSON stay byte-identical.
- The thin wing section of `src/airfoil.c` (lumped vortices, handbook page 6) is used only by `./lift-pilot --tunnel` and the handbook; the glider keeps its finite-wing lift slope of 5.5 per radian.
- Prandtl's lifting line of `src/lifting.c` (Fourier collocation, handbook page 7) is used only by `./lift-pilot --wing` and the handbook; the glider keeps its polar constant k = 0.02.
- The ideal propeller of `src/propeller.c` (actuator disc solved for a given shaft power, handbook page 8) is used only by `./lift-pilot --propeller` and the handbook; the motor glider of the story is unchanged.
- The staged rocket of `src/rocket.c` (handbook page 9) is used only by `./lift-pilot --rocket` and the handbook, the long-range cruise of `src/cruise.c` (page 10) only by `./lift-pilot --range` and the handbook. Both integrate their equation of motion; the closed forms are there to compare with.
- The Last Ferry (the story flight) is `src/ferry.c`. Scenes open at the start and end of each hop and only change the battery, the runway position and length,
  the air movement (a uniform wind and vertical flow added to the position after RK4), the take-off height and whether the glider has a motor. `src/flight.c` is not changed.
  The lines are in `web/app.mjs` and are shown one voice at a time (#116): a name tag and a bubble for people, plain text for narration, a plate for the numbers. Each scene has a picture `assets/art/scene-*.jpg` (#118, source and prompts in `docs/art-direction.md`). The beat table is `docs/narrative/beats.json`; the bench output (play-order, ablation, tension) is written by `make story` (never by hand).
- JavaScript only draws and reads input. Integration, lift and drag, landing checks and the story's numbers are computed in C.
- The illustrated backgrounds are decoration. The measured flight paths carry axes, units and legends.
- There is no randomness and no server API. The flight, the practice and the language are not saved; only the Records are, on the device (`web/records.mjs`, key `lift-pilot.records.v1`, rules in `docs/records.md`). Keep the existing outputs and the physics model.
- Verify with `make test` / `make bench` / `make story-check` / `make plots` / `make web` / `make smoke`.
- Format, lint and type-check with `make fmt` / `make check-style` (clang-format, clang-tidy, -Werror, Ruff, mypy strict, Biome, tsc --checkJs; versions in uv.lock and package-lock.json; the CI style job does the same). No suppression comments or exclusions. On machines where the C library headers are not in the default place, use `TIDY_EXTRA="-isystem <dir>"`.
  Biome skips only generated files that nobody writes by hand (the docs/narrative JSON from `make story`, values.md from `make theory-figs`). Ruff turns off only one rule of each mutually incompatible pair (pyproject.toml names the other rule and the reason).
- Python is 3.14, and `make -j` is at most 4.
- The theory handbook is `docs/theory/`. `make theory-figs` regenerates the figures and the table of measured values from `tests/theory_figs.c`, and `make theory-check`
  fails on gaps in the coverage table (statement → page → figure → function → test), broken links, vanished function names and public functions not listed. When adding a law or rule, add its page, figure and table row in the same PR.
  Keep the "34 statements" in the README equal to the number of rows in the table.
- `make test` compares the bench rows byte for byte, so run `make story` and `make test` with the same Debian 13
  toolchain as the Dockerfile (`docker build .` or a Debian 13 + build-essential container).
- CI runs only light PR tests (`make test` and `make plots` inside `docker build .`). The WASM build, screenshots and E2E are local only.
- The playability gate hook is `window.__tmGate` (`web/app.mjs`). Keep text at 14 CSS px or more and tap targets at 44 CSS px or more.
- Japanese and English (#65): on-screen text comes from the dictionary in `web/i18n.mjs` (en is the original and the fallback) through `t()`. The language comes from `?lang=` or the browser language, the button in the top bar switches it, and it is not saved. Add en and ja for new text in the same commit. Where each text lives and which child moves it is in `docs/i18n.md`.
- Public repository. Commits and PRs carry no generative-AI signature and no private information.
- Real screenshots are in `docs/images/`; the original artwork, its prompts and the decisions are in `assets/art/` and `docs/art-direction.md`.
- Story playback controls (#22): there are 0 time-driven story scenes (a scene waits until a choice is pressed; the bar, the demo and the clock run on game time). A PR that adds a time-driven scene must add skip, 2x fast-forward, 0.5x slow motion, pause and resume at the same time.

## How to play

- How to play is ? in the header and a button in the guide above the view (the guide stays on screen on every phone). `web/help.js` draws the page: it is a copy of the shared file, so do not edit it. The words and pictures are in `web/help_text.mjs` (Japanese and English). A flight in the air waits while the page is open.
- `make help-check` compares the page's numbers and button names with `src/ferry.c`, `src/flight.c` and `web/i18n.mjs`. When a control, a limit or a label changes, change the page in the same PR.
- The dialog "Controls and practice" (`#howto`) opens from the bottom of the page.

## BGM (2026-11-27, issue #29)

- Only the browser version has BGM. `cue()` in `web/bgm.mjs` picks the track from the screen: entrance, manual approach, demos and pitch laboratory = valley (the base ballad); The Last Ferry hops = hop (the battle role, pulse, 0.4x while paused); scenes = story (0.7x, 0.4x in heavy scenes); The breaker's yard = yard. All instrumental. The terminal version, GIF and CSV/SVG are silent.
- The tracks are original generations with ACE-Step 1.5 (MIT), made from `docs/bgm/plan.json`, and only those that passed the gate in `scripts/bgm_bake.py` without loosening it (`docs/bgm.md`). No third-party audio. Nothing is loaded before the first interaction.
- Mute with ♪ (44px) or M. It is also cut at the output (master). `node scripts/bgm-smoke.cjs` (local only) checks it.

## Exception for the original M4 artwork

Original glider and airfield artwork from Codex built-in image_gen is allowed.
It is drawn as the browser glider sprite and the backgrounds. The scene pictures `assets/art/scene-*.jpg` (#118) are
compositions of that artwork (hangar, weir, orchard, mill) and original pictures from FLUX.2 klein 4B (Apache-2.0) on a local CPU,
without an API key (buyer, doors, end0, end1). No designs from existing works, third-party images,
external audio or external fonts. Keep the distribution, artwork included, at 10,000,000 B or less.

## Branches

- Work branch → pull request into `dev` (development and checks) → production only through a pull request from `dev` into `main` (merge commit). `main` is protected: pull request required, no force push, no deletion. Do not push to `main` directly.
