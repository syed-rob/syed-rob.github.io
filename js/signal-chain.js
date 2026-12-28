// The EEG board's signal chain: pick a stage to see what the signal looks like there.
(() => {
  const { $, animate, reducedMotion } = Site;
  const STAGES = [
    ['Three electrodes pick up a few millionths of a volt from the scalp. The brainwave is there, under slow drift and hum from the wall sockets.', 1],
    ['The instrumentation amplifier takes the difference between electrodes and makes it large enough to measure. The hum grows with it.', 1],
    ['The notch filter removes one frequency, 60 Hz, which is the hum of the power lines.', 2],
    ['The band-pass filter keeps the range where brainwaves live. Slow drift and fast noise are gone.', 3],
    ['The microcontroller measures the voltage many times a second and sends each number over serial to Python.', 4],
    ['Python splits the samples into frequencies with an FFT and watches the 10 Hz alpha rhythm, which rises when the eyes close.', 5],
  ];
  const canvas = $('chain-canvas'), buttons = [...document.querySelectorAll('[data-stage]')];
  let stage = 0, redraw;
  // Eased switches, so a change of stage melts from one shape to the next.
  const now = { gain: .3, hum: 1, drift: 1, fuzz: 1, dots: 0, bars: 0 };
  const want = () => ({ gain: stage ? 1 : .3, hum: stage < 2 ? 1 : 0, drift: stage < 3 ? 1 : 0, fuzz: stage < 3 ? 1 : .15, dots: stage === 4 ? 1 : 0, bars: stage === 5 ? 1 : 0 });
  buttons.forEach((b, i) => b.addEventListener('click', () => choose(i)));
  function choose(i) {
    stage = i;
    buttons.forEach((b, j) => b.setAttribute('aria-pressed', i === j));
    $('stage-text').textContent = STAGES[i][0];
    if (reducedMotion) Object.assign(now, want());
    if (redraw) redraw();
  }
  redraw = animate(canvas, (ctx, w, h, time, elapsed) => {
    const goal = want();
    for (const k in now) now[k] += (goal[k] - now[k]) * Math.min(1, elapsed * 5);
    const mid = h / 2, size = h * .17 * now.gain;
    const wave = x => {
      const t = x / 130 + time * .5;
      return Math.sin(t * 9) * (.8 + .25 * Math.sin(t * 1.3)) + .8 * now.hum * Math.sin(t * 54)
        + 1.1 * now.drift * Math.sin(t * .9) + .35 * now.fuzz * Math.sin(t * 137) * Math.sin(t * 71);
    };
    ctx.globalAlpha = 1 - now.bars;
    ctx.strokeStyle = '#ffc86b'; ctx.lineWidth = 2; ctx.lineJoin = 'round';
    ctx.globalAlpha *= 1 - .75 * now.dots;
    ctx.beginPath();
    for (let x = 0; x <= w; x += 1) ctx.lineTo(x, mid - wave(x) * size);
    ctx.stroke();
    ctx.globalAlpha = now.dots * (1 - now.bars);
    ctx.fillStyle = '#fff';
    for (let x = 5; x < w; x += 11) {
      const y = mid - wave(x) * size;
      ctx.fillRect(x - .5, Math.min(y, mid), 1, Math.abs(y - mid));
      ctx.beginPath(); ctx.arc(x, y, 3.2, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = now.bars;
    const bins = 40, bar = w / bins;
    for (let i = 0; i < bins; i++) {
      const hz = i + 1, peak = Math.exp(-((hz - 10) ** 2) / 3), v = .5 / (1 + hz / 5) + peak * .8 + .04 * Math.sin(time * 5 + i * 2.1);
      ctx.fillStyle = hz >= 8 && hz <= 12 ? '#ff6fae' : '#5fb8b0';
      const tall = Math.max(2, v * h * .72 * now.bars);
      ctx.fillRect(i * bar, h - 30 - tall, bar - 2, tall);
    }
    ctx.fillStyle = '#bfe0dc'; ctx.font = '500 15px "IBM Plex Sans", sans-serif'; ctx.textAlign = 'center';
    for (const hz of [10, 20, 30]) ctx.fillText(`${hz} Hz`, (hz - .5) * bar, h - 8);
    ctx.globalAlpha = 1;
  });
  choose(0);
})();
