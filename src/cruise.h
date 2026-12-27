#ifndef LIFT_PILOT_CRUISE_H
#define LIFT_PILOT_CRUISE_H

/* Long-range cruise of a jet aircraft (handbook S34). SI units; weights in newtons. */
typedef struct {
    double area, cd0, k; /* wing area and drag polar C_D = cd0 + k C_L^2 */
    double consumption;  /* newtons of fuel per second and newton of thrust, 1/s */
    double speed;
    double cl; /* lift coefficient at the start */
} Cruiser;

typedef enum {
    CRUISE_CLIMB = 0, /* constant speed and lift coefficient: climbs as the fuel burns */
    CRUISE_LEVEL = 1  /* constant speed and height: the lift coefficient falls */
} CruiseMode;

typedef struct {
    double time, distance, weight, height;
} CruiseState;

/* Density and scale height of the isothermal atmosphere. */
#define CRUISE_DENSITY 1.225
#define CRUISE_SCALE_HEIGHT 7000.0

/* Start at the height where the weight needs the lift coefficient of the aircraft. Returns 0, or -1
 * when a parameter is not positive and finite. */
int cruise_start(const Cruiser *c, double weight, CruiseState *s);

/* One RK4 step of the fuel burned by the drag at that moment. */
void cruise_step(const Cruiser *c, CruiseMode mode, CruiseState *s, double dt);

/* Breguet's range of the cruise climb from weight w0 to w1. */
double cruise_range(const Cruiser *c, double w0, double w1);

/* The fuel (N) that takes an aircraft of the weight w1 without fuel over the distance. */
double cruise_fuel(const Cruiser *c, double w1, double distance);

#endif
