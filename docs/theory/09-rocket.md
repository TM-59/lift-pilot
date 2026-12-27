# 9. The rocket equation

[Back to the index](README.md)

## S33 — A rocket gains v_e ln(m₀/m_f), and staging gains more

**Statement.** A rocket that burns from the mass ${}m_0$ to the mass ${}m_f$ and expels its gas at the speed ${}v_e$ relative to itself gains, without gravity and air,

$$\Delta v = v_e \ln\frac{m_0}{m_f},$$

whatever the burn rate. A vertical burn that lasts ${}t_b$ in uniform gravity ends ${}g\,t_b$ slower. With stages the gains add up, each with its own mass ratio, and the empty tank of a spent stage is not carried on. For two stages with the same ${}v_e$ and the same tank fraction and a payload ${}m_L$ below them, the best split makes the mass above the first stage ${}\sqrt{m_0 m_L}$.

**Assumptions and where they break.** The exhaust speed and the mass flow are constant and the thrust is ${}\dot m v_e$ (the pressure term at the nozzle is part of an effective ${}v_e$). Tanks drop instantly and without a push, and the next stage lights at once. There is no air drag, so the speeds and heights here are upper bounds: a real model rocket loses most of its speed to drag. Speeds are far below that of light.

**Derivation.** In a time ${}dt$ the rocket expels ${}\dot m\,dt$ backwards at ${}v_e$, so momentum conservation gives ${}m\,dv = v_e\,\dot m\,dt - m g\,dt = -v_e\,dm - m g\,dt$. Integrating ${}dv = -v_e\,dm/m - g\,dt$ over the burn gives the logarithm and the gravity loss (K. E. Tsiolkovsky, 1903; [NASA Glenn, Ideal Rocket Equation](https://www1.grc.nasa.gov/beginners-guide-to-aeronautics/ideal-rocket-equation/); H. D. Curtis, *Orbital Mechanics for Engineering Students*, chapter 11). For the split, write ${}m_2$ for the mass above the first stage and ${}\varepsilon$ for the tank fraction. The first burn ends at ${}\varepsilon m_0 + (1-\varepsilon)m_2$ and the second at ${}\varepsilon m_2 + (1-\varepsilon)m_L$. The product of the two mass ratios is largest when they are equal, that is for ${}m_2/m_0 = m_L/m_2$.

The code integrates the equation of motion with RK4 and never evaluates the logarithm; a step that crosses a burnout is split there, because the acceleration jumps.

![Speed against time: both rockets accelerate alike until the first tank drops after 2 s (red), then the two-stage one pulls ahead](figures/rocket-speed.svg)

![Burnout speed against the share of the first stage: highest at 2/3, always above the single stage](figures/rocket-split.svg)

The measured burnout speeds are `rocket-one-stage`, `rocket-two-stages` and `rocket-best-split` in [figures/values.md](figures/values.md).

**Code.** `rocket_start`, `rocket_step` and `rocket_ideal_speed` in `src/rocket.c`; `rocket_ideal_speed` is the formula, used by the view and the figures. `./lift-pilot --rocket` launches a single-stage and a two-stage toy rocket of the same mass side by side.

**Tests.** The toy rocket has 0.1 kg of payload, 0.1 kg of tank, 0.2 kg of propellant, ${}v_e = 800$ m/s and burns 0.05 kg/s. By hand, one stage gains ${}800\ln 2 = 554.518$ m/s and two equal stages gain ${}800(\ln\tfrac43 + \ln\tfrac53) = 638.806$ m/s. `test_burnout_speed` in `tests/test_rocket.c`: with 1000 steps a stage the simulated speeds are within ${}10^{-9}$ (relative) of these numbers; the acceptance limit of the issue is 0.5 %. The same holds for mass ratios 1.5, 3 and 10, three burn rates and three exhaust speeds. `test_gravity_loss`: the vertical burn ends ${}g\,t_b$ slower within ${}10^{-9}$ of ${}\Delta v$, and one stage is then at the height ${}v_e t_b(1 - \ln 2) - \tfrac12 g t_b^2$. `test_best_split`: among 97 splits the simulated two-stage rocket is fastest at the one with ${}m_2$ closest to ${}\sqrt{m_0 m_L} = 0.2$ kg, a first-stage share of 2/3. `test_coarse_steps_split_at_burnout`: steps that do not divide the burn time still end at the dry mass, within 0.5 % of the speed at 20 steps a burn. `test_invalid_rockets` checks the refusals.
