#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <termios.h>
#include <time.h>
#include <unistd.h>

#include "airfoil.h"
#include "cruise.h"
#include "flight.h"
#include "gif.h"
#include "lifting.h"
#include "pitch.h"
#include "propeller.h"
#include "render.h"
#include "rocket.h"
#include "svg.h"

#define RUNWAY_X 4200.0
#define DT 0.02

static double deg(double d) { return d * 3.14159265358979 / 180.0; }

/* Phugoid demo: trimmed glide disturbed by +10% airspeed, written as CSV and SVG charts. */
static int headless(const char *dir)
{
    Aircraft a = glider_default();
    State s = {0.0, 3000.0, 0.0, 0.0, 0.0};
    trim_glide(&a, deg(4.0), &s);
    s.v *= 1.1;
    enum { N = 6000, STRIDE = 20, M = N / STRIDE };
    static float t[M], v[M], hh[M], xx[M];
    char path[512];
    (void)snprintf(path, sizeof path, "%s/run.csv", dir);
    FILE *csv = fopen(path, "w");
    if (!csv) {
        return 1;
    }
    (void)fprintf(csv, "t,x,h,v,gamma,alpha\n");
    for (int k = 0; k < N; k++) {
        if (k % STRIDE == 0) {
            int i = k / STRIDE;
            t[i] = (float)(k * DT);
            xx[i] = (float)s.x;
            hh[i] = (float)s.h;
            v[i] = (float)s.v;
            (void)fprintf(csv, "%.2f,%.1f,%.2f,%.3f,%.5f,%.5f\n", k * DT, s.x, s.h, s.v, s.gamma,
                          s.alpha);
        }
        flight_step(&a, &s, (FlightControl){.alpha_cmd = deg(4.0), .throttle = 0.0}, DT);
    }
    if (fclose(csv) != 0) {
        return 1;
    }

    (void)snprintf(path, sizeof path, "%s/speed.svg", dir);
    Series sp[] = {{"airspeed V [m/s]", v, "#1f77b4"}};
    if (svg_plot(path, &(Chart){"Phugoid: airspeed after a +10% disturbance", "t [s]", "V [m/s]"},
                 t, M, sp, 1)) {
        return 1;
    }
    (void)snprintf(path, sizeof path, "%s/track.svg", dir);
    Series tr[] = {{"altitude h [m]", hh, "#2ca02c"}};
    if (svg_plot(path, &(Chart){"Flight path (altitude vs distance)", "x [m]", "h [m]"}, xx, M, tr,
                 1)) {
        return 1;
    }

    enum { P = 60 };
    static float al[P], cl[P], cd[P], ld[P], cdx[P];
    for (int i = 0; i < P; i++) {
        double alpha = deg(-2.0) + i * (a.alpha_stall + deg(6.0) - deg(-2.0)) / (P - 1);
        al[i] = (float)(alpha * 180.0 / 3.14159265358979);
        cl[i] = (float)lift_coeff(&a, alpha);
        cd[i] = (float)drag_coeff(&a, alpha);
        cdx[i] = cd[i];
        ld[i] = cl[i] / cd[i];
    }
    (void)snprintf(path, sizeof path, "%s/polar.svg", dir);
    Series po[] = {{"CL", cl, "#d62728"}};
    if (svg_plot(path, &(Chart){"Drag polar (CL vs CD)", "CD", "CL"}, cdx, P, po, 1)) {
        return 1;
    }
    (void)snprintf(path, sizeof path, "%s/ld.svg", dir);
    Series lr[] = {{"L/D", ld, "#9467bd"}};
    if (svg_plot(path, &(Chart){"Lift-to-drag ratio vs angle of attack", "alpha [deg]", "L/D"}, al,
                 P, lr, 1)) {
        return 1;
    }
    printf("best L/D %.1f, trim V %.1f m/s\n", best_glide_ratio(&a), s.v);
    return 0;
}

/* Rigid-body pitch model: the angle of attack after a 1 degree nose-up elevator step from the 4
 * degree trim, for two centre-of-gravity positions (static margins), with the steady value the
 * moment balance predicts. */
