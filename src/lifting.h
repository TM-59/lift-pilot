#ifndef LIFTING_H
#define LIFTING_H

/* Prandtl's lifting line for a straight, untwisted wing (handbook page 7). Span 1, free-stream
 * speed 1; the sections have the thin-airfoil lift slope 2 pi. */
typedef struct {
    int terms;     /* odd Fourier terms 1, 3, ..., 2 terms - 1; at least 2 */
    double aspect; /* aspect ratio A = b^2 / S */
    double taper;  /* tip chord / root chord for a straight taper; negative for elliptic */
    double alpha;  /* angle of attack [rad] */
} WingSpec;

/* What the wing makes: lift and induced drag coefficients and the span efficiency e. */
typedef struct {
    double cl, cdi, e;
} WingCoeffs;

/* Chord at theta (spanwise position y = -cos(theta) / 2) of a wing of span 1 and area 1 / A. */
double lifting_chord(WingSpec spec, double theta);

/* Solves the lifting-line equation by collocation at theta_i = i pi / (2 terms) and writes the
 * odd coefficients A_1, A_3, ... into a (spec.terms values). Returns 0, or -1 for fewer than 2
 * terms, a non-positive aspect ratio, a taper outside [0, 1] that is not negative, or a
 * singular system. */
int lifting_solve(WingSpec spec, double *a);

/* C_L = pi A A_1, C_Di = pi A sum n A_n^2 and e = C_L^2 / (pi A C_Di) from the coefficients. */
WingCoeffs lifting_coeffs(WingSpec spec, const double *a);

#endif
