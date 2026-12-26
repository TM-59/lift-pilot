#ifndef AIRFOIL_H
#define AIRFOIL_H

/* A thin two-dimensional wing section in a wind tunnel (thin-airfoil theory, handbook page 6).
 * Chord 1, free-stream speed 1; the camber line is z = 4 h x (1 - x). */
typedef struct {
    int n;         /* panels along the chord, at least 2 */
    double alpha;  /* angle of attack [rad] */
    double camber; /* maximum camber h as a fraction of the chord */
} AirfoilSpec;

/* Lumped-vortex method: one vortex at the quarter point of each panel, the tangency condition at
 * each three-quarter point. Writes the n vortex strengths into gamma. Returns 0, or -1 for
 * n < 2 or when the system cannot be solved. */
int airfoil_solve(AirfoilSpec spec, double *gamma);

/* Lift coefficient C_L = 2 sum(gamma) of a solved section. */
double airfoil_lift_coeff(AirfoilSpec spec, const double *gamma);

/* Pitching-moment coefficient about the quarter chord (nose up positive) of a solved section. */
double airfoil_moment_coeff(AirfoilSpec spec, const double *gamma);

#endif
