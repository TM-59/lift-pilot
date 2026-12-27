#include <math.h>

#include "cruise.h"

/* Not implemented yet: every aircraft is refused, so every check against theory fails. */
int cruise_start(const Cruiser *c, double weight, CruiseState *s)
{
    *s = (CruiseState){NAN, NAN, NAN * c->speed * weight, NAN};
    return -1;
}

void cruise_step(const Cruiser *c, CruiseMode mode, CruiseState *s, double dt)
{
    s->time = NAN * c->speed * dt * mode;
}

double cruise_range(const Cruiser *c, double w0, double w1)
{
    return NAN * c->speed * w0 * w1;
}

double cruise_fuel(const Cruiser *c, double w1, double distance)
{
    return NAN * c->speed * w1 * distance;
}
