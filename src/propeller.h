#ifndef LIFT_PILOT_PROPELLER_H
#define LIFT_PILOT_PROPELLER_H

typedef struct {
    double induced_speed; /* m/s, added at the disc */
    double thrust;        /* N */
    double efficiency;    /* useful propulsive power divided by shaft power */
} PropellerResult;

/* Axial actuator disc with SI inputs. Density, area and power must be positive.
 * Speed can be zero. Returns 0 on success and -1 if the inputs or result are invalid. */
int propeller_at_power(double density, double area, double speed, double power,
                       PropellerResult *result);

#endif