static int pitch_chart(const char *path)
{
    enum { N = 501, SM = 2 };
    static float t[N], al[SM][N], steady[SM][N];
    double margins[SM] = {0.10, 0.30};
    for (int m = 0; m < SM; m++) {
        PitchAircraft p = pitch_default();
        p.static_margin = margins[m];
        PitchState s = {0.0, 1000.0, 0.0, 0.0, 0.0, 0.0};
        pitch_trim(&p, deg(4.0), &s);
        double elevator = pitch_trim_elevator(&p, deg(4.0)) - deg(1.0),
               target = pitch_trim_alpha(&p, elevator);
        for (int i = 0; i < N; i++) {
            if (i) {
                pitch_step(&p, &s, (PitchControl){.elevator = elevator, .throttle = 0.0}, 0.016);
            }
            t[i] = (float)(0.016 * i);
            al[m][i] = (float)(pitch_alpha(&s) * 180.0 / 3.14159265358979);
            steady[m][i] = (float)(target * 180.0 / 3.14159265358979);
        }
        PitchMode sp, ph;
        pitch_modes(&p, deg(4.0), (PitchModesOut){.short_period = &sp, .phugoid = &ph});
        printf("static margin %.2f: short period %.3f rad/s, damping %.3f; steady alpha %.3f deg\n",
               margins[m], sp.wn, sp.zeta, target * 180.0 / 3.14159265358979);
    }
    Series sr[] = {{"SM 0.10", al[0], "#1f77b4"},
                   {"steady, SM 0.10", steady[0], "#aec7e8"},
                   {"SM 0.30", al[1], "#2ca02c"},
                   {"steady, SM 0.30", steady[1], "#98df8a"}};
    return svg_plot(path,
                    &(Chart){"Short period: alpha after a 1 deg nose-up elevator step", "t [s]",
                             "alpha [deg]"},
                    t, N, sr, 4)
               ? 1
               : 0;
}

static int snapshot(void)
{
    Aircraft a = glider_default();
    State s = {0.0, 300.0, 0.0, 0.0, 0.0};
    trim_glide(&a, deg(4.0), &s);
    static char buf[RENDER_COLS * RENDER_ROWS * 4];
    if (!render_frame(&a, &s, RUNWAY_X, buf, sizeof buf)) {
        return 1;
    }
    (void)fputs(buf, stdout);
    return 0;
}

static int gif_colour(char c)
{
    if (c == '=') {
        return 2;
    }
    if (c == '>' || c == '/' || c == '\\') {
        return 3;
    }
    if (c == '_' || c == '|') {
        return 4;
    }
    return 1;
}

/* Scripted landing: a 4 degree glide from 100 m, with the runway placed where a dry run touches
 * down. */
static int gif_demo(const char *path)
{
    Aircraft a = glider_default();
    State s = {0.0, 100.0, 0.0, 0.0, 0.0};
    trim_glide(&a, deg(4.0), &s);
    State probe = s;
    Status st = FLYING;
    while (st == FLYING) {
        flight_step(&a, &probe, (FlightControl){.alpha_cmd = deg(4.0), .throttle = 0.0}, DT);
        st = check_touchdown(&probe);
    }
    double runway_x = probe.x - 100.0;

    unsigned char pal[GIF_COLOURS][3] = {
        {10, 14, 28}, {235, 235, 235}, {250, 200, 60}, {90, 200, 255}, {70, 150, 80}};
    static char buf[RENDER_COLS * RENDER_ROWS * 4];
    int w = RENDER_COLS * 6 * 3, h = RENDER_ROWS * 9 * 3;
    static unsigned char px[RENDER_COLS * 6 * 3 * RENDER_ROWS * 9 * 3];
    Gif *g = gif_open(path, w, h, pal, 6);
    if (!g) {
        return 1;
    }
    st = FLYING;
    for (int k = 0; st == FLYING; k++) {
        if (k % 50 == 0) {
            render_frame(&a, &s, runway_x, buf, sizeof buf);
            gif_draw_text(px, w, h, buf, 3, gif_colour);
            if (gif_frame(g, px, 0)) {
                return 1;
            }
        }
        flight_step(&a, &s, (FlightControl){.alpha_cmd = deg(4.0), .throttle = 0.0}, DT);
        st = check_touchdown(&s);
    }
    s.h = 0.0;
    render_frame(&a, &s, runway_x, buf, sizeof buf);
    gif_draw_text(px, w, h, buf, 3, gif_colour);
    if (gif_frame(g, px, 200) || gif_close(g)) {
        return 1;
    }
    printf("touchdown at x=%.0f m (runway %.0f..%.0f m)\n", s.x, runway_x, runway_x + 300.0);
    return 0;
}

