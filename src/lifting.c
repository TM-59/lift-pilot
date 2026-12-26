/* Prandtl's lifting line (handbook S31): the monoplane equation
 * sum A_n sin(n theta) (4 b / (a0 c) + n / sin theta) = alpha, solved by collocation over the odd
 * terms of a symmetric wing. Span 1, section lift slope a0 = 2 pi. */
#include "lifting.h"

#include <math.h>
#include <stdlib.h>

#define PI 3.14159265358979323846

static int valid(WingSpec s)
{
    return s.terms >= 2 && s.aspect > 0.0 && (s.taper < 0.0 || (s.taper >= 0.0 && s.taper <= 1.0));
}

/* Chord at theta (y = -cos(theta) / 2) for a wing of area 1 / aspect. */
static double chord(WingSpec s, double theta)
{
    if (s.taper < 0.0) {
        return 4.0 / (PI * s.aspect) * sin(theta);
    }
    double root = 2.0 / (s.aspect * (1.0 + s.taper));
    return root * (1.0 - (1.0 - s.taper) * fabs(cos(theta)));
}

/* Gaussian elimination with partial pivoting on the n x n row-major matrix m; the solution
 * overwrites b. Returns -1 for a singular matrix. */
static int solve_dense(int n, double *m, double *b)
{
    for (int col = 0; col < n; col++) {
        int pivot = col;
        for (int row = col + 1; row < n; row++) {
            if (fabs(m[row * n + col]) > fabs(m[pivot * n + col])) {
                pivot = row;
            }
        }
        if (!(fabs(m[pivot * n + col]) > 1e-300)) {
            return -1;
        }
        for (int k = 0; k < n && pivot != col; k++) {
            double t = m[col * n + k];
            m[col * n + k] = m[pivot * n + k];
            m[pivot * n + k] = t;
        }
        if (pivot != col) {
            double t = b[col];
            b[col] = b[pivot];
            b[pivot] = t;
        }
        for (int row = col + 1; row < n; row++) {
            double f = m[row * n + col] / m[col * n + col];
            for (int k = col; k < n; k++) {
                m[row * n + k] -= f * m[col * n + k];
            }
            b[row] -= f * b[col];
        }
    }
    for (int row = n - 1; row >= 0; row--) {
        double sum = b[row];
        for (int k = row + 1; k < n; k++) {
            sum -= m[row * n + k] * b[k];
        }
        b[row] = sum / m[row * n + row];
    }
    return 0;
}

int lifting_solve(WingSpec spec, double *a)
{
    if (!valid(spec)) {
        return -1;
    }
    const int n = spec.terms;
    const double a0 = 2.0 * PI;
    double *m = malloc((size_t)n * (size_t)n * sizeof *m);
    if (!m) {
        return -1;
    }
    for (int i = 0; i < n; i++) {
        double theta = (i + 1) * PI / (2.0 * n);
        double mu = 4.0 / (a0 * chord(spec, theta));
        for (int k = 0; k < n; k++) {
            int order = 2 * k + 1;
            m[i * n + k] = sin(order * theta) * (mu + order / sin(theta));
        }
        a[i] = spec.alpha;
    }
    int status = solve_dense(n, m, a);
    free(m);
    return status;
}

WingCoeffs lifting_coeffs(WingSpec spec, const double *a)
{
    double sum = 0.0;
    for (int k = 0; k < spec.terms; k++) {
        sum += (2 * k + 1) * a[k] * a[k];
    }
    double cl = PI * spec.aspect * a[0], cdi = PI * spec.aspect * sum;
    return (WingCoeffs){cl, cdi, cl * cl / (PI * spec.aspect * cdi)};
}
