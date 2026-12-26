# 7. Prandtl's lifting line: induced drag of a finite wing

Page 1 writes the glider's drag polar as ${}C_{D0} + kC_L^2$ and says that lifting-line theory gives ${}k = 1/(\pi e A)$ (S03); page 6 derives the section's lift slope 2π (S30). This page joins the two: it computes the lift and the induced drag of a whole wing from its planform, in a separate model, `src/lifting.c`. The glider, the game, the pitch laboratory and The Last Ferry are unchanged and keep ${}k = 0.02$ (that is, ${}eA \approx 15.9$). Units: span ${}b = 1$, free-stream speed 1, density 1. The derivation follows J. D. Anderson, _Fundamentals of Aerodynamics_, 6th ed. (McGraw-Hill, 2017), sections 5.3.1–5.3.2 (the elliptic lift distribution and the general distribution), and L. Prandtl, "Tragflügeltheorie" (Göttinger Nachrichten, 1918).

[Back to the index](README.md)

## S31 — The lifting line: C_Di = C_L² / (π e A), with e = 1 for an elliptic wing

**Statement.** A straight wing of aspect ratio ${}A = b^2/S$ whose sections have the lift slope ${}a_0$ makes the lift and induced drag coefficients

$$C_L = \pi A\,A_1,\qquad C_{D,i} = \frac{C_L^2}{\pi e A},\qquad e = \frac{1}{1 + \delta},\quad \delta = \sum_{n \ge 3} n\left(\frac{A_n}{A_1}\right)^2 \ge 0,$$

where the ${}A_n$ are the Fourier coefficients of its circulation, ${}\Gamma(\theta) = 2bU\sum_n A_n\sin n\theta$ with ${}y = -\tfrac{b}{2}\cos\theta$. An elliptic planform has an elliptic circulation, ${}\delta = 0$ and ${}e = 1$: the least induced drag for a given lift and span, with the lift slope ${}a = a_0/(1 + a_0/(\pi A))$. Every other planform has ${}e < 1$.

**Assumptions and where they break.** Inviscid, incompressible flow; a straight, unswept wing of large aspect ratio, so each section sees a two-dimensional flow at its own effective angle of attack (the geometric angle minus the downwash angle ${}w/U$); a flat trailing vortex sheet. The theory loses accuracy below ${}A \approx 4$ and for swept or delta wings, and it predicts no stall. Untwisted wings only, with the thin-airfoil section slope ${}a_0 = 2\pi$ of S30.

**Derivation.** The trailing vortices, of strength ${}-d\Gamma/dy$ per unit span, induce the downwash ${}w(y_0) = \frac{1}{4\pi}\int \frac{d\Gamma/dy}{y_0 - y}\,dy$. Each section makes the lift of its effective angle, ${}\rho U\Gamma = \tfrac12\rho U^2 c\,a_0(\alpha - w/U)$: Prandtl's lifting-line equation. With the Fourier series it becomes, at each ${}\theta$, ${}\sum_n A_n\sin n\theta\,\big(\tfrac{4b}{a_0c(\theta)} + \tfrac{n}{\sin\theta}\big) = \alpha$, and Glauert's integrals give ${}C_L = \pi A A_1$ and ${}C_{D,i} = \pi A\sum_n nA_n^2$. For ${}c(\theta) = c_0\sin\theta$ (elliptic) only ${}A_1$ survives.

The code solves the lifting-line equation by collocation: for a symmetric wing it keeps the odd terms ${}n = 1, 3, \dots, 2N - 1$, imposes the equation at ${}\theta_i = i\pi/(2N)$, ${}i = 1, \dots, N$, and solves the dense ${}N \times N$ system by Gaussian elimination with partial pivoting. The planform is given by its taper: elliptic, or a straight taper from the root chord to ${}\lambda$ times it at the tips (rectangular for ${}\lambda = 1$).

![Span efficiency against aspect ratio: 1 for the elliptic wing (blue), falling for the rectangular wing (red), close to 1 for the tapered wings (green, purple)](figures/lifting-efficiency.svg)

![Induced drag at 4° against aspect ratio: the elliptic wing (blue) on C_L²/(πA) with its theoretical lift (red); the rectangular wing (green) pays a little more](figures/lifting-drag.svg)

**Code.** `lifting_solve` (the collocation system for the Fourier coefficients), `lifting_coeffs` (${}C_L$, ${}C_{D,i}$ and ${}e$ from the coefficients) and `lifting_chord` (the planform, also drawn by `./lift-pilot --wing`) in `src/lifting.c`.

**Tests.** `test_elliptic_wing_has_e_one` in `tests/test_lifting.c`: for aspect ratios 4, 6, 8 and 12 at 4° on 20 terms, the elliptic wing's ${}C_L$ is within 1 % of ${}2\pi\alpha/(1 + 2/A)$, its ${}C_{D,i}$ within 1 % of ${}C_L^2/(\pi A)$ and its ${}e$ within ${}10^{-3}$ of 1 (at least 12 comparisons). `test_other_wings_pay_more`: rectangular and 0.5-tapered wings at the same aspect ratios have ${}e < 1$ and more induced drag than ${}C_L^2/(\pi A)$ (at least 8 comparisons). `test_rejects_bad_wing`: fewer than 2 terms or a non-positive aspect ratio is refused. All comparisons fail on NaN. Measured at ${}A = 6$, 4°: `lift-cl-elliptic` = 0.328987 and `lift-cdi-elliptic` = 0.0057419, both equal to the closed forms to ${}2\times10^{-16}$; the rectangular wing has `lift-e-rectangular` = 0.954 (${}\delta = 0.048$) and the 0.35 taper `lift-e-taper` = 0.991, near the minimum of ${}\delta$ over straight tapers.