static struct termios saved;
static void restore(void)
{
    tcsetattr(STDIN_FILENO, TCSANOW, &saved);
    (void)fputs("\033[?25h", stdout);
}

static int play(void)
{
    if (!isatty(STDIN_FILENO)) {
        (void)fputs("interactive mode needs a terminal; try --snapshot\n", stderr);
        return 1;
    }
    tcgetattr(STDIN_FILENO, &saved);
    struct termios raw = saved;
    raw.c_lflag &= ~((tcflag_t)ICANON | (tcflag_t)ECHO);
    raw.c_cc[VMIN] = 0;
    raw.c_cc[VTIME] = 0;
    tcsetattr(STDIN_FILENO, TCSANOW, &raw);
    if (atexit(restore) != 0) {
        restore();
        return 1;
    }
    (void)fputs("\033[2J\033[?25l", stdout);

    Aircraft a = glider_default();
    State s = {0.0, 400.0, 0.0, 0.0, 0.0};
    trim_glide(&a, deg(4.0), &s);
    double cmd = deg(4.0), throttle = 0.0;
    int paused = 0;
    Status st = FLYING;
    static char buf[RENDER_COLS * RENDER_ROWS * 4];
    struct timespec tick = {0, 40 * 1000000L};
    while (st == FLYING) {
        char c;
        while (read(STDIN_FILENO, &c, 1) == 1) {
            if (c == 'q') {
                return 0;
            }
            if (c == 'w') {
                cmd += deg(1.0);
            }
            if (c == 's') {
                cmd -= deg(1.0);
            }
            if (c == 'r') {
                throttle = fmin(1.0, throttle + 0.1);
            }
            if (c == 'f') {
                throttle = fmax(0.0, throttle - 0.1);
            }
            if (c == 'p') {
                paused = !paused;
            }
        }
        if (cmd > deg(20.0)) {
            cmd = deg(20.0);
        }
        if (cmd < deg(-10.0)) {
            cmd = deg(-10.0);
        }
        if (!paused) {
            for (int k = 0; k < 2 && st == FLYING; k++) {
                flight_step(&a, &s, (FlightControl){.alpha_cmd = cmd, .throttle = throttle}, DT);
                st = check_touchdown(&s);
            }
        }
        render_frame(&a, &s, RUNWAY_X, buf, sizeof buf);
        printf("\033[H%s", buf);
        printf("alt %5.0f m  V %5.1f m/s  alpha %4.1f deg  cmd %4.1f  thr %3.0f%%%s  \n", s.h, s.v,
               s.alpha * 57.2958, cmd * 57.2958, throttle * 100.0,
               s.alpha > a.alpha_stall ? "  STALL!" : "");
        puts("w/s pitch  r/f throttle  p pause  q quit    land softly on the === runway");
        (void)fflush(stdout);
        nanosleep(&tick, NULL);
    }
    int on_runway = s.x >= RUNWAY_X && s.x <= RUNWAY_X + 300.0;
    printf("\n%s at x=%.0f m (%s)\n", st == LANDED ? "Landed" : "Crashed", s.x,
           on_runway ? "on the runway" : "off the runway");
    return st == LANDED && on_runway ? 0 : 2;
}

#define TUNNEL_PANELS 40
#define TUNNEL_COLS 48
#define TUNNEL_ROWS 13

/* One frame of the wind tunnel: the section seen from the side (leading edge left, wind from the
 * left), its lift from airfoil_solve and the thin-airfoil value 2 pi (alpha + 2h). */
