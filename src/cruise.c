#include <math.h>

#include "cruise.h"

static double lift_to_drag(const Cruiser *c) { return c->cl / (c->cd0 + c->k * c->cl * c->cl); }

/* The height at which the weight needs the lift coefficient c->cl. */
static double height_for(const Cruiser *c, double weight)
{
    double density = 2.0 * weight / (c->speed * c->speed * c->area * c->cl);
    return -CRUISE_SCALE_HEIGHT * log(density / CRUISE_DENSITY);
}

/* Drag of the aircraft at a weight reached within the step from the state s: at the lift
 * coefficient c->cl in the climb, at the one the height of the state asks for in level flight. */
static double drag(const Cruiser *c, CruiseMode mode, const CruiseState *s, double weight)
{
    double lift_area = weight / c->cl; /* dynamic pressure times wing area */
    double cl = c->cl;
    if (mode == CRUISE_LEVEL) {
        lift_area = 0.5 * CRUISE_DENSITY * exp(-s->height / CRUISE_SCALE_HEIGHT) * c->speed *
                    c->speed * c->area;
        cl = weight / lift_area;
    }
    return lift_area * (c->cd0 + c->k * cl * cl);
}

int cruise_start(const Cruiser *c, double weight, CruiseState *s)
{
    const double values[] = {c->area, c->cd0, c->k, c->consumption, c->speed, c->cl, weight};
    for (int i = 0; i < 7; i++) {
        if (!(values[i] > 0.0) || !isfinite(values[i])) {
            return -1;
        }
    }
    *s = (CruiseState){0.0, 0.0, weight, height_for(c, weight)};
    return 0;
}

void cruise_step(const Cruiser *c, CruiseMode mode, CruiseState *s, double dt)
{
    double burn = -c->consumption * dt;
    double k1 = burn * drag(c, mode, s, s->weight);
    double k2 = burn * drag(c, mode, s, s->weight + 0.5 * k1);
    double k3 = burn * drag(c, mode, s, s->weight + 0.5 * k2);
    double k4 = burn * drag(c, mode, s, s->weight + k3);
    s->weight += (k1 + 2.0 * k2 + 2.0 * k3 + k4) / 6.0;
    s->distance += c->speed * dt;
    s->time += dt;
    if (mode == CRUISE_CLIMB) {
        s->height = height_for(c, s->weight);
    }
}

double cruise_range(const Cruiser *c, double w0, double w1)
{
    return c->speed / c->consumption * lift_to_drag(c) * log(w0 / w1);
}

double cruise_fuel(const Cruiser *c, double w1, double distance)
{
    return w1 * expm1(distance * c->consumption / (c->speed * lift_to_drag(c)));
}
