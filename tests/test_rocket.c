/* The rocket equation (handbook S33): src/rocket.c integrates the equation of motion and is
 * compared with v_e ln(m0 / mf) worked out here. Every comparison is written so that NaN fails. */
#include <math.h>
#include <stdio.h>

#include "../src/rocket.h"

static int failures;
static double worst;

static void check_near(const char *what, double got, double want, double tolerance)
{
    worst = fmax(worst, fabs(got / want - 1.0));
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

/* The toy rocket of page 9: a first stage with the given share of the tank and propellant mass; the
 * share 1 is the single-stage rocket. */
static Rocket toy(double share)
{
    Rocket r = {share < 1.0 ? 2 : 1, {0.1, 0.0}, {0.2, 0.0}, 0.1, 800.0, 0.05, 0.0};
    if (share < 1.0) {
        r.tank[0] = 0.1 * share;
        r.tank[1] = 0.1 * (1.0 - share);
        r.propellant[0] = 0.2 * share;
        r.propellant[1] = 0.2 * (1.0 - share);
    }
    return r;
}

/* Fly to the last burnout with the given number of steps per stage. */
static RocketState burn_out(const Rocket *r, int steps)
{
    RocketState s;
    check("start", rocket_start(r, &s) == 0);
    for (int stage = 0; stage < r->stages; stage++) {
        for (int k = 0; k < steps; k++) {
            rocket_step(r, &s, r->propellant[stage] / r->flow / steps);
        }
    }
    return s;
}

static void test_burnout_speed(void)
{
    Rocket one = toy(1.0), two = toy(0.5);
    check_near("one stage", burn_out(&one, 1000).speed, 800.0 * log(2.0), 1e-9 * 554.518);
    check_near("two stages", burn_out(&two, 1000).speed, 800.0 * (log(4.0 / 3.0) + log(5.0 / 3.0)),
               1e-9 * 638.806);
    check_near("formula, two stages", rocket_ideal_speed(&two),
               800.0 * (log(4.0 / 3.0) + log(5.0 / 3.0)), 1e-9 * 638.806);
    const double ratios[] = {1.5, 3.0, 10.0}, flows[] = {0.01, 0.5, 20.0};
    const double exhausts[] = {600.0, 2500.0, 4400.0};
    int compared = 0;
    for (int k = 0; k < 27; k++) {
        double ratio = ratios[k % 3], exhaust = exhausts[k / 9];
        Rocket r = {1, {0.6, 0.0}, {ratio - 1.0, 0.0}, 0.4, exhaust, flows[k / 3 % 3], 0.0};
        RocketState s = burn_out(&r, 1000);
        double want = exhaust * log(ratio);
        check_near("sweep", s.speed, want, 1e-9 * want);
        check_near("sweep, final mass", s.mass, 0.4, 1e-12); /* the spent tank has dropped */
        compared += isfinite(s.speed);
    }
    check("27 burns compared", compared == 27);
}

static void test_gravity_loss(void)
{
    for (int stages = 1; stages <= 2; stages++) {
        Rocket r = toy(stages == 1 ? 1.0 : 0.5);
        r.gravity = 9.81;
        double ideal = stages == 1 ? 800.0 * log(2.0) : 800.0 * log(20.0 / 9.0);
        RocketState s = burn_out(&r, 1000);
        check_near("vertical burn", s.speed, ideal - 9.81 * 4.0, 1e-9 * ideal);
        if (stages == 1) {
            /* The integral of v_e ln(m0 / (m0 - flow t)) - g t up to m0 / mf = 2. */
            double height = 800.0 * 4.0 * (1.0 - log(2.0)) - 0.5 * 9.81 * 16.0;
            check_near("height at burnout", s.height, height, 1e-9 * height);
        }
    }
}

static void test_best_split(void)
{
    double best = 0.0, best_share = 0.0;
    for (int k = 1; k < 98; k++) {
        double share = k / 99.0; /* 66 / 99 is 2 / 3 */
        Rocket r = toy(share);
        double speed = burn_out(&r, 200).speed;
        if (speed > best) {
            best = speed;
            best_share = share;
        }
    }
    check_near("best first-stage share", best_share, 2.0 / 3.0, 1e-12);
    check_near("mass above the first stage", 0.4 - 0.3 * best_share, sqrt(0.4 * 0.1), 1e-12);
}

static void test_coarse_steps_split_at_burnout(void)
{
    Rocket r = toy(0.5);
    RocketState s;
    check("start", rocket_start(&r, &s) == 0);
    for (int k = 0; k < 40; k++) {
        rocket_step(&r, &s, 0.103); /* 2 s a stage: no step ends at a burnout */
    }
    check("both stages burned", s.stage == 2 && s.propellant == 0.0);
    check_near("payload left", s.mass, 0.1, 1e-12);
    check_near("speed on coarse steps", s.speed, 638.806, 0.005 * 638.806);
    check_near("time", s.time, 40 * 0.103, 1e-12);
}

static void test_invalid_rockets(void)
{
    RocketState s;
    Rocket good = toy(1.0);
    int accepted = rocket_start(&good, &s) == 0;
    Rocket bad[6];
    for (int k = 0; k < 6; k++) {
        bad[k] = good;
    }
    bad[0].stages = 3;
    bad[1].tank[0] = -0.1;
    bad[2].propellant[0] = 0.0;
    bad[3].payload = NAN;
    bad[4].flow = 0.0;
    bad[5].gravity = -9.81;
    for (int k = 0; k < 6; k++) {
        /* A refusal counts only when the good rocket is accepted. */
        check("bad rocket refused", accepted && rocket_start(&bad[k], &s) == -1);
    }
}

int main(void)
{
    test_burnout_speed();
    test_gravity_loss();
    test_best_split();
    test_coarse_steps_split_at_burnout();
    test_invalid_rockets();
    printf("rocket: %d failure(s)\n", failures);
    return failures ? 1 : 0;
}
