#include <math.h>
#include <stddef.h>

#include "rocket.h"

int rocket_start(const Rocket *r, RocketState *s)
{
    if (r->stages < 1 || r->stages > 2 || !(r->payload > 0.0) || !(r->exhaust > 0.0) ||
        !(r->flow > 0.0) || !(r->gravity >= 0.0) || !isfinite(r->exhaust) || !isfinite(r->flow) ||
        !isfinite(r->gravity)) {
        return -1;
    }
    double mass = r->payload;
    for (int k = 0; k < r->stages; k++) {
        if (!(r->tank[k] >= 0.0) || !(r->propellant[k] > 0.0)) {
            return -1;
        }
        mass += r->tank[k] + r->propellant[k];
    }
    if (!isfinite(mass)) {
        return -1;
    }
    *s = (RocketState){0, r->propellant[0], mass, 0.0, 0.0, 0.0};
    return 0;
}

/* RK4 over a stretch without a burnout. The mass is linear in time and the acceleration does not
 * depend on speed or height, so the four stages need it at the start, the middle and the end. */
static void burn(const Rocket *r, RocketState *s, double flow, double dt)
{
    double start = flow * r->exhaust / s->mass - r->gravity;
    double middle = flow * r->exhaust / (s->mass - 0.5 * flow * dt) - r->gravity;
    double end = flow * r->exhaust / (s->mass - flow * dt) - r->gravity;
    s->height += dt * s->speed + dt * dt / 6.0 * (start + 2.0 * middle);
    s->speed += dt / 6.0 * (start + 4.0 * middle + end);
    s->mass -= flow * dt;
    s->propellant -= flow * dt;
    s->time += dt;
}

void rocket_step(const Rocket *r, RocketState *s, double dt)
{
    while (s->stage < r->stages) {
        double left = s->propellant / r->flow;
        if (left > dt * (1.0 + 1e-9)) {
            burn(r, s, r->flow, dt);
            return;
        }
        /* The burnout lies in this step, or at its end up to rounding. */
        burn(r, s, r->flow, left);
        dt = fmax(0.0, dt - left);
        s->mass -= s->propellant + r->tank[s->stage == 0 ? 0 : 1];
        s->stage++;
        s->propellant = s->stage == 1 && r->stages == 2 ? r->propellant[1] : 0.0;
    }
    burn(r, s, 0.0, dt);
}

double rocket_ideal_speed(const Rocket *r)
{
    double mass = r->payload, speed = 0.0;
    for (int k = r->stages - 1; k >= 0; k--) {
        mass += r->tank[k];
        speed += r->exhaust * log((mass + r->propellant[k]) / mass);
        mass += r->propellant[k];
    }
    return speed;
}
