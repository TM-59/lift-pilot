# 6. Thin-airfoil theory: the lift slope 2π

Page 1 gives the glider a straight lift curve with a slope $C_{L\alpha} = 5.5$ per radian and says that thin-airfoil theory explains why it is straight (S02). This page computes that slope instead of assuming it, in a separate model, `src/airfoil.c`: a two-dimensional wing section in a wind tunnel, represented by bound vortices along its camber line. The glider, the game, the pitch laboratory and The Last Ferry are unchanged and keep their 5.5 per radian, the slope of a finite wing, which is lower than the section value derived here. Units: chord $c = 1$, free-stream speed $U = 1$, density 1. The derivation follows J. D. Anderson, *Fundamentals of Aerodynamics*, 6th ed. (McGraw-Hill, 2017), sections 4.7–4.8 (the symmetric and the cambered airfoil) and 4.10 (the lumped-vortex panel method).

[Back to the index](README.md)

## S30 — Thin-airfoil lift slope: C_L = 2π (α − α_L0)

**Statement.** A thin wing section at a small angle of attack $\alpha$ in an inviscid, incompressible stream has the lift coefficient

$$C_L = 2\pi\,(\alpha - \alpha_{L0}),$$

a lift slope of $2\pi$ per radian whatever its camber. Camber only moves the angle of zero lift $\alpha_{L0}$: for the parabolic camber line $z = 4h\,x(1 - x)$ of maximum camber $h$ (as a fraction of the chord) it is $\alpha_{L0} = -2h$. For a flat plate ($h = 0$) the lift acts at the quarter chord, so the pitching moment about the quarter chord is zero.

**Assumptions and where they break.** Inviscid, incompressible, two-dimensional flow; the section is thin and the angles and camber are small, so the boundary condition is applied on the chord line and the wake leaves the trailing edge straight back (the Kutta condition). Real sections lose lift to the boundary layer (measured slopes are about 0.9 to 0.95 of $2\pi$) and stall at angles of 10° to 15°, which the theory cannot predict; page 1 models the stall separately. A finite wing has a lower slope because of its tip vortices (lifting-line theory), which is why the glider's 5.5 per radian is below $2\pi$.

**Derivation.** Replace the camber line by a vortex sheet of strength $\gamma(x)$. The flow must be tangent to the camber line: the velocity the sheet induces at $x$, $w(x) = \frac{1}{2\pi}\int_0^c \frac{\gamma(\xi)\,d\xi}{x - \xi}$, must equal $U(\alpha - dz/dx)$. With $x = \tfrac{c}{2}(1 - \cos\theta)$ and the Kutta condition $\gamma(c) = 0$ the solution is the series $\gamma(\theta) = 2U\big(A_0\frac{1 + \cos\theta}{\sin\theta} + \sum_{n\ge1} A_n \sin n\theta\big)$ with $A_0 = \alpha - \frac{1}{\pi}\int_0^\pi \frac{dz}{dx}\,d\theta$ and $A_n = \frac{2}{\pi}\int_0^\pi \frac{dz}{dx}\cos n\theta\,d\theta$. The lift $L' = \rho U \Gamma$, $\Gamma = \int\gamma\,dx$, gives $C_L = \pi(2A_0 + A_1) = 2\pi(\alpha - \alpha_{L0})$ with $\alpha_{L0} = -\frac{1}{\pi}\int_0^\pi \frac{dz}{dx}(\cos\theta - 1)\,d\theta$. For $dz/dx = 4h(1 - 2x) = 4h\cos\theta$ this integral is $-2h$.

The code solves the same tangency condition with the lumped-vortex method: the chord is cut into $n$ equal panels, each carrying one point vortex $\Gamma_k$ at its quarter point; the tangency condition is imposed at each panel's three-quarter point, where the downwash of all $n$ vortices, $\sum_k \Gamma_k / (2\pi(x_j - \xi_k))$, must equal $U(\alpha - z'(x_j))$. Placing the control point at three quarters of the panel satisfies the Kutta condition without an extra equation. The dense $n \times n$ system is solved by Gaussian elimination with partial pivoting, and $C_L = 2\sum_k\Gamma_k/(Uc)$, $C_{m,c/4} = -2\sum_k \Gamma_k(\xi_k - c/4)/(Uc^2)$. For a flat plate the method reproduces $2\pi$ for every $n$; with camber it converges to the integral above as $n$ grows.

**Code.** `airfoil_solve` (the panel system and its solve), `airfoil_lift_coeff` and `airfoil_moment_coeff` (the sums for $C_L$ and $C_{m,c/4}$) in `src/airfoil.c`.

**Tests.** `test_lift_slope_is_two_pi` in `tests/test_airfoil.c`: on 40 panels the slope between $\alpha$ = −4° and +4°, and the secant slope $C_L/\alpha$ at each of eight small angles from −4° to 4°, are within 5 % of $2\pi$ for the flat plate and for camber $h$ = 0.02 and 0.04 (the secant measured from $\alpha_{L0}$; at least 27 slopes compared). `test_zero_lift_angle_follows_camber`: $\alpha_{L0}$ is within 5 % of $-2h$ for $h$ = 0.02 and 0.04. `test_flat_plate_lifts_at_quarter_chord`: the moment about the quarter chord is below $10^{-9}$ in size at 4°. `test_rejects_bad_spec`: fewer than 2 panels is refused. All comparisons fail on NaN.
