# 10. How far a load of fuel goes

[Back to the index](README.md)

## S34 — Breguet range of a cruise climb

**Statement.** A jet aircraft that cruises at a constant speed ${}V$ and a constant lift coefficient burns ${}c$ newtons of fuel per second for each newton of thrust and gets from the weight ${}W_0$ to ${}W_1$ over the distance

$$R = \frac{V}{c}\,\frac{L}{D}\,\ln\frac{W_0}{W_1}.$$

It climbs on the way, because the air has to get thinner in proportion to its weight. At constant height and speed the lift coefficient falls instead, and the range is

$$R_\text{level} = \frac{2V}{c}\left(\frac{L}{D}\right)_\text{max}\left(\arctan\frac{W_0}{W_*} - \arctan\frac{W_1}{W_*}\right),\qquad W_* = q S\sqrt{C_{D0}/k},\quad \left(\frac{L}{D}\right)_\text{max} = \frac{1}{2\sqrt{k C_{D0}}},$$

with ${}q = \tfrac12\rho V^2$. Started at the lift coefficient of the best ${}L/D$, the level flight is always the shorter one.

**Assumptions and where they break.** Quasi-steady flight with ${}L = W$ and thrust equal to drag; the polar ${}C_D = C_{D0} + k C_L^2$ of S03; a constant thrust-specific fuel consumption ${}c$; still air; an isothermal atmosphere ${}\rho = \rho_0 e^{-h/H}$ with ${}\rho_0 = 1.225$ kg/m³ and ${}H = 7000$ m. The fuel for the climb itself is left out: it is the fraction ${}Hc/V$ of the fuel, 0.7 % for the aircraft here. Take-off, reserves and the drag rise near the speed of sound are left out too. A propeller aircraft has ${}\eta/c_p$ in place of ${}V/c$.

**Derivation.** The fuel flow is ${}-dW/dt = cD = cW/(L/D)$, and ${}dx = V\,dt$, so ${}dx = -\frac{V}{c}\frac{L}{D}\frac{dW}{W}$. With a constant ${}C_L$ the ratio ${}L/D$ is constant and the integral is the logarithm. From ${}W = \tfrac12\rho V^2 S C_L$ the density is proportional to the weight, so the height has risen by ${}H\ln(W_0/W)$. At constant height ${}D = qS C_{D0}\,(1 + (W/W_*)^2)$, and ${}\int dW/D$ is the arctangent. ([MIT Unified Engineering, §13.3](https://web.mit.edu/16.unified/www/FALL/thermodynamics/notes/node98.html); J. D. Anderson, *Aircraft Performance and Design*, section 5.13.)

The code integrates the fuel flow with RK4 from the drag polar and never evaluates the logarithm.

![Fuel burned against the distance: the curve of the cruise climb (blue) flattens, level flight (red) needs more](figures/cruise-range.svg)

![Height against the distance: the cruise climb rises in a straight line, level flight stays](figures/cruise-height.svg)

Each kilometre costs a little less than the one before, because the aircraft has become lighter. Measured: `cruise-5000km`, `cruise-arrival`, `cruise-climb-range` and `cruise-climb-height` in [figures/values.md](figures/values.md).

**Code.** `cruise_start` and `cruise_step` (the flight), `cruise_range` (Breguet's formula) and `cruise_fuel` (the formula solved for the fuel at take-off) in `src/cruise.c`. `./lift-pilot --range` plans the fuel for a ferry flight and flies it.

**Tests.** The aircraft has ${}S = 30$ m², ${}C_{D0} = 0.02$, ${}k = 0.045$, ${}c = 2\times10^{-4}$ 1/s, ${}V = 200$ m/s and cruises at ${}C_L = 0.5$, so ${}L/D = 0.5/0.03125 = 16$; from 90 kN to 63 kN it flies ${}16\times10^6\ln(10/7) = 5706.80$ km. `test_cruise_climb` in `tests/test_cruise.c`: in steps of 60 s, the distance is within ${}10^{-9}$ (relative) of the formula at the weight reached, for this aircraft and for eight others, the height has risen by ${}H\ln(W_0/W)$ within ${}10^{-9}$ of ${}H$, and lift still equals weight. `test_level_cruise`: the same steps at constant height agree with the arctangent formula within ${}10^{-9}$. `test_climb_goes_farther`: from the best ${}L/D$ the cruise climb is longer for five fuel fractions. `test_fuel_plan`: the fuel planned for a distance is burned over exactly that distance, within ${}10^{-9}$. `test_invalid_cruises` checks the refusals.
