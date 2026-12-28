// "Follow one trial": the decoder's four steps, drawn from its real numbers.
(() => {
  const { $, unpack, loadScript, whenNear, animate, reducedMotion } = Site;
  const TEXT = [
    ['64 electrodes', 'Two seconds of brainwaves, filtered to 8–30 Hz. Each row is one electrode. The answer is in here, but buried.'],
    ['4 signals', 'Common Spatial Patterns finds four weighted mixes of the electrodes. Two are loudest when the left hand is imagined (blue), two for the right (pink).'],
    ['4 numbers', 'Each signal becomes one number: how strong it is compared with the others.'],
    ['1 answer', 'Linear discriminant analysis adds the four numbers up with learned weights. The total lands on one side of the line.'],
  ];
  const canvas = $('steps-canvas'), buttons = [...document.querySelectorAll('[data-step]')];
  let model, trial, result, step = 0, redraw, since = 0;

  buttons.forEach((b, i) => b.addEventListener('click', () => choose(i)));
  function choose(i) {
    step = i; since = 0;
    buttons.forEach((b, j) => b.setAttribute('aria-pressed', i === j));
    $('step-text').textContent = TEXT[i][1];
    if (redraw) redraw();
  }
  choose(0);

  whenNear(canvas, async () => {
    await loadScript('data/decoder.js');
    model = window.DECODER;
    trial = { ...model.trials[7], eeg: unpack(model.trials[7].data) };
    result = DecoderMath.predict(model, trial.eeg, trial.scale);
    redraw = animate(canvas, draw);
    drawPatterns();
  });

  const COLORS = ['#ff6fae', '#ff6fae', '#5ee7ff', '#5ee7ff'];
  function draw(ctx, w, h, time, elapsed) {
    since += elapsed;
    const grow = reducedMotion ? 1 : Math.min(1, since / .9), ease = 1 - (1 - grow) ** 3, n = model.samples;
    ctx.font = '500 16px "IBM Plex Sans", sans-serif';
    ctx.textAlign = 'left';
    if (step === 0) {
      ctx.strokeStyle = '#8fb4ff'; ctx.lineWidth = 1; ctx.globalAlpha = .75;
      for (let c = 0; c < 64; c++) {
        const y = h * (c + .5) / 64;
        ctx.beginPath();
        for (let i = 0; i < n * ease; i += 2) ctx.lineTo(i / n * w, y - trial.eeg[c * n + i] * h / 5200);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    } else if (step === 1) {
      const top = Math.max(...result.signals.map(s => Math.max(...s.map(Math.abs))));
      result.signals.forEach((s, r) => {
        ctx.strokeStyle = COLORS[r]; ctx.lineWidth = 2; ctx.beginPath();
        for (let i = 0; i < n * ease; i++) ctx.lineTo(i / n * w, h * (r + .5) / 4 - s[i] / top * h * .115);
        ctx.stroke();
      });
    } else if (step === 2) {
      const shares = result.features.map(Math.exp);
      shares.forEach((share, r) => {
        const y = h * (r + .5) / 4;
        ctx.fillStyle = COLORS[r];
        ctx.fillRect(0, y - h * .075, Math.max(3, share * w * .82 * ease), h * .15);
        ctx.fillStyle = '#edf1ff';
        ctx.fillText(`${Math.round(share * 100)}% of the power`, Math.max(3, share * w * .82 * ease) + 12, y + 6);
      });
    } else {
      const mid = w / 2, y = h * .52, reach = w * .42, p = result.pRight;
      const x = mid + (p - .5) * 2 * reach * ease;
      ctx.fillStyle = 'rgba(94,231,255,.14)'; ctx.fillRect(mid - reach, y - 34, reach, 68);
      ctx.fillStyle = 'rgba(255,111,174,.16)'; ctx.fillRect(mid, y - 34, reach, 68);
      ctx.strokeStyle = '#edf1ff'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(mid, y - 52); ctx.lineTo(mid, y + 52); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y, 15, 0, 7); ctx.fill();
      ctx.textAlign = 'left'; ctx.fillStyle = '#9deeff'; ctx.fillText('left hand', mid - reach, y - 48);
      ctx.textAlign = 'right'; ctx.fillStyle = '#ff9cc7'; ctx.fillText('right hand', mid + reach, y - 48);
      ctx.textAlign = 'center'; ctx.fillStyle = '#edf1ff';
      ctx.font = '700 26px "Bricolage Grotesque", sans-serif';
      ctx.fillText(`${result.label === 'left' ? 'Left' : 'Right'} hand, ${Math.round(result.confidence * 100)}% sure`, mid, h * .84);
      ctx.font = '500 16px "IBM Plex Sans", sans-serif'; ctx.fillStyle = '#a9b4da';
      ctx.fillText(`The volunteer was asked to imagine the ${trial.hand} hand.`, mid, h * .84 + 30);
    }
  }

  // Head maps of the four learned patterns: which electrodes each mix listens to.
  function drawPatterns() {
    document.querySelectorAll('[data-pattern]').forEach(canvas => {
      let values = model.patterns[+canvas.dataset.pattern];
      // A pattern's sign is arbitrary, so show its strongest electrode in gold.
      const strongest = values.reduce((a, b) => Math.abs(b) > Math.abs(a) ? b : a);
      if (strongest < 0) values = values.map(v => -v);
      animate(canvas, (ctx, w) => {
        const grid = 48, cell = w / grid, r = w * .44, c = w / 2;
        ctx.save(); ctx.beginPath(); ctx.arc(c, c + 3, r, 0, 7); ctx.clip();
        for (let py = 0; py < grid; py++) for (let px = 0; px < grid; px++) {
          const x = ((px + .5) * cell - c) / r, y = (c + 3 - (py + .5) * cell) / r;
          if (x * x + y * y > 1.1) continue;
          let sum = 0, total = 0;
          model.positions.forEach(([ex, ey], i) => { const d = 1 / ((x - ex) ** 2 + (y - ey) ** 2 + .01) ** 1.5; sum += d * values[i]; total += d; });
          const v = sum / total, k = Math.min(1, Math.abs(v) * 1.25), to = v < 0 ? [63, 123, 255] : [255, 200, 107];
          ctx.fillStyle = `rgb(${[24, 34, 84].map((from, i) => Math.round(from + (to[i] - from) * k))})`;
          ctx.fillRect(px * cell, py * cell, cell + .6, cell + .6);
        }
        ctx.restore();
        ctx.strokeStyle = '#8fa3e6'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(c, c + 3, r, 0, 7); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(c - r * .12, c + 4 - r); ctx.lineTo(c, c - r * 1.1); ctx.lineTo(c + r * .12, c + 4 - r); ctx.stroke();
      }, { still: true });
    });
  }
})();
