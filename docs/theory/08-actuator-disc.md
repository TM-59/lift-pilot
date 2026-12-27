# 8. Propeller efficiency from momentum theory

[Back to the index](README.md)

## S32 — An ideal propeller trades wake speed for thrust

**Statement.** At flight speed $V>0$, an ideal propeller of swept area $A$
producing thrust $T$ has propulsive efficiency
$\eta = 2/(1 + \sqrt{1 + T/(\tfrac12\rho V^2 A)})$.
At rest it can produce thrust while its useful propulsive power $TV$ is zero.

**Assumptions.** The disc accelerates steady, incompressible flow uniformly along
its axis. The surrounding air has density $\rho$. Swirl, blade drag and
transmission losses are omitted. The result is an ideal efficiency bound for
this flow model. [MIT Unified Engineering, §11.7.3](https://web.mit.edu/course/16/16.unified/www/SPRING/thermodynamics/notes/node86.html)

**Derivation.** For induced speed $u$, the velocity at the disc is $V+u$ and
the far wake moves at $V+2u$. The mass flux is $\rho A(V+u)$, so the momentum
increase gives $T = 2\rho A u(V+u)$. From the change in kinetic energy, shaft
power is $P = T(V+u)$. Thus $\eta = TV/P = V/(V+u)$.
Eliminating $u$ using the thrust equation gives the expression above.

```mermaid
flowchart LR
    A["Upstream: speed V"] --> B["Disc: speed V + u, area A"]
    B --> C["Far wake: speed V + 2u"]
    P["Shaft power P = T(V + u)"] --> B
    B --> T["Useful power TV"]
```

![At the same shaft power, larger diameters give higher ideal efficiency at each positive airspeed. All three curves start at zero.](figures/propeller-efficiency.svg)

**Code.** `propeller_at_power` in `src/propeller.c` inverts the strictly
increasing power equation $P = 2\rho A u(V+u)^2$ with bisection. In the
terminal experiment, flight speed, drag, and mass stay fixed. The ideal
climb rate is the excess propulsive power $(T-D)V$ divided by weight.

**Tests.** At density 1 kg/m³ and area 1 m², independently substituting induced
speeds 2 and 0.5 m/s at $V=10$ m/s gives $(P,T,\eta)=(576,48,5/6)$
and $(110.25,10.5,20/21)$. At rest, 16 W gives 8 N and zero efficiency.
`test_momentum_curve` sweeps flight speed and area at 576 W. It compares
efficiency against the closed form from computed thrust and independently
checks that $T(V+u)$ recovers the input power. The absolute limits are
$10^{-10}$ for efficiency and $10^{-9}$ in SI units for thrust and power.
