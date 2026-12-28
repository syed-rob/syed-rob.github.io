// The EEG decoder's prediction step, ported from my NumPy code (eeg_bci/decoder.py).
// Training happened in Python; this only applies the trained numbers.
//
//   1. filter   mix 64 electrodes into 4 signals (Common Spatial Patterns)
//   2. features how strong each signal is: log of its share of the variance
//   3. score    weighted sum of the 4 features (LDA); above 0 means "right"
//   4. p        turn the score into a probability (Platt scaling)
(function (root) {
  // eeg is one long array: all samples of electrode 0, then electrode 1, ...
  function spatialFilter(eeg, scale, filters, samples) {
    return filters.map(weights => {
      const out = new Float64Array(samples);
      weights.forEach((w, channel) => {
        for (let t = 0; t < samples; t++) out[t] += w * eeg[channel * samples + t] * scale;
      });
      return out;
    });
  }

  function variance(x) {
    const mean = x.reduce((a, b) => a + b, 0) / x.length;
    return x.reduce((a, b) => a + (b - mean) ** 2, 0) / x.length;
  }

  function predict(model, eeg, scale) {
    const signals = spatialFilter(eeg, scale, model.filters, model.samples);
    const power = signals.map(variance);
    const total = power.reduce((a, b) => a + b, 0);
    const features = power.map(p => Math.log(p / total));
    const score = features.reduce((sum, f, i) => sum + f * model.weights[i], model.bias);
    const [a, b] = model.platt;
    const pRight = 1 / (1 + Math.exp(-(a * score + b)));
    const label = score > 0 ? 'right' : 'left';
    return { signals, features, score, pRight, label, confidence: label === 'right' ? pRight : 1 - pRight };
  }

  const api = { predict, variance };
  if (typeof module !== 'undefined') module.exports = api;
  else root.DecoderMath = api;
})(this);