static void tunnel_frame(double alpha, double camber, const char *eol)
{
    AirfoilSpec spec = {TUNNEL_PANELS, alpha, camber};
    double gamma[TUNNEL_PANELS];
    if (airfoil_solve(spec, gamma) != 0) {
        return;
    }
    char rows[TUNNEL_ROWS][TUNNEL_COLS + 1];
    for (int r = 0; r < TUNNEL_ROWS; r++) {
        for (int c = 0; c < TUNNEL_COLS; c++) {
            rows[r][c] = r == TUNNEL_ROWS / 2 && c % 4 == 0 ? '-' : ' ';
        }
        rows[r][TUNNEL_COLS] = '\0';
    }
    const int lead = 8, chord = 32;
    for (int c = 0; c <= chord; c++) {
        double x = (double)c / chord;
        /* height of the camber line above the leading edge, nose up for positive alpha;
         * rows are drawn half as tall as columns are wide */
        double z = 4.0 * camber * x * (1.0 - x) * cos(alpha) - x * sin(alpha);
        int r = TUNNEL_ROWS / 2 - (int)lround(z * chord * 0.5);
        if (r >= 0 && r < TUNNEL_ROWS) {
            rows[r][lead + c] = '#';
        }
    }
    for (int r = 0; r < TUNNEL_ROWS; r++) {
        printf(" %s%s", rows[r], eol);
    }
    double cl = airfoil_lift_coeff(spec, gamma);
    printf("alpha %5.1f deg  camber %.2f  C_L %6.3f  2 pi (alpha + 2h) %6.3f  C_m,c/4 %6.3f%s",
           alpha * 57.2958, camber, cl, 2.0 * 3.14159265358979 * (alpha + 2.0 * camber),
           airfoil_moment_coeff(spec, gamma), eol);
}

/* Thin-airfoil theory (handbook S30): tilt a wing section in a wind tunnel and read its lift.
 * Without a terminal it prints the flat plate at 4 degrees and the cambered section at 0. */
static int tunnel(void)
{
    if (!isatty(STDIN_FILENO)) {
        tunnel_frame(deg(4.0), 0.0, "\n");
        tunnel_frame(0.0, 0.04, "\n");
        return 0;
    }
    tcgetattr(STDIN_FILENO, &saved);
    struct termios raw = saved;
    raw.c_lflag &= ~((tcflag_t)ICANON | (tcflag_t)ECHO);
    raw.c_cc[VMIN] = 0;
    raw.c_cc[VTIME] = 0;
    tcsetattr(STDIN_FILENO, TCSANOW, &raw);
    if (atexit(restore) != 0) {
        restore();
        return 1;
    }
    (void)fputs("\033[2J\033[?25l", stdout);
    int tenths = 40, camber = 0; /* angle in tenths of a degree, camber in hundredths */
    struct timespec tick = {0, 50 * 1000000L};
    for (;;) {
        char c;
        while (read(STDIN_FILENO, &c, 1) == 1) {
            if (c == 'q') {
                return 0;
            }
            if (c == 'w' && tenths < 120) {
                tenths += 5;
            }
            if (c == 's' && tenths > -120) {
                tenths -= 5;
            }
            if (c == 'c') {
                camber = (camber + 2) % 6;
            }
        }
        (void)fputs("\033[H", stdout);
        tunnel_frame(deg(tenths / 10.0), camber / 100.0, "\033[K\n");
        puts("w/s tilt the wing  c camber 0 / 0.02 / 0.04  q quit   (inviscid: no stall)\033[K");
        (void)fflush(stdout);
        nanosleep(&tick, NULL);
    }
}

#define WING_COLS 61
#define WING_TERMS 20

/* One frame of the wing view: the planform from above (span across, chord down, scaled to the
 * root chord of a rectangular wing of the same area) and its lift, induced drag and e. */
