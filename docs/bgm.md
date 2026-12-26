# BGM (M63 #29)

Policy (the owner's game BGM rules): the base is a ballad. The battle role and the story use separate tracks, switched with the scene. Songs with vocals only where no text is read.

## Playback path

Web Audio playback was added only to the browser version (the page that runs the C flight with Emscripten). The physics stays in C; JS only picks the track from the screen.
The terminal version and CSV/SVG/GIF stay silent. The tracks `bgm/list.json` and `bgm/<track>.ogg` are loaded after the first interaction (not in the initial load). A track that cannot be loaded or decoded stays silent without stopping play.

## Scene → track

| Screen | Track | Level |
|---|---|---|
| Entrance (welcome), manual approach, the 2 demos (Trimmed landing, Speed ↔ height), pitch laboratory | valley (the base ballad) | 1 |
| While flying a hop of The Last Ferry | hop (the battle role, pulse) | 1 (0.4 while the hop is paused) |
| Hop scenes (hangar, weir, orchard) | story | 0.7 |
| Heavy scenes (buyer, mill, doors) | story | 0.4 |
| The breaker's yard scene (the ending, coast) and after finishing the 5 hops | yard | 1 |

There is no opponent or main fight. The hops, where battery and glide ratio must reach the next runway, take the battle role. The manual approach and the demos normally wait until pressed, so pausing does not lower them. Scenes wait until a choice is pressed (they are not time-driven). The decision is `cue()` in `web/bgm.mjs` (it reads only whether it is the story, the scene, its weight, whether it is the ending, pause and whether it is finished).

- Switching is a 2.5 s crossfade. Pause is 0.4x.
- **All instrumental**: every scene reads text or instruments, so no vocal tracks were made.
- Mute: ♪ (44px) in the header and `M` (both new; M is not used by other controls). Not saved (this repository has no saving). Mute also cuts at the output (master), so a track still fading out in a crossfade goes silent at the same time (avoiding from the start a gap found in another project).
  A landscape phone (height 520px or less) hides the header with the existing layout, so ♪ is hidden too (switch in portrait or with M).

## Tracks (chosen take and gate values)

| Scene (track) | Screens | Gate | Chosen | Passed | Loop | LUFS / peak | Seam timbre | Dip / quiet window | Size |
|---|---|---|---|---|---|---|---|---|---|
| valley | base (entrance, manual approach, demos, pitch laboratory) | soft | valley-c0-s934 | 10/12 | 25.455 s | -15.9 / -1.7 dBFS | 0.6 | 0.5 s / 0.04 | 556,596 B |
| hop | battle role (while flying the 5 hops of The Last Ferry) | pulse 113.2 BPM (planned 112) | hop-c2-s936 | 8/18 | 34.32 s | -16.0 / -2.9 dBFS | 0.32 | 0.5 s / 0.029 | 790,551 B |
| story | story (hop scenes; 0.4x in the heavy scenes buyer, mill, doors and while paused) | soft | story-c1-s936 | 7/12 | 16.552 s | -16.0 / -1.5 dBFS | 0.48 | 1.5 s / 0.091 | 354,742 B |
| yard | ending (The breaker's yard scene and after finishing) | soft | yard-c0-s932 | 7/12 | 24.0 s | -16.0 / -2.6 dBFS | 0.44 | 0.0 s / 0.0 | 551,316 B |

Total 2,253,205 B (4 tracks). 32/54 passed. The values of every candidate are in `docs/bgm/gate.md`, the raw values in `docs/bgm/report.json`.

## How they were made

1. Plan: `docs/bgm/plan.json` (scene × caption × 6 seeds, seeds 931 to 936. Only the pulse track hop has 3 captions, all asking for a beat from the very start. No caption or seed is shared with other works). Captions describe only the sound and never name a song, composer or work.
2. Generation: ACE-Step 1.5 turbo (MIT, 8 steps) on a Colab L4 in one allocation (54 takes, 316.5 s for one run from the terminal, compute units 587.39 → 587.33), driven by the owner's private tooling.
   When Colab is not available, the fallback is `scripts/bgm_gen.py` (local CPU).
3. Gate and export: `python scripts/bgm_bake.py --takes <dir>` in the music environment (needs ffmpeg).
   The gate uses the same values as gravity-well #35 and the owner's other games, without loosening: soft (ballad, story, ending) uses the soft gate of the owner's mood checker, pulse (battle role) uses PULSE_GATE + tempo ±5%; all have -16 LUFS ±1.5, peak -1 dBFS, a seam timbre jump of 2x or less and a 12 dB dip of 2 s or less; pulse has a quiet-window share of 0.10 or less, and soft loops are 16 s or longer.
   `scripts/bgm_bake.py` and `scripts/bgm_gen.py` are the same as in gravity-well #35 (they pass Ruff ALL and mypy strict; they read, write and plot with ffmpeg instead of soundfile or matplotlib). mypy reads the numpy types, so numpy was added to dev in pyproject.toml.
4. Origin and terms: the tracks are original audio generated with ACE-Step 1.5 (MIT, no third-party rights claimed over the output) from the local plan. No third-party audio, lyrics or melodies are used. No external generative AI or API key is used.

## Waveforms and spectra (own observations)

Each image joins 2 loops, with the seam in the middle (waveform on top, log-frequency spectrum below).

- `valley`: plucked and keyboard grains continue throughout, and the chord band never breaks. Phrase ends have long decays, and no step is visible at the seam (0.6).
- `hop`: the c2 candidate (asked for a beat from the start). Evenly spaced beats and a low band run from start to end, with only about 0.5 s of thinner sound at the end of the loop (dip 0.5 s, quiet window 0.029). Seam timbre jump 0.32.
- `story`: keyboard and strings sound together in each phrase, with quiet between phrases (at most 1.5 s, quiet window 0.091). Thin enough not to get in the way of the lines.
- `yard`: melody and a string band continue throughout, with short pauses on the way. Peak -2.6 dBFS. No step is visible at the seam (0.44).

Listening by a person is not a gate (only takes that passed the objective gate are used).

## Tests

- `node scripts/bgm-smoke.cjs` (local only, port `BGM_PORT` default 22091, record `docs/bgm/smoke.json`):
  nothing is loaded before the first interaction (0 requests), valley (output -17.5 dBFS), story in the hangar scene (-30.5, 0.7x), M during a crossfade gives -120 dBFS after 0.8 s, hop (-24.7), pause takes the gain from 0.45 → 0.18 (-40.3), ♪ 44×44 goes -120 → -45.9, the cues for the heavy scenes and The breaker's yard, dist 3,257,212 B (inside the 10 MB gate, including the 4 BGM tracks at 2,253,205 B; main is 994,713 B).
- The existing `make test` (flight, pitch, GIF, observation, ferry, `story_bench --check` 8 rows identical) and `make smoke` pass (161 items on the branch and 160 on main in the same time window, both about 1,600 s). The re-captured images and docs/validation.json were reverted.
  The first branch smoke, run alongside 2 other smokes, failed in the second story flight when the fill of `#throttle` waited 30 s for "not enabled". The second run, with main and the branch side by side, passed on both (judged to be the existing flakiness under heavy load; the audio code does not change the screen controls).
- Playability gate (the owner's checker, main and the branch in the same window, 2026-11-27 10:33): main 6/7, branch 6/7 (② the unreached landscape check is the same known pattern as on main).
