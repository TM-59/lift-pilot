/* Thin-airfoil theory (handbook S30) by the lumped-vortex method: n equal panels along the chord,
 * a point vortex at each quarter point, the flow tangent to the camber line at each three-quarter
 * point. Chord 1, free-stream speed 1. */
#include "airfoil.h"

#include <math.h>
#include <stdlib.h>

#define PI 3.14159265358979323846

/* Slope of the camber line z = 4 h x (1 - x). */
static double camber_slope(double h, double x) { return 4.0 * h * (1.0 - 2.0 * x); }

/* Gaussian elimination with partial pivoting on the n x n row-major matrix a and right side b;
 * the solution overwrites b. Returns -1 for a singular matrix. */
static int solve_dense(int n, double *a, double *b)
{
    for (int col = 0; col < n; col++) {
        int pivot = col;
        for (int row = col + 1; row < n; row++) {
            if (fabs(a[row * n + col]) > fabs(a[pivot * n + col])) {
                pivot = row;
            }
        }
        if (!(fabs(a[pivot * n + col]) > 1e-300)) {
            return -1;
        }
        if (pivot != col) {
            for (int k = 0; k < n; k++) {
                double t = a[col * n + k];
                a[col * n + k] = a[pivot * n + k];
                a[pivot * n + k] = t;
            }
            double t = b[col];
            b[col] = b[pivot];
            b[pivot] = t;
        }
        for (int row = col + 1; row < n; row++) {
            double f = a[row * n + col] / a[col * n + col];
            for (int k = col; k < n; k++) {
                a[row * n + k] -= f * a[col * n + k];
            }
            b[row] -= f * b[col];
        }
    }
    for (int row = n - 1; row >= 0; row--) {
        double sum = b[row];
        for (int k = row + 1; k < n; k++) {
            sum -= a[row * n + k] * b[k];
        }
        b[row] = sum / a[row * n + row];
    }
    return 0;
}

int airfoil_solve(AirfoilSpec spec, double *gamma)
{
    if (spec.n < 2) {
        return -1;
    }
    const int n = spec.n;
    const double h = 1.0 / n;
    double *a = malloc((size_t)n * (size_t)n * sizeof *a);
    if (!a) {
        return -1;
    }
    /* Row j: the downwash at the control point x_j = (j + 3/4) h of every vortex at
     * xi_k = (k + 1/4) h equals U (alpha - z'(x_j)). */
    for (int j = 0; j < n; j++) {
        double xc = ((double)j + 0.75) * h;
        for (int k = 0; k < n; k++) {
            double xv = ((double)k + 0.25) * h;
            a[j * n + k] = 1.0 / (2.0 * PI * (xc - xv));
        }
        gamma[j] = spec.alpha - camber_slope(spec.camber, xc);
    }
    int status = solve_dense(n, a, gamma);
    free(a);
    return status;
}

double airfoil_lift_coeff(AirfoilSpec spec, const double *gamma)
{
    double sum = 0.0;
    for (int k = 0; k < spec.n; k++) {
        sum += gamma[k];
    }
    return 2.0 * sum;
}

double airfoil_moment_coeff(AirfoilSpec spec, const double *gamma)
{
    double sum = 0.0;
    for (int k = 0; k < spec.n; k++) {
        double xv = ((double)k + 0.25) / spec.n;
        sum += gamma[k] * (xv - 0.25);
    }
    return -2.0 * sum;
}