static void wing_frame(WingSpec spec, const char *name, const char *eol)
{
    double a[WING_TERMS];
    if (lifting_solve(spec, a) != 0) {
        return;
    }
    WingCoeffs c = lifting_coeffs(spec, a);
    double rows = 24.0 / spec.aspect; /* rows for the chord 1 / A of the rectangular wing x 24 */
    for (int r = 0; r < 12; r++) {
        char line[WING_COLS + 1];
        for (int k = 0; k < WING_COLS; k++) {
            double y = (double)k / (WING_COLS - 1) - 0.5;
            double ch = lifting_chord(spec, acos(-2.0 * y));
            line[k] = (double)r < ch * spec.aspect * rows ? '#' : ' ';
        }
        line[WING_COLS] = '\0';
        printf(" %s%s", line, eol);
    }
    printf("%s wing, aspect ratio %.0f, alpha %.1f deg%s", name, spec.aspect, spec.alpha * 57.2958,
           eol);
    printf("C_L %.4f   C_Di %.5f   C_L^2/(pi A) %.5f   e %.4f%s", c.cl, c.cdi,
           c.cl * c.cl / (3.14159265358979 * spec.aspect), c.e, eol);
}

/* Prandtl's lifting line (handbook S31): change the aspect ratio and the planform and read the
 * induced drag. Without a terminal it prints the elliptic and the rectangular wing at A = 6. */
static int wing_view(void)
{
    static const double tapers[] = {-1.0, 1.0, 0.5, 0.35};
    static const char *const names[] = {"elliptic", "rectangular", "0.5-tapered", "0.35-tapered"};
    if (!isatty(STDIN_FILENO)) {
        wing_frame((WingSpec){WING_TERMS, 6.0, -1.0, deg(4.0)}, names[0], "\n");
        wing_frame((WingSpec){WING_TERMS, 6.0, 1.0, deg(4.0)}, names[1], "\n");
        return 0;
    }
    tcgetattr(STDIN_FILENO, &saved);
    struct termios raw = saved;
    raw.c_lflag &= ~((tcflag_t)ICANON | (tcflag_t)ECHO);
    raw.c_cc[VMIN] = 0;
    raw.c_cc[VTIME] = 0;
    tcsetattr(STDIN_FILENO, TCSANOW, &raw);
    if (atexit(restore) != 0) {
        restore();
        return 1;
    }
    (void)fputs("\033[2J\033[?25l", stdout);
    int aspect = 6, shape = 0, tenths = 40;
    struct timespec tick = {0, 50 * 1000000L};
    for (;;) {
        char c;
        while (read(STDIN_FILENO, &c, 1) == 1) {
            if (c == 'q') {
                return 0;
            }
            if (c == 'w' && aspect < 20) {
                aspect++;
            }
            if (c == 's' && aspect > 3) {
                aspect--;
            }
            if (c == 't') {
                shape = (shape + 1) % 4;
            }
            if (c == 'a' && tenths < 100) {
                tenths += 5;
            }
            if (c == 'z' && tenths > -50) {
                tenths -= 5;
            }
        }
        (void)fputs("\033[H", stdout);
        wing_frame((WingSpec){WING_TERMS, aspect, tapers[shape], deg(tenths / 10.0)}, names[shape],
                   "\033[K\n");
        puts("w/s aspect ratio  t planform  a/z angle  q quit   (inviscid: no stall)\033[K");
        (void)fflush(stdout);
        nanosleep(&tick, NULL);
    }
}

/* Compare the same aircraft and shaft power with three swept disc areas. */
static int propeller_lab(void)
{
    const double speed = 10.0, power = 576.0, density = 1.2;
    const double drag = 48.0, weight = 90.0 * 9.81, step_seconds = 5.0;
    static const double diameters[] = {0.70, 1.10, 1.80};
    const double pi = 3.14159265358979323846;
    double altitude = 100.0, climb_rate = 0.0;
    int selected = 2;

    printf("Propeller lab | %.0f W, %.0f m/s, %.0f N drag\n", power, speed, drag);
    puts("1/2/3 select diameter, c advance 5 seconds, q quit. Press Enter after each command.");
    for (;;) {
        double diameter = diameters[selected - 1];
        double area = pi * diameter * diameter * 0.25;
        PropellerResult propeller;
        if (propeller_at_power(density, area, speed, power, &propeller) != 0) {
            (void)fputs("Propeller lab could not solve the disc.\n", stderr);
            return 1;
        }
        climb_rate = (propeller.thrust - drag) * speed / weight;
        printf("Diameter %.2f m | thrust %.2f N | efficiency %.2f%% | vertical speed %+.3f m/s | "
               "altitude %.2f m\n",
               diameter, propeller.thrust, 100.0 * propeller.efficiency, climb_rate, altitude);
        (void)fflush(stdout);

        char input[16];
        if (fgets(input, sizeof input, stdin) == NULL || input[0] == 'q') {
            return 0;
        }
        if (input[0] >= '1' && input[0] <= '3') {
            selected = input[0] - '0';
        } else if (input[0] == 'c') {
            altitude = fmax(0.0, altitude + climb_rate * step_seconds);
        }
    }
}

