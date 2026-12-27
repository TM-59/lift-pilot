#include <math.h>
#include <stdio.h>

#include "../src/propeller.h"

static const double efficiency_tol = 1e-10;
static const double si_tol = 1e-9;
static double max_efficiency_error;
static double max_power_error;
static int failures;

static void check_near(const char *metric, double actual, double expected, double tolerance)
{
    if (!(fabs(actual - expected) <= tolerance)) {
        (void)fprintf(stderr, "%s: got %.15g, expected %.15g within %.3g\n", metric, actual,
                      expected, tolerance);
        failures++;
    }
}

static void test_reference_cases(void)
{
    const struct {
        double speed, power, expected_thrust, expected_efficiency;
    } cases[] = {
        {10.0, 576.0, 48.0, 5.0 / 6.0}, {10.0, 110.25, 10.5, 20.0 / 21.0}, {0.0, 16.0, 8.0, 0.0}};
    for (size_t i = 0; i < sizeof cases / sizeof cases[0]; i++) {
        PropellerResult result = {NAN, NAN, NAN};
        check_near("reference solve",
                   propeller_at_power(1.0, 1.0, cases[i].speed, cases[i].power, &result), 0.0, 0.0);
        check_near("reference thrust", result.thrust, cases[i].expected_thrust, si_tol);
        check_near("reference efficiency", result.efficiency, cases[i].expected_efficiency,
                   efficiency_tol);
    }
}

static void test_momentum_curve(void)
{
    const double density = 1.2, power = 576.0;
    const double speeds[] = {3.0, 10.0, 25.0}, areas[] = {0.3, 1.0, 3.0};
    for (size_t i = 0; i < sizeof speeds / sizeof speeds[0]; i++) {
        double speed = speeds[i], previous_efficiency = 0.0;
        for (size_t j = 0; j < sizeof areas / sizeof areas[0]; j++) {
            double area = areas[j];
            PropellerResult result = {NAN, NAN, NAN};
            check_near("sweep solve", propeller_at_power(density, area, speed, power, &result), 0.0,
                       0.0);
            double v_disc = speed + result.induced_speed;
            double load = result.thrust / (0.5 * density * area * speed * speed);
            double efficiency = 2.0 / (1.0 + sqrt(1.0 + load));
            check_near("closed-form efficiency", result.efficiency, efficiency, efficiency_tol);
            check_near("disc momentum", result.thrust,
                       2.0 * density * area * result.induced_speed * v_disc, si_tol);
            check_near("shaft power", result.thrust * v_disc, power, si_tol);
            check_near("larger disc raises efficiency", result.efficiency > previous_efficiency,
                       1.0, 0.0);
            previous_efficiency = result.efficiency;
            max_efficiency_error = fmax(max_efficiency_error, fabs(result.efficiency - efficiency));
            max_power_error = fmax(max_power_error, fabs(result.thrust * v_disc - power));
        }
    }
}

static void test_invalid_inputs(void)
{
    PropellerResult result;
    check_near("zero area", propeller_at_power(1.2, 0.0, 10.0, 576.0, &result), -1.0, 0.0);
    check_near("negative speed", propeller_at_power(1.2, 1.0, -1.0, 576.0, &result), -1.0, 0.0);
    check_near("non-finite power", propeller_at_power(1.2, 1.0, 10.0, NAN, &result), -1.0, 0.0);
    check_near("missing result", propeller_at_power(1.2, 1.0, 10.0, 576.0, NULL), -1.0, 0.0);
}

int main(void)
{
    test_reference_cases();
    test_momentum_curve();
    test_invalid_inputs();
    if (failures != 0) {
        return 1;
    }
    printf("propeller: 3 reference cases and 9 sweep points; max |delta efficiency| %.3g, "
           "max |delta power| %.3g W\n",
           max_efficiency_error, max_power_error);
    return 0;
}
