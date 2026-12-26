/* Prandtl's lifting line (handbook S31): src/lifting.c against the elliptic wing,
 * C_L = 2 pi alpha / (1 + 2 / A), C_Di = C_L^2 / (pi A), e = 1, and e < 1 for other planforms.
 * Every comparison is written so that NaN fails, and each check counts the comparisons it made
 * so a loop that silently runs zero times fails too. */
#include <math.h>
#include <stdio.h>

#include "../src/lifting.h"

#define PI 3.14159265358979323846
#define TERMS 20

static int failures;

#define CHECK(cond, ...)                                                                           \
    do {                                                                                           \
        if (!(cond)) {                                                                             \
            failures++;                                                                            \
            printf("FAIL %s:%d: ", __FILE__, __LINE__);                                            \
            printf(__VA_ARGS__);                                                                   \
            printf("\n");                                                                          \
        }                                                                                          \
    } while (0)

/* True when |got - want| <= tol * scale; false for NaN. */
static int near(double got, double want, double scale, double tol)
{
    return fabs(got - want) <= tol * fabs(scale);
}

static WingCoeffs wing(WingSpec spec)
{
    double a[TERMS];
    if (lifting_solve(spec, a) != 0) {
        return (WingCoeffs){NAN, NAN, NAN};
    }
    return lifting_coeffs(spec, a);
}

static const double ASPECTS[] = {4.0, 6.0, 8.0, 12.0};

static void test_elliptic_wing_has_e_one(void)
{
    const double alpha = 4.0 * PI / 180.0;
    int compared = 0;
    for (int i = 0; i < 4; i++) {
        double ar = ASPECTS[i];
        WingCoeffs c = wing((WingSpec){TERMS, ar, -1.0, alpha});
        double cl = 2.0 * PI * alpha / (1.0 + 2.0 / ar);
        CHECK(near(c.cl, cl, cl, 0.01), "A = %g: C_L %g, theory %g", ar, c.cl, cl);
        CHECK(near(c.cdi, c.cl * c.cl / (PI * ar), c.cdi, 0.01), "A = %g: C_Di %g, C_L^2/(pi A) %g",
              ar, c.cdi, c.cl * c.cl / (PI * ar));
        CHECK(near(c.e, 1.0, 1.0, 1e-3), "A = %g: e %g, theory 1", ar, c.e);
        compared += 3;
    }
    CHECK(compared >= 12, "made %d comparisons, need at least 12", compared);
}

static void test_other_wings_pay_more(void)
{
    const double alpha = 4.0 * PI / 180.0, tapers[] = {1.0, 0.5};
    int compared = 0;
    for (int t = 0; t < 2; t++) {
        for (int i = 0; i < 4; i++) {
            double ar = ASPECTS[i];
            WingCoeffs c = wing((WingSpec){TERMS, ar, tapers[t], alpha});
            CHECK(c.e < 1.0 && c.e > 0.8, "taper %g, A = %g: e %g, theory below 1", tapers[t], ar,
                  c.e);
            CHECK(c.cdi > c.cl * c.cl / (PI * ar), "taper %g, A = %g: C_Di %g not above %g",
                  tapers[t], ar, c.cdi, c.cl * c.cl / (PI * ar));
            compared++;
        }
    }
    CHECK(compared >= 8, "made %d comparisons, need at least 8", compared);
}

static void test_rejects_bad_wing(void)
{
    double a[TERMS];
    CHECK(lifting_solve((WingSpec){1, 6.0, 1.0, 0.05}, a) == -1, "one term accepted");
    CHECK(lifting_solve((WingSpec){TERMS, 0.0, 1.0, 0.05}, a) == -1, "zero aspect ratio accepted");
}

int main(void)
{
    test_elliptic_wing_has_e_one();
    test_other_wings_pay_more();
    test_rejects_bad_wing();
    if (failures) {
        printf("%d failure(s)\n", failures);
        return 1;
    }
    printf("lifting: all tests passed\n");
    return 0;
}