#define ROCKET_ROWS 16
#define ROCKET_TOP 4000.0 /* metres shown; the view stops before the faster rocket gets there */
#define ROCKET_END 8.0

/* The toy rocket of handbook page 9: 0.1 kg payload, 0.1 kg of tanks, 0.2 kg of propellant. With
 * two stages the first one gets the given share (in percent) of the tanks and the propellant. */
static Rocket toy_rocket(int stages, int percent)
{
    double first = stages == 2 ? percent / 100.0 : 1.0;
    return (Rocket){stages,
                    {0.1 * first, 0.1 * (1.0 - first)},
                    {0.2 * first, 0.2 * (1.0 - first)},
                    0.1,
                    800.0,
                    0.05,
                    9.81};
}

/* One frame of the rocket view: both rockets above the ground, then their state and the formula. */
static void rocket_frame(const Rocket *r, const RocketState *s, int percent, const char *eol)
{
    for (int row = ROCKET_ROWS - 1; row >= 0; row--) {
        char line[41];
        memset(line, ' ', sizeof line - 1);
        line[sizeof line - 1] = '\0';
        for (int k = 0; k < 2; k++) {
            int at = (int)(s[k].height / ROCKET_TOP * ROCKET_ROWS);
            int column = 10 + 18 * k;
            if (row == at) {
                line[column] = (char)(s[k].stage == 0 && r[k].stages == 2 ? 'A' : '^');
            } else if (row == at - 1 && s[k].stage < r[k].stages && s[k].time > 0.0) {
                line[column] = '*';
            }
        }
        printf("%5.0f m |%s%s", ROCKET_TOP * row / ROCKET_ROWS, line, eol);
    }
    printf("        +----- one stage ------- two stages ---%s", eol);
    printf("t %.2f s   first stage: %d %% of the tanks and the propellant%s", s[0].time, percent,
           eol);
    for (int k = 0; k < 2; k++) {
        printf("%s  mass %.3f kg   speed %6.1f m/s   height %6.0f m   v_e ln(m0/mf) %.1f m/s%s",
               k == 0 ? "one stage " : "two stages", s[k].mass, s[k].speed, s[k].height,
               rocket_ideal_speed(&r[k]), eol);
    }
}

/* Two toy rockets of the same mass, propellant and thrust, one with a second stage (handbook S33).
 * Without a terminal it prints the pad and the burnout. */
