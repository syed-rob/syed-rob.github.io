// The board's circuit as a formula: how much it amplifies each frequency.
// The parts and equations are those of the Python model in the board project.
(root => {
  const PARTS = {
    rg: 5400, c2: 1e-6, r5: 330e3, r6: 100e3, r7: 1e3, c3: 470e-6, rNotch: 27e3, cNotch: 100e-9,
    r11: 2200, r12: 10e3, r13: 27e3, r14: 27e3, c7: 220e-9, c8: 100e-9, r15: 10e3, vr1: 48e3,
    c9: 10e-6, rBias: 50e3, r18: 4700, c10: 100e-9,
  };
  // Size of a s^2 + b s + c at angular frequency w, where s = jw.
  const size = (w, a, b, c) => Math.hypot(c - a * w * w, b * w);

  function gain(hz, changes = {}) {
    const p = { ...PARTS, ...changes }, w = 2 * Math.PI * hz;
    const highpass = t => size(w, 0, t, 0) / size(w, 0, t, 1);
    const w0 = 1 / (p.rNotch * p.cNotch), feedback = p.r12 / (p.r11 + p.r12);
    return (1 + 50e3 / p.rg)                                                          // U1 instrumentation amplifier
      * highpass(p.r5 * p.c2)                                                         // removes slow drift
      * size(w, 0, p.c3 * (p.r6 + p.r7), 1) / size(w, 0, p.c3 * p.r7, 1)              // U2B, 101 times
      * size(w, 1, 0, w0 * w0) / size(w, 1, 4 * (1 - feedback) * w0, w0 * w0)         // twin-T notch
      / size(w, p.r13 * p.r14 * p.c7 * p.c8, p.c8 * (p.r13 + p.r14), 1)               // 40 Hz low-pass
      * (1 + p.vr1 / p.r15)                                                           // U4B, set by the trimmer
      * highpass(p.rBias * p.c9)                                                      // into the Arduino
      / size(w, 0, p.r18 * p.c10, 1);
  }
  const notch = (rNotch = PARTS.rNotch) => 1 / (2 * Math.PI * rNotch * PARTS.cNotch);

  if (typeof module === 'object') module.exports = { gain, notch };
  else root.BoardMath = { gain, notch };
})(this);
