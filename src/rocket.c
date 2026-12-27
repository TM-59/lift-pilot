#include <math.h>
#include <stddef.h>

#include "rocket.h"

/* Not implemented yet: every rocket is refused, so every check against theory fails. */
int rocket_start(const Rocket *r, RocketState *s)
{
    (void)r;
    *s = (RocketState){0, NAN, NAN, NAN, NAN, NAN};
    return -1;
}

void rocket_step(const Rocket *r, RocketState *s, double dt)
{
    (void)r;
    s->time = NAN * dt;
}

double rocket_ideal_speed(const Rocket *r)
{
    return NAN * r->exhaust;
}