static int rocket_view(void)
{
    int percent = 50;
    Rocket r[2] = {toy_rocket(1, percent), toy_rocket(2, percent)};
    RocketState s[2];
    if (rocket_start(&r[0], &s[0]) != 0 || rocket_start(&r[1], &s[1]) != 0) {
        return 1;
    }
    if (!isatty(STDIN_FILENO)) {
        rocket_frame(r, s, percent, "\n");
        for (int step = 0; step < 400; step++) {
            rocket_step(&r[0], &s[0], 0.01);
            rocket_step(&r[1], &s[1], 0.01);
        }
        rocket_frame(r, s, percent, "\n");
        return 0;
    }
    tcgetattr(STDIN_FILENO, &saved);
    struct termios raw = saved;
    raw.c_lflag &= ~((tcflag_t)ICANON | (tcflag_t)ECHO);
    raw.c_cc[VMIN] = 0;
    raw.c_cc[VTIME] = 0;
    tcsetattr(STDIN_FILENO, TCSANOW, &raw);
    if (atexit(restore) != 0) {
        restore();
        return 1;
    }
    (void)fputs("\033[2J\033[?25l", stdout);
    int flying = 0;
    struct timespec tick = {0, 50 * 1000000L};
    for (;;) {
        char c;
        int again = 0;
        while (read(STDIN_FILENO, &c, 1) == 1) {
            if (c == 'q') {
                return 0;
            }
            if (c == ' ') {
                again = s[0].time > 0.0;
                flying = 1;
            }
            if ((c == 'w' && percent < 90) || (c == 's' && percent > 10)) {
                percent += c == 'w' ? 5 : -5;
                again = 1;
                flying = 0;
            }
        }
        if (again) {
            r[1] = toy_rocket(2, percent);
            if (rocket_start(&r[0], &s[0]) != 0 || rocket_start(&r[1], &s[1]) != 0) {
                return 1;
            }
        }
        for (int step = 0; step < 5 && flying && s[0].time < ROCKET_END - 0.005; step++) {
            rocket_step(&r[0], &s[0], 0.01);
            rocket_step(&r[1], &s[1], 0.01);
        }
        (void)fputs("\033[H", stdout);
        rocket_frame(r, s, percent, "\033[K\n");
        puts("space launch  w/s bigger / smaller first stage  q quit   (no air drag)\033[K");
        (void)fflush(stdout);
        nanosleep(&tick, NULL);
    }
}

#define RANGE_COLS 60
#define RANGE_ROWS 8
#define RANGE_EMPTY 60e3 /* weight without fuel, N */

/* The ferry flight: the plan, the flight so far and its heights along the route. */
typedef struct {
    int route_km, fuel_kn;
    int flying, landed; /* landed: 1 at the destination, -1 out of fuel */
    double height[RANGE_COLS];
    CruiseState state;
} FerryPlan;

/* The jet of handbook page 10. */
static const Cruiser ferry_jet = {30.0, 0.02, 0.045, 2e-4, 200.0, 0.5};

static int ferry_reset(FerryPlan *p)
{
    p->flying = 0;
    p->landed = 0;
    memset(p->height, 0, sizeof p->height);
    return cruise_start(&ferry_jet, RANGE_EMPTY + 1e3 * p->fuel_kn, &p->state);
}

/* One minute of flight, shortened at the destination. */
static void ferry_minute(FerryPlan *p)
{
    double left = 1e3 * p->route_km - p->state.distance;
    int column = (int)(p->state.distance / (1e3 * p->route_km) * RANGE_COLS);
    if (column < RANGE_COLS) {
        p->height[column] = p->state.height;
    }
    cruise_step(&ferry_jet, CRUISE_CLIMB, &p->state, fmin(60.0, left / ferry_jet.speed));
    if (p->state.weight < RANGE_EMPTY) {
        p->landed = -1;
    } else if (left <= 60.0 * ferry_jet.speed) {
        p->landed = 1;
    }
}

/* One frame of the range view: the height along the route, then the plan and how it went. */
static void ferry_frame(const FerryPlan *p, const char *eol)
{
    for (int row = RANGE_ROWS - 1; row >= 0; row--) {
        char line[RANGE_COLS + 1];
        double height = 6000.0 + 1000.0 * row;
        for (int k = 0; k < RANGE_COLS; k++) {
            line[k] = p->height[k] >= height && p->height[k] < height + 1000.0 ? '#' : ' ';
        }
        line[RANGE_COLS] = '\0';
        printf("%6.0f m |%s|%s", height, line, eol);
    }
    printf("route %d km, fuel %d kN on an aircraft of 60 kN, L/D 16, 720 km/h%s", p->route_km,
           p->fuel_kn, eol);
    printf("flown %5.0f km in %4.1f h, fuel left %5.1f kN, height %5.0f m%s",
           p->state.distance / 1e3, p->state.time / 3600.0,
           fmax(0.0, (p->state.weight - RANGE_EMPTY) / 1e3), p->state.height, eol);
    if (p->landed == 0) {
        printf("%s%s", p->flying ? "on the way" : "ready", eol);
        return;
    }
    printf("%s Breguet asks for %.1f kN; this fuel reaches %.0f km%s",
           p->landed > 0 ? "Arrived." : "The tanks ran dry on the way.",
           cruise_fuel(&ferry_jet, RANGE_EMPTY, 1e3 * p->route_km) / 1e3,
           cruise_range(&ferry_jet, RANGE_EMPTY + 1e3 * p->fuel_kn, RANGE_EMPTY) / 1e3, eol);
}

