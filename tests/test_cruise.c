/* Breguet range (handbook S34): src/cruise.c integrates the fuel burned by the drag and is compared
 * with the closed forms worked out here. Every comparison is written so that NaN fails. */
#include <math.h>
#include <stdio.h>

#include "../src/cruise.h"

static int failures;

static void check_near(const char *what, double got, double want, double tolerance)
{
    if (!(fabs(got - want) <= tolerance)) {
        printf("FAIL %s: got %.12g, expected %.12g within %.3g\n", what, got, want, tolerance);
        failures++;
    }
}

static void check(const char *what, int ok)
{
    if (!ok) {
        printf("FAIL %s\n", what);
        failures++;
    }
}

/* The aircraft of page 10. */
static const Cruiser jet = {30.0, 0.02, 0.045, 2e-4, 200.0, 0.5};

/* Fly until the weight is at most w1; the state is then a little below it. */
static CruiseState fly(const Cruiser *c, CruiseMode mode, double w0, double w1)
{
    CruiseState s;
    check("start", cruise_start(c, w0, &s) == 0);
    for (int k = 0; k < 100000 && s.weight > w1; k++) {
        cruise_step(c, mode, &s, 60.0);
    }
    check("fuel burned", s.weight <= w1 && s.weight > 0.9 * w1);
    return s;
}

static double density(double height)
{
    return 1.225 * exp(-height / 7000.0);
}

static void test_cruise_climb(void)
{
    check_near("formula, page 10", cruise_range(&jet, 90e3, 63e3), 16e6 * log(10.0 / 7.0), 1e-3);
    int compared = 0;
    for (int k = 0; k < 9; k++) {
        Cruiser c = jet; /* k = 4 is the aircraft of page 10 */
        c.cl = 0.3 + 0.2 * (k % 3);
        c.speed = 150.0 + 50.0 * (k / 3);
        double ratio = c.cl / (c.cd0 + c.k * c.cl * c.cl);
        CruiseState start, s = fly(&c, CRUISE_CLIMB, 90e3, 63e3);
        check("start", cruise_start(&c, 90e3, &start) == 0);
        double want = c.speed / c.consumption * ratio * log(90e3 / s.weight);
        check_near("range", s.distance, want, 1e-9 * want);
        check_near("time", s.time * c.speed, s.distance, 1e-9 * want);
        check_near("height gained", s.height - start.height, 7000.0 * log(90e3 / s.weight),
                   7000.0 * 1e-9);
        double lift = 0.5 * density(s.height) * c.speed * c.speed * c.area * c.cl;
        check_near("lift equals weight", lift, s.weight, 1e-9 * s.weight);
        compared += isfinite(s.distance) != 0;
    }
    check("9 flights compared", compared == 9);
}

static double level_range(const Cruiser *c, double w0, double w1)
{
    double qs = w0 / c->cl, star = qs * sqrt(c->cd0 / c->k);
    return c->speed / c->consumption / sqrt(c->k * c->cd0) * (atan(w0 / star) - atan(w1 / star));
}

static void test_level_cruise(void)
{
    const double lift[] = {0.3, 0.5, 0.9};
    for (int k = 0; k < 3; k++) {
        Cruiser c = jet;
        c.cl = lift[k];
        CruiseState start, s = fly(&c, CRUISE_LEVEL, 90e3, 63e3);
        check("start", cruise_start(&c, 90e3, &start) == 0);
        double want = level_range(&c, 90e3, s.weight);
        check_near("level range", s.distance, want, 1e-9 * want);
        check_near("constant height", s.height, start.height, 1e-9);
    }
}

static void test_climb_goes_farther(void)
{
    Cruiser c = jet;
    c.cl = sqrt(c.cd0 / c.k); /* the best L/D */
    for (int k = 1; k <= 5; k++) {
        double w1 = 90e3 * (1.0 - 0.1 * k);
        CruiseState climb = fly(&c, CRUISE_CLIMB, 90e3, w1), level = fly(&c, CRUISE_LEVEL, 90e3, w1);
        /* Per newton of fuel, so that the last step does not matter. */
        double far = climb.distance / log(90e3 / climb.weight);
        double near = level.distance / log(90e3 / level.weight);
        check("cruise climb goes farther", far > near);
    }
}

static void test_fuel_plan(void)
{
    const double distances[] = {500e3, 3000e3, 8000e3};
    for (int k = 0; k < 3; k++) {
        double fuel = cruise_fuel(&jet, 60e3, distances[k]);
        CruiseState s;
        check("start", cruise_start(&jet, 60e3 + fuel, &s) == 0);
        /* 1000 steps to exactly the end of the route. */
        for (int step = 0; step < 1000; step++) {
            cruise_step(&jet, CRUISE_CLIMB, &s, distances[k] / jet.speed / 1000.0);
        }
        check_near("distance flown", s.distance, distances[k], 1e-9 * distances[k]);
        check_near("weight on arrival", s.weight, 60e3, 1e-9 * 60e3);
    }
}

static void test_invalid_cruises(void)
{
    CruiseState s;
    int accepted = cruise_start(&jet, 90e3, &s) == 0;
    Cruiser bad[4] = {jet, jet, jet, jet};
    bad[0].area = 0.0;
    bad[1].consumption = NAN;
    bad[2].speed = -200.0;
    bad[3].cl = INFINITY;
    /* A refusal counts only when the good aircraft is accepted. */
    for (int k = 0; k < 4; k++) {
        check("bad aircraft refused", accepted && cruise_start(&bad[k], 90e3, &s) == -1);
    }
    check("weightless aircraft refused", accepted && cruise_start(&jet, 0.0, &s) == -1);
}

int main(void)
{
    test_cruise_climb();
    test_level_cruise();
    test_climb_goes_farther();
    test_fuel_plan();
    test_invalid_cruises();
    printf("cruise: %d failure(s)\n", failures);
    return failures ? 1 : 0;
}
