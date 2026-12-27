#include <math.h>
#include <stddef.h>

#include "propeller.h"

int propeller_at_power(double density, double area, double speed, double power,
                       PropellerResult *result)
{
    if (result == NULL || !isfinite(density) || !isfinite(area) || !isfinite(speed) ||
        !isfinite(power) || density <= 0.0 || area <= 0.0 || speed < 0.0 || power <= 0.0) {
        return -1;
    }

    double reduced_power = (0.5 * power / density) / area;
    if (!isfinite(reduced_power) || reduced_power <= 0.0) {
        return -1;
    }

    /* Each upper bound omits one positive term of the axial power equation. */
    double lo = 0.0, hi = cbrt(reduced_power);
    if (speed > 0.0) {
        hi = fmin(hi, reduced_power / speed / speed);
    }
    for (int step = 0; step < 64; step++) {
        double mid = lo + (hi - lo) * 0.5;
        double disc_speed = speed + mid;
        if (mid > reduced_power / disc_speed / disc_speed) {
            hi = mid;
        } else {
            lo = mid;
        }
    }

    double induced = lo + (hi - lo) * 0.5;
    double disc_speed = speed + induced;
    double thrust = power / disc_speed;
    if (induced <= 0.0 || !isfinite(thrust) || thrust <= 0.0) {
        return -1;
    }

    *result = (PropellerResult){induced, thrust, speed / disc_speed};
    return 0;
}