/* Fuel for a long ferry flight (handbook S34). Without a terminal it flies 5000 km with 20 kN,
 * which is too little, and with 23 kN. */
static int range_view(void)
{
    FerryPlan p = {.route_km = 5000, .fuel_kn = 20};
    if (ferry_reset(&p) != 0) {
        return 1;
    }
    if (!isatty(STDIN_FILENO)) {
        for (; p.fuel_kn <= 23; p.fuel_kn += 3) {
            if (ferry_reset(&p) != 0) {
                return 1;
            }
            while (p.landed == 0) {
                ferry_minute(&p);
            }
            ferry_frame(&p, "\n");
        }
        return 0;
    }
    tcgetattr(STDIN_FILENO, &saved);
    struct termios raw = saved;
    raw.c_lflag &= ~((tcflag_t)ICANON | (tcflag_t)ECHO);
    raw.c_cc[VMIN] = 0;
    raw.c_cc[VTIME] = 0;
    tcsetattr(STDIN_FILENO, TCSANOW, &raw);
    if (atexit(restore) != 0) {
        restore();
        return 1;
    }
    (void)fputs("\033[2J\033[?25l", stdout);
    struct timespec tick = {0, 50 * 1000000L};
    for (;;) {
        char c;
        int again = 0, launch = 0;
        while (read(STDIN_FILENO, &c, 1) == 1) {
            if (c == 'q') {
                return 0;
            }
            if (c == ' ') {
                launch = 1;
            }
            if ((c == 'w' && p.fuel_kn < 60) || (c == 's' && p.fuel_kn > 2)) {
                p.fuel_kn += c == 'w' ? 1 : -1;
                again = 1;
            }
            if ((c == 'd' && p.route_km < 9000) || (c == 'a' && p.route_km > 1000)) {
                p.route_km += c == 'd' ? 500 : -500;
                again = 1;
            }
        }
        if ((again || launch) && ferry_reset(&p) != 0) {
            return 1;
        }
        p.flying = p.flying || launch;
        for (int minute = 0; minute < 4 && p.flying && p.landed == 0; minute++) {
            ferry_minute(&p);
        }
        (void)fputs("\033[H", stdout);
        ferry_frame(&p, "\033[K\n");
        puts("w/s fuel  a/d route  space take off  q quit   (cruise only, no reserves)\033[K");
        (void)fflush(stdout);
        nanosleep(&tick, NULL);
    }
}

int main(int argc, char **argv)
{
    if (argc > 1 && strcmp(argv[1], "--headless") == 0) {
        return headless(argc > 2 ? argv[2] : ".");
    }
    if (argc > 1 && strcmp(argv[1], "--snapshot") == 0) {
        return snapshot();
    }
    if (argc > 1 && strcmp(argv[1], "--pitch") == 0) {
        return pitch_chart(argc > 2 ? argv[2] : "pitch.svg");
    }
    if (argc > 1 && strcmp(argv[1], "--wing") == 0) {
        return wing_view();
    }
    if (argc > 1 && strcmp(argv[1], "--range") == 0) {
        return range_view();
    }
    if (argc > 1 && strcmp(argv[1], "--rocket") == 0) {
        return rocket_view();
    }
    if (argc > 1 && strcmp(argv[1], "--propeller") == 0) {
        return propeller_lab();
    }
    if (argc > 1 && strcmp(argv[1], "--tunnel") == 0) {
        return tunnel();
    }
    if (argc > 1 && strcmp(argv[1], "--gif") == 0) {
        return gif_demo(argc > 2 ? argv[2] : "demo.gif");
    }
    return play();
}
