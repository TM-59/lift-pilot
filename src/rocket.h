#ifndef LIFT_PILOT_ROCKET_H
#define LIFT_PILOT_ROCKET_H

/* Vertical flight of a rocket with one or two stages, no air (handbook S33). SI units. */
typedef struct {
    int stages;           /* 1 or 2 */
    double tank[2];       /* empty mass of each stage, the first one burns first */
    double propellant[2]; /* propellant of each stage */
    double payload;
    double exhaust; /* exhaust speed relative to the rocket */
    double flow;    /* propellant burned per second */
    double gravity; /* 0 for free space */
} Rocket;

typedef struct {
    int stage;         /* burning stage; equal to Rocket.stages after the last burnout */
    double propellant; /* left in the burning stage */
    double mass, speed, height, time;
} RocketState;

/* The rocket on the pad. Returns 0, or -1 when a mass, the exhaust speed or the flow is not
 * positive, gravity is negative, or the number of stages is not 1 or 2. */
int rocket_start(const Rocket *r, RocketState *s);

/* Advance by dt with RK4. A step that crosses a burnout is split there, and the tank drops. */
void rocket_step(const Rocket *r, RocketState *s, double dt);

/* Tsiolkovsky's formula summed over the stages, without gravity. */
double rocket_ideal_speed(const Rocket *r);

#endif
