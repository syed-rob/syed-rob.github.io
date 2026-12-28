/* The signal-processing half of the spectrum demo, compiled to WebAssembly.
 *
 * Same steps as the EEG board's Python code: notch out 60 Hz mains hum,
 * window the last two seconds, then take an FFT. No C library is linked,
 * so sine and cosine are computed here too.
 *
 * Build: sh wasm/build.sh
 */
#define N 512                 /* samples per window; must be a power of two */
#define PI 3.14159265358979323846

static double samples[N];     /* JavaScript writes the signal here */
static double re[N], im[N];
static double power[N / 2];   /* JavaScript reads the spectrum here */

double *samples_ptr(void) { return samples; }
double *power_ptr(void)   { return power; }
int     window_size(void) { return N; }

/* Taylor series, after folding x into [-pi, pi]. */
static double sine(double x) {
    while (x >  PI) x -= 2 * PI;
    while (x < -PI) x += 2 * PI;
    double term = x, sum = x;
    for (int k = 1; k < 12; k++) {
        term *= -x * x / ((2 * k) * (2 * k + 1));
        sum += term;
    }
    return sum;
}
static double cosine(double x) { return sine(x + PI / 2); }

/* Second-order notch filter, applied in place: removes one frequency. */
void notch(double fs, double f0, double q) {
    double w = 2 * PI * f0 / fs, alpha = sine(w) / (2 * q), c = cosine(w);
    double a0 = 1 + alpha, a1 = -2 * c, a2 = 1 - alpha;
    double x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (int i = 0; i < N; i++) {
        double x = samples[i];
        double y = (x - 2 * c * x1 + x2 - a1 * y1 - a2 * y2) / a0;
        x2 = x1; x1 = x;
        y2 = y1; y1 = y;
        samples[i] = y;
    }
}

/* Radix-2 FFT, in place on re[] and im[]. */
static void fft(void) {
    /* 1. Put the samples in bit-reversed order. */
    for (int i = 1, j = 0; i < N; i++) {
        int bit = N >> 1;
        for (; j & bit; bit >>= 1) j ^= bit;
        j ^= bit;
        if (i < j) {
            double t = re[i]; re[i] = re[j]; re[j] = t;
            t = im[i]; im[i] = im[j]; im[j] = t;
        }
    }
    /* 2. Merge pairs, then fours, then eights... up to N. */
    for (int len = 2; len <= N; len <<= 1) {
        double angle = -2 * PI / len;
        for (int k = 0; k < len / 2; k++) {
            double wr = cosine(angle * k), wi = sine(angle * k);
            for (int i = k; i < N; i += len) {
                int j = i + len / 2;
                double tr = re[j] * wr - im[j] * wi;
                double ti = re[j] * wi + im[j] * wr;
                re[j] = re[i] - tr; im[j] = im[i] - ti;
                re[i] += tr;        im[i] += ti;
            }
        }
    }
}

/* Hann window + FFT + squared magnitude. Bin k is k * fs / N Hz.
 * Scaled so a sine wave of amplitude A gives a peak of A * A. */
void spectrum(void) {
    for (int i = 0; i < N; i++) {
        double hann = 0.5 - 0.5 * cosine(2 * PI * i / (N - 1));
        re[i] = samples[i] * hann;
        im[i] = 0;
    }
    fft();
    for (int k = 0; k < N / 2; k++)
        power[k] = (re[k] * re[k] + im[k] * im[k]) * 16.0 / ((double)N * N);
}
