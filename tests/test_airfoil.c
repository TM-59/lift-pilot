/* Thin-airfoil theory (handbook S30): src/airfoil.c against C_L = 2 pi (alpha - alpha_L0) with
 * alpha_L0 = -2h. Every comparison is written so that NaN fails, and each check counts the
 * comparisons it made so a loop that silently runs zero times fails too. */
#include <math.h>
#include <stdio.h>

#include "../src/airfoil.h"

#define PI 3.14159265358979323846
#define PANELS 40
#define TOL 0.05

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

/* True when got is within the relative tolerance tol of want; false for NaN. */
static int near(double got, double want, double tol)
{
    return fabs(got - want) <= tol * fabs(want);
}

static double lift(double alpha, double camber)
{
    double gamma[PANELS];
    AirfoilSpec s = {PANELS, alpha, camber};
    if (airfoil_solve(s, gamma) != 0) {
        return NAN;
    }
    return airfoil_lift_coeff(s, gamma);
}

static void test_lift_slope_is_two_pi(void)
{
    const double cambers[] = {0.0, 0.02, 0.04};
    const double deg = PI / 180.0;
    int compared = 0;
    for (int c = 0; c < 3; c++) {
        double h = cambers[c];
        double slope = (lift(4.0 * deg, h) - lift(-4.0 * deg, h)) / (8.0 * deg);
        CHECK(near(slope, 2.0 * PI, TOL), "h = %g: slope %g per rad, theory 2 pi", h, slope);
        compared++;
        for (int k = 0; k < 8; k++) {
            double a = (-4.0 + (double)k * 8.0 / 7.0) * deg;
            double secant = lift(a, h) / (a + 2.0 * h);
            CHECK(near(secant, 2.0 * PI, TOL),
                  "h = %g, alpha = %g deg: C_L / (alpha - alpha_L0) = %g", h, a / deg, secant);
            compared++;
        }
    }
    CHECK(compared >= 27, "compared %d slopes, need at least 27", compared);
}

static void test_zero_lift_angle_follows_camber(void)
{
    const double cambers[] = {0.02, 0.04};
    int compared = 0;
    for (int c = 0; c < 2; c++) {
        double h = cambers[c];
        double c0 = lift(0.0, h), c1 = lift(0.05, h);
        double alpha0 = -c0 * 0.05 / (c1 - c0);
        CHECK(near(alpha0, -2.0 * h, TOL), "h = %g: alpha_L0 = %g rad, theory %g", h, alpha0,
              -2.0 * h);
        compared++;
    }
    CHECK(compared >= 2, "compared %d cambers, need at least 2", compared);
}

static void test_flat_plate_lifts_at_quarter_chord(void)
{
    double gamma[PANELS];
    AirfoilSpec s = {PANELS, 4.0 * PI / 180.0, 0.0};
    CHECK(airfoil_solve(s, gamma) == 0, "airfoil_solve refused a valid spec");
    double cm = airfoil_moment_coeff(s, gamma);
    CHECK(fabs(cm) <= 1e-9, "C_m about the quarter chord %g, theory 0", cm);
    CHECK(airfoil_lift_coeff(s, gamma) > 0.1, "a plate at 4 deg makes lift");
}

static void test_rejects_bad_spec(void)
{
    double gamma[PANELS];
    CHECK(airfoil_solve((AirfoilSpec){1, 0.05, 0.0}, gamma) == -1, "one panel was accepted");
}

int main(void)
{
    test_lift_slope_is_two_pi();
    test_zero_lift_angle_follows_camber();
    test_flat_plate_lifts_at_quarter_chord();
    test_rejects_bad_spec();
    if (failures) {
        printf("%d failure(s)\n", failures);
        return 1;
    }
    printf("airfoil: all tests passed\n");
    return 0;
}
