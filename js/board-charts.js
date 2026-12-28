// The board page's charts. Everything they draw comes from data/board.js, which is all simulated.
(() => {
  const { $, animate, loadScript, whenNear, reducedMotion, el } = Site;
  const GOLD = '#ffc86b', OPEN = '#2f9db5', CLOSED = '#e0568f', INK = '#edf1ff', SOFT = '#bfe0dc', GRID = 'rgba(190,220,216,.16)', WELL = '#071f26';
  const FONT = '500 14px "IBM Plex Sans", sans-serif';

  // Axes, lines and a crosshair that reads out the values under the pointer.
  // spec() returns { x: {from, to, ticks, log, label}, y: {...}, series: [{ xs, ys, color, dots, fill, name }], read(x) }.
  function chart(id, spec) {
    const canvas = $(id);
    let pointer = null, shown = reducedMotion ? 1 : 0;
    const redraw = animate(canvas, (ctx, w, h, time, elapsed) => {
      shown = Math.min(1, shown + elapsed * 1.4);
      const s = spec(), box = { left: 58, right: w - 14, top: 34, bottom: h - 48 };
      const place = (axis, a, b) => v => {
        const f = axis.log ? Math.log(v / axis.from) / Math.log(axis.to / axis.from) : (v - axis.from) / (axis.to - axis.from);
        return a + f * (b - a);
      };
      const X = place(s.x, box.left, box.right), Y = place(s.y, box.bottom, box.top);
      ctx.font = FONT; ctx.lineWidth = 1; ctx.strokeStyle = GRID; ctx.fillStyle = SOFT;
      ctx.textBaseline = 'middle'; ctx.textAlign = 'right';
      for (const [v, text = v] of s.y.ticks.map(t => [t].flat())) {
        ctx.beginPath(); ctx.moveTo(box.left, Y(v)); ctx.lineTo(box.right, Y(v)); ctx.stroke();
        ctx.fillText(text, box.left - 10, Y(v));
      }
      ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
      for (const [v, text = v] of s.x.ticks.map(t => [t].flat())) ctx.fillText(text, Math.min(X(v), box.right - 8), box.bottom + 20);
      ctx.fillText(s.x.label, (box.left + box.right) / 2, h - 6);
      ctx.textAlign = 'left'; ctx.fillText(s.y.label, 0, 16);
      if (s.mark) s.mark(ctx, X, Y, box);

      ctx.save();
      ctx.beginPath(); ctx.rect(box.left - 5, box.top - 8, (box.right - box.left) * shown + 10, box.bottom - box.top + 9); ctx.clip();
      ctx.lineJoin = 'round';
      for (const { xs, ys, color, dots, line = !dots, fill, width = 2 } of s.series) {
        if (line) {
          ctx.beginPath(); xs.forEach((x, i) => ctx.lineTo(X(x), Y(ys[i])));
          ctx.strokeStyle = color; ctx.lineWidth = width; ctx.stroke();
          if (fill) { ctx.lineTo(X(xs[xs.length - 1]), box.bottom); ctx.lineTo(X(xs[0]), box.bottom); ctx.globalAlpha = .18; ctx.fillStyle = color; ctx.fill(); ctx.globalAlpha = 1; }
        }
        if (dots) xs.forEach((x, i) => {
          ctx.beginPath(); ctx.arc(X(x), Y(ys[i]), dots, 0, 7);
          ctx.fillStyle = color; ctx.fill();
          if (dots >= 4) { ctx.strokeStyle = WELL; ctx.lineWidth = 2; ctx.stroke(); }
        });
      }
      ctx.restore();

      if (pointer === null || !s.read || pointer < box.left || pointer > box.right) return;
      const f = (pointer - box.left) / (box.right - box.left);
      const at = s.x.log ? s.x.from * (s.x.to / s.x.from) ** f : s.x.from + f * (s.x.to - s.x.from);
      const text = s.read(at), wide = ctx.measureText(text).width + 20;
      ctx.strokeStyle = SOFT; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(pointer, box.top); ctx.lineTo(pointer, box.bottom); ctx.stroke();
      const left = Math.max(box.left, Math.min(box.right - wide, pointer - wide / 2));
      ctx.fillStyle = '#0b3038'; ctx.fillRect(left, box.top - 2, wide, 30);
      ctx.fillStyle = INK; ctx.textAlign = 'left'; ctx.fillText(text, left + 10, box.top + 18);
    });
    const follow = e => { pointer = e.offsetX; if (reducedMotion) redraw(); };
    canvas.addEventListener('pointermove', follow); canvas.addEventListener('pointerdown', follow);
    canvas.addEventListener('pointerleave', () => { pointer = null; if (reducedMotion) redraw(); });
    return { redraw, replay() { if (!reducedMotion) shown = 0; redraw(); } };
  }
  const range = (n, f) => Array.from({ length: n }, (_, i) => f(i));
  const press = (buttons, chosen) => buttons.forEach((b, i) => b.setAttribute('aria-pressed', i === chosen));
  const nearest = (xs, x) => xs.reduce((best, v, i) => Math.abs(v - x) < Math.abs(xs[best] - x) ? i : best, 0);

  whenNear($('chain-canvas'), async () => {
    await loadScript('data/board.js');
    const { chain, spice, hum, classifier, heart, stress } = window.BOARD;

    // -------------------------------------------- the signal, stage by stage ----
    const STAGES = [
      ['The skin gives millionths of a volt. The brainwave is in there, buried under 60 Hz hum from the wall and riding on slow electrode drift.', 'mV'],
      ['The INA128 amplifies only the difference between two electrodes, 10.3 times. Drift and hum grow too, so the gain stays low here.', 'mV'],
      ['A 0.48 Hz high-pass filter removes the drift, which makes it safe to amplify another 101 times. The hum is still on top.', 'mV'],
      ['A twin-T filter cuts a narrow slot near 60 Hz. The hum goes, and the brainwave shows for the first time.', 'mV'],
      ['A 40 Hz low-pass smooths the rest, and a last stage brings the total to about 6,000 times. The Arduino takes 250 samples a second, shown as dots.', 'volts'],
      ['Python splits 30 seconds of samples into frequencies. The alpha rhythm near 10 Hz is far stronger with the eyes closed. That difference is what the classifier uses.', 'power (µV²/Hz)'],
    ];
    let stage = 0;
    const buttons = [...document.querySelectorAll('[data-stage]')];
    const TICKS = [[.03, .05, .07, .09], [.2, .4, .6, .8, 1], [-30, 0, 30], [-20, -10, 0, 10, 20], [2.44, 2.47, [2.5, '2.50'], 2.53, 2.56]];
    const chainChart = chart('chain-canvas', () => {
      if (stage === 5) return {
        x: { from: 0, to: 40, ticks: [0, 10, 20, 30, 40], label: 'Frequency (Hz)' },
        y: { from: .01, to: 10, log: true, ticks: [.01, .1, 1, 10], label: STAGES[5][1] },
        series: [{ xs: chain.hz, ys: chain.open.map(v => Math.max(v, .01)), color: OPEN }, { xs: chain.hz, ys: chain.closed.map(v => Math.max(v, .01)), color: CLOSED }],
        read: hz => { const i = nearest(chain.hz, hz); return `${chain.hz[i]} Hz: open ${chain.open[i]}, closed ${chain.closed[i]}`; },
      };
      const ys = chain.traces[stage], low = Math.min(...ys), high = Math.max(...ys), room = (high - low) * .06;
      const xs = ys.map((_, i) => i / chain.rate);
      const series = [{ xs, ys, color: GOLD, width: 1.6 }];
      if (stage === 4) series.push({ xs: chain.samples.map((_, i) => i / 250), ys: chain.samples, color: INK, dots: 1.8 });
      return {
        x: { from: 0, to: 2, ticks: [0, .5, 1, 1.5, 2], label: 'Seconds' },
        y: { from: low - room, to: high + room, ticks: TICKS[stage].filter(t => [t].flat()[0] > low - room && [t].flat()[0] < high + room), label: STAGES[stage][1] },
        series, read: t => { const i = nearest(xs, t); return `${xs[i].toFixed(2)} s: ${ys[i]} ${stage === 4 ? 'V' : 'mV'}`; },
      };
    });
    const choose = i => {
      stage = i; press(buttons, i);
      $('stage-text').textContent = STAGES[i][0];
      $('chain-legend').hidden = i !== 5;
      chainChart.replay();
    };
    buttons.forEach((b, i) => b.addEventListener('click', () => choose(i)));
    choose(0);

    // ------------------------------------------------------- tune the circuit ----
    const trimmer = $('trimmer'), resistor = $('notch-r');
    const grid = range(420, i => .1 * 2000 ** (i / 419));
    const now = () => ({ vr1: +trimmer.value * 1000, rNotch: +resistor.value * 1000 });
    const tune = chart('response-canvas', () => {
      const parts = now();
      return {
        x: { from: .1, to: 200, log: true, ticks: [.1, 1, 10, [60, '60'], [200, '200']], label: 'Frequency (Hz)' },
        y: { from: 30, to: 20000, log: true, ticks: [[100, '100'], [1000, '1,000'], [10000, '10,000']], label: 'Times bigger' },
        mark(ctx, X, Y, box) {
          ctx.fillStyle = 'rgba(224,86,143,.2)'; ctx.fillRect(X(8), box.top, X(12) - X(8), box.bottom - box.top);
          ctx.fillStyle = INK; ctx.textAlign = 'center'; ctx.fillText('alpha', X(9.8), box.bottom - 10);
        },
        series: [{ xs: grid, ys: grid.map(hz => BoardMath.gain(hz, parts)), color: GOLD },
          { xs: spice.hz, ys: spice.gain, color: INK, dots: 4 }],
        read: hz => `${hz.toFixed(hz < 10 ? 1 : 0)} Hz: ${Math.round(BoardMath.gain(hz, parts)).toLocaleString('en-US')} times`,
      };
    });
    const describe = () => {
      const parts = now(), at = hz => Math.round(BoardMath.gain(hz, parts)), center = BoardMath.notch(parts.rNotch);
      $('trimmer-value').textContent = `${trimmer.value} kΩ`; $('notch-value').textContent = `${resistor.value} kΩ`;
      $('response-text').textContent = `A 10 Hz brainwave comes out ${at(10).toLocaleString('en-US')} times bigger, and 60 Hz hum ${at(60).toLocaleString('en-US')} times. The notch sits at ${center.toFixed(1)} Hz.`
        + (Math.abs(center - 60) > 4 ? ' That is too far from 60, so the hum gets through.' : at(10) < 1500 ? ' Low gain suits a heartbeat, which is far stronger than a brainwave.' : '');
      document.querySelectorAll('[data-setting]').forEach(b => {
        const on = b.dataset.setting === trimmer.value && +resistor.value === 27;
        b.setAttribute('aria-pressed', on); b.classList.toggle('quiet', !on);
      });
      tune.redraw();
    };
    for (const slider of [trimmer, resistor]) slider.addEventListener('input', describe);
    document.querySelectorAll('[data-setting]').forEach(b => b.addEventListener('click', () => {
      trimmer.value = b.dataset.setting; resistor.value = 27; describe();
    }));
    describe();

    // --------------------------------------------------------- right-leg drive ----
    let drive = false;
    const humChart = chart('hum-canvas', () => ({
      x: { from: 0, to: .2, ticks: [0, .05, .1, .15, .2], label: 'Seconds' },
      y: { from: -1600, to: 1600, ticks: [-1500, 0, 1500], label: 'Hum on the body (mV)' },
      series: [{ xs: hum.on.map((_, i) => i / 1000), ys: drive ? hum.on : hum.off, color: GOLD }],
    }));
    const switches = [...document.querySelectorAll('[data-drive]')];
    const setDrive = on => {
      drive = on; press(switches, on ? 1 : 0);
      $('hum-text').textContent = on
        ? `On: ${hum.on_peak_to_peak} mV from peak to peak, about 12,000 times less. The circuit senses the hum and drives the body the opposite way.`
        : `Off: ${Math.round(hum.off_peak_to_peak).toLocaleString('en-US')} mV from peak to peak, more than 100,000 times larger than a brainwave.`;
      humChart.redraw();
    };
    switches.forEach((b, i) => b.addEventListener('click', () => setDrive(i === 1)));
    setDrive(false);

    // -------------------------------------------------------------- classifier ----
    const { edges, open, closed } = classifier, steps = counts => counts.flatMap(c => [c, c]);
    const sides = open.flatMap((_, i) => [edges[i], edges[i + 1]]);
    chart('classifier-canvas', () => ({
      x: { from: edges[0], to: edges[edges.length - 1], ticks: [[-.5, 'weak'], [1.5, 'strong']], label: 'Alpha strength (log scale)' },
      y: { from: 0, to: 120, ticks: [0, 40, 80, 120], label: 'Windows' },
      series: [{ xs: sides, ys: steps(open), color: OPEN, fill: true }, { xs: sides, ys: steps(closed), color: CLOSED, fill: true }],
      read: x => { const i = Math.min(open.length - 1, Math.max(0, Math.floor((x - edges[0]) / .1))); return `${open[i]} windows open, ${closed[i]} closed`; },
    }));

    // ------------------------------------------------------------- stress test ----
    const rise = stress.alpha_rise.map(r => r.closed_over_open), score = stress.alpha_rise.map(r => r.mean_pct);
    chart('stress-canvas', () => ({
      x: { from: 1, to: 3.5, ticks: [1, 1.5, 2, 2.5, 3, 3.5], label: 'Times stronger alpha gets with eyes closed' },
      y: { from: 40, to: 100, ticks: [40, 60, 80, 100], label: 'Percent right' },
      mark(ctx, X, Y, box) {
        ctx.setLineDash([6, 4]); ctx.strokeStyle = SOFT; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(box.left, Y(50)); ctx.lineTo(box.right, Y(50)); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = SOFT; ctx.textAlign = 'right'; ctx.fillText('guessing, 50%', box.right, Y(50) + 18);
      },
      series: [{ xs: rise, ys: score, color: GOLD, dots: 5, line: true }],
      read: x => { const i = nearest(rise, x); return `${rise[i]} times: ${score[i]}% right`; },
    }));

    // ------------------------------------------------------------------- heart ----
    const beatTimes = heart.beats.map(b => b / heart.rate);
    chart('heart-canvas', () => ({
      x: { from: 0, to: 8, ticks: [0, 2, 4, 6, 8], label: 'Seconds' },
      y: { from: -.5, to: 1.1, ticks: [[-.5, '-0.5'], 0, .5, 1], label: 'mV' },
      series: [{ xs: heart.mv.map((_, i) => i / heart.rate), ys: heart.mv, color: CLOSED },
        { xs: beatTimes, ys: heart.beats.map(b => heart.mv[b]), color: GOLD, dots: 5 }],
      read: t => `${t.toFixed(2)} s: ${heart.mv[Math.min(heart.mv.length - 1, Math.round(t * heart.rate))].toFixed(2)} mV`,
    }));
  });
})();
