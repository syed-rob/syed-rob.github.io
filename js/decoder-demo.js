// "You against the decoder": plays one unseen EEG trial at a time.
(() => {
  const { $, unpack, loadScript, whenNear, animate, reducedMotion } = Site;
  const guessButtons = [...document.querySelectorAll('[data-guess]')], next = $('next-trial');
  let model, trials, average, blend, current = 0, result, answered = false, you = 0, decoder = 0;
  let redrawScalp, redrawSignals;
  const GRID = 56, HEAD = 1.0;

  whenNear($('decoder-demo'), async () => {
    try { await loadScript('data/decoder.js'); }
    catch { $('verdict').textContent = 'The recordings did not load. Try refreshing the page.'; return; }
    model = window.DECODER;
    trials = model.trials.map(t => ({ ...t, eeg: unpack(t.data) }));
    average = averagePower();
    blend = blendWeights();
    redrawScalp = animate($('scalp'), drawScalp);
    redrawSignals = animate($('csp'), drawSignals);
    show(0);
  });

  function show(index) {
    current = index;
    answered = false;
    result = DecoderMath.predict(model, trials[index].eeg, trials[index].scale);
    $('trial-count').textContent = `trial ${index + 1} of ${trials.length}`;
    $('verdict').textContent = '';
    guessButtons.forEach(b => { b.hidden = false; });
    next.hidden = true;
    redrawScalp(); redrawSignals();
  }

  guessButtons.forEach(button => button.addEventListener('click', () => {
    if (!model || answered) return;
    answered = true;
    const truth = trials[current].hand, guess = button.dataset.guess;
    if (guess === truth) you++;
    if (result.label === truth) decoder++;
    $('score-you').textContent = you;
    $('score-decoder').textContent = decoder;
    const headline = document.createElement('b');
    headline.textContent = `It was the ${truth} hand. You ${guess === truth ? 'got it' : 'missed it'}.`;
    $('verdict').replaceChildren(headline,
      `The decoder said ${result.label}, ${Math.round(result.confidence * 100)}% sure, and was ${result.label === truth ? 'right' : 'wrong'}.`);
    guessButtons.forEach(b => { b.hidden = true; });
    next.hidden = false;
    next.focus({ preventScroll: true });
    redrawSignals();
  }));
  next.addEventListener('click', () => {
    show((current + 1) % trials.length);
    guessButtons[0].focus({ preventScroll: true });
  });

  // ---------------------------------------------------------- scalp map ----

  // Each electrode's usual power, so the map can show "more or less than usual".
  function averagePower() {
    const n = model.samples;
    return model.channels.map((_, c) => {
      let sum = 0;
      for (const t of trials) for (let i = 0; i < n; i++) sum += (t.eeg[c * n + i] * t.scale) ** 2;
      return sum / (n * trials.length);
    });
  }

  // For every pixel of the map, how much each electrode counts (closer = more).
  function blendWeights() {
    const pixels = [];
    for (let py = 0; py < GRID; py++) for (let px = 0; px < GRID; px++) {
      const x = (px + .5) / GRID * 2 - 1, y = 1 - (py + .5) / GRID * 2;
      if (x * x + y * y > HEAD * 1.08) { pixels.push(null); continue; }
      const w = model.positions.map(([ex, ey]) => 1 / ((x - ex) ** 2 + (y - ey) ** 2 + .008) ** 1.5);
      const total = w.reduce((a, b) => a + b, 0);
      pixels.push(Float32Array.from(w, v => v / total));
    }
    return pixels;
  }

  const small = document.createElement('canvas');
  small.width = small.height = GRID;
  const smallCtx = small.getContext('2d');

  function drawScalp(ctx, w, h, time) {
    const n = model.samples, trial = trials[current];
    const seconds = reducedMotion ? 1 : (time * .5) % (n / model.fs);   // half speed
    const half = Math.round((reducedMotion ? 1 : .3) * model.fs), mid = Math.round(seconds * model.fs);
    const change = model.channels.map((_, c) => {
      let sum = 0, count = 0;
      for (let i = Math.max(0, mid - half); i < Math.min(n, mid + half); i++, count++)
        sum += (trial.eeg[c * n + i] * trial.scale) ** 2;
      return Math.log2(sum / count / average[c]);       // -1 = half the usual power
    });

    const image = smallCtx.createImageData(GRID, GRID);
    blend.forEach((weights, p) => {
      if (!weights) return;
      let v = 0;
      for (let c = 0; c < weights.length; c++) v += weights[c] * change[c];
      const k = Math.min(1, Math.abs(v) / 1.6);
      const to = v < 0 ? [63, 123, 255] : [255, 200, 107];
      [24, 34, 84].forEach((from, i) => { image.data[p * 4 + i] = from + (to[i] - from) * k; });
      image.data[p * 4 + 3] = 255;
    });
    smallCtx.putImageData(image, 0, 0);

    const r = w * .43, cx = w / 2, cy = h / 2 + h * .025;
    ctx.fillStyle = '#18225400';
    ctx.strokeStyle = '#8fa3e6';
    ctx.lineWidth = 3;
    ctx.beginPath();                                    // nose and ears
    ctx.moveTo(cx - r * .13, cy - r * .98); ctx.lineTo(cx, cy - r * 1.13); ctx.lineTo(cx + r * .13, cy - r * .98);
    ctx.stroke();
    for (const side of [-1, 1]) {
      ctx.beginPath(); ctx.ellipse(cx + side * r * 1.04, cy, r * .06, r * .17, 0, 0, 7); ctx.stroke();
    }
    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.clip();
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(small, cx - r, cy - r, r * 2, r * 2);
    ctx.restore();
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.stroke();

    model.positions.forEach(([x, y], c) => {
      const motor = model.channels[c] === 'C3' || model.channels[c] === 'C4';
      const px = cx + x * r, py = cy - y * r;
      ctx.fillStyle = motor ? '#fff' : 'rgba(255,255,255,.45)';
      ctx.beginPath(); ctx.arc(px, py, motor ? 6 : 2, 0, 7); ctx.fill();
      if (motor) {
        ctx.font = '600 15px "IBM Plex Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeStyle = '#0a1231'; ctx.lineWidth = 4;
        ctx.strokeText(x < 0 ? 'left' : 'right', px, py - 13);
        ctx.fillText(x < 0 ? 'left' : 'right', px, py - 13);
        ctx.strokeStyle = '#8fa3e6'; ctx.lineWidth = 3;
      }
    });
    ctx.textAlign = 'start';
  }

  // -------------------------------------------------------- CSP signals ----

  function drawSignals(ctx, w, h, time) {
    const rows = result.signals, n = model.samples, gap = h / rows.length;
    const biggest = Math.max(...rows.map(s => Math.max(...s.map(Math.abs))));
    const at = reducedMotion ? n : (time * .5 * model.fs) % n;
    rows.forEach((signal, r) => {
      const y = gap * (r + .5);
      for (const [from, to, alpha] of [[0, n, .28], [0, at, 1]]) {
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = r < 2 ? '#5ee7ff' : '#ff6fae';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        for (let i = from; i < to; i++) ctx.lineTo(i / n * w, y - signal[i] / biggest * gap * .75);
        ctx.stroke();
      }
    });
    ctx.globalAlpha = 1;
  }
})();
