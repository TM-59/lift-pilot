# Onboarding and tutorial (part B of parent #33)

Only the drawing and guidance layer teaches (`guide()`, `practiceStep()` and `showFirst()` in `web/app.mjs`). The C values, the input path, the physics, the story's numbers and the bench do not change.
What the player has "seen" during onboarding is kept only in page memory and is not saved (the Records are the only thing kept on the device, see [records.md](records.md)). The text is `coach.*`, `demo.*` and `first.*` in `web/i18n.mjs` (en / ja).

## B1 (#69): use one control at a time on the first manual approach

| Step | Requested control (the pulsing frame) | Condition in C to move on | Measurement shown in the guide |
|---|---|---|---|
| 1/4 | Nose up: + button / W | `command` is larger than at the start of the step | α (the angle of attack in C) → command |
| 2/4 | Nose down: − button / S | `command` is smaller than in the previous step | α → command |
| 3/4 | Motor 100%: button / R / slider | `throttle > 0` | — |
| 4/4 | Motor 0%: button / F / slider | `throttle = 0` | — |
| End | — | 4 s (flight time) after the 4 steps are done | "Now land gently on the runway" |

- It starts only the first time "Start flying" is pressed for a manual approach on this page. The flight does not pause (the angle of attack follows the command with a first-order lag, visible in the α → command numbers and the force panel; `make smoke` measured a gap of about 0.8° right after a press → 0.00° after 3 s).
- Stall, landing and pause guidance take priority over onboarding. Input goes to C by the same path as normal controls; no steering is added to the position.
- In portrait, if the guide bar is off screen, the view scrolls to the flight view when the flight starts.

## B2 (#70): fixed-angle-of-attack landing demonstration

| When | Screen |
|---|---|
| During the demonstration | The control panel shows a "LOCKED · demonstration" label (translated in Japanese); nose and motor are disabled. Guide: "The demonstration flies itself: angle of attack 4°, motor off" |
| After touchdown | Status "Demonstration landed · on runway" (kept apart from the player's "Gentle landing"). Guide: "That was the demonstration, not your landing. Fly again to fly it yourself" |

The C path (fixed 4° and motor off in `src/flight.c`) and the runway placement do not change.

## B3 (#71): first appearances and choices on story hops

When a hop starts (after the scene's choice), only the conditions that appear for the first time on this page are listed one per line on the card "NEW ON THIS HOP", and the matching instrument gets a dotted frame.

| Condition | What C tells | Value in the line | Framed instrument |
|---|---|---|---|
| Approach instruments (first hop) | — | — | Required glide ratio / current glide ratio |
| Battery | `motor` and `charge > 0` | seconds left | Battery |
| Headwind | `wind < 0` | m/s | Wind label |
| Sink | `airLift < 0` | m/s | Hop description |
| No motor | `motor = 0` | — | Battery |
| Runway length | `length ≠ 600` | m | Hop description |
| Choice (the first scene with a real choice) | 2 or more options | — | A short note at the end of the scene text |

- The flight does not pause (keeps the existing rule that one action takes off in portrait, `ferryPhone` in `make smoke`). The card disappears on "Got it" or at the end of the hop. Choices are never made for the player.
- Verify: `flyFerry` in `make smoke` checks, over 2 different flights, that firstLog starts with approach and battery, has no duplicates and contains choice.

## B4 (#72): how to read the rigid-body pitch laboratory

"HOW TO READ THIS LABORATORY" above the control panel.

| Item | Done when | Framed element |
|---|---|---|
| Difference between the models (always shown) | — | "The second model: a rigid body with pitch attitude and pitch rate. The flight above is a point mass, and the two are never mixed" |
| Move the centre of gravity (static margin) | the slider was moved | the static margin slider |
| Elevator step | "Step the elevator" was pressed | that button |
| Read the middle chart to the end (α [°] and q [°/s] against t [s]) | the experiment ran to the end of its 12 s | the middle chart |
| Kick the nose and compare with the eigenvalues | "Kick the nose" was pressed | that button |

- Items get ✓ in any order, and only the first unfinished one is framed. No score or achievement. The C computation and the main outputs do not change.

## B5 (#73): how-to page, skip, again, already seen

| Action | Result |
|---|---|
| "?" in the top bar | Opens the how-to page (a dialog, 6 lines: nose, motor, landing, the Last Ferry instruments, experiments, pitch laboratory) |
| "Skip practice" during practice | Ends practice (practice 5). The guide goes back to normal |
| "Practise the controls again" on the page | Starts step 1 now if a manual approach is flying, otherwise at the next manual start |
| Restarting the approach after finishing or skipping practice | Practice is not repeated on the same page |

- "Already seen" lives only in page memory (no localStorage, sessionStorage or server). Reloading starts practice again. Practice is only for the laboratory's manual approach and never mixes into the story's progress or the C arrays.
- Verify: `practiceCheck` in `make smoke` checks no repetition, the page opening, again, skip and empty storage on PC (en) and portrait (ja).
