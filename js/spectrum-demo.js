// A simulated EEG signal, filtered and analysed by the C code in wasm/signal.c.
(() => {
  const { $, bytes, loadScript, whenNear, animate, reducedMotion } = Site;
  const FS = 256, eyes = $('eyes-closed'), hum = $('mains-hum'), notch = $('notch-filter');
  let c, size, noise = [], alpha = 0, smooth, redraw, message = '';

  whenNear($('spectrum'), async () => {
    await loadScript('data/signal-wasm.js');
    $('c-source').textContent = window.SIGNAL_SOURCE;
    c = (await WebAssembly.instantiate(bytes(window.SIGNAL_WASM))).instance.exports;
    size = c.window_size();
    smooth = new Float64Array(size / 2);
    // Fixed random numbers, so scrolling back in time gives the same signal.
    let seed = 7;
    noise = Array.from({ length: 4096 }, () => (seed = seed * 16807 % 2147483647) / 2147483647 - .5);
    redraw = animate($('spectrum'), draw);
  });
  for (const box of [eyes, hum, notch]) box.addEventListener('change', () => {
    if (reducedMotion && redraw) { alpha = eyes.checked ? 1 : 0; smooth.fill(0); redraw(); }
  });

  function sample(i) {
    const t = i / FS, slow = noise[Math.floor(i / 24) & 4095], next = noise[(Math.floor(i / 24) + 1) & 4095];
    const drift = slow + (next - slow) * (i % 24) / 24;
    return 26 * drift + 14 * noise[i & 4095]
      + (3 + 17 * alpha) * Math.sin(2 * Math.PI * 10 * t) * (.8 + .2 * Math.sin(t * 1.7))
      + (hum.checked ? 15 * Math.sin(2 * Math.PI * 60 * t) : 0);
  }

  function draw(ctx, w, h, time, elapsed) {
    alpha += ((eyes.checked ? 1 : 0) - alpha) * Math.min(1, elapsed * 4);
    const now = Math.floor((time + 20) * FS);
    const buffer = new Float64Array(c.memory.buffer, c.samples_ptr(), size);
    for (let i = 0; i < size; i++) buffer[i] = sample(now - size + i);
    if (notch.checked) c.notch(FS, 60, 6);
    const signal = Float64Array.from(buffer);
    c.spectrum();
    const power = new Float64Array(c.memory.buffer, c.power_ptr(), size / 2);
    const mix = elapsed ? Math.min(1, elapsed * 8) : 1;
    power.forEach((p, k) => { smooth[k] += (Math.sqrt(p) - smooth[k]) * mix; });

    // The signal. Skip the first moments, where the filter is settling.
    const top = h * .36, skip = 64;
    ctx.strokeStyle = '#ffc86b'; ctx.lineWidth = 1.6; ctx.lineJoin = 'round';
    ctx.beginPath();
    for (let i = skip; i < size; i++) ctx.lineTo((i - skip) / (size - skip - 1) * w, top / 2 - signal[i] / 60 * top * .5);
    ctx.stroke();

    // The spectrum, 0 to 70 Hz.
    const base = h - 26, tall = base - top - 34, xOf = hz => hz / 70 * w;
    const bins = Math.floor(70 * size / FS), barWidth = xOf(FS / size);
    ctx.font = '500 14px "IBM Plex Sans", sans-serif';
    for (let k = 1; k <= bins; k++) {
      const hz = k * FS / size, tall_k = Math.min(1, smooth[k] / 20) * tall;
      ctx.fillStyle = hz >= 8 && hz <= 13 ? '#ff6fae' : hz > 57 && hz < 63 ? '#ffc86b' : '#5fb8b0';
      ctx.fillRect(xOf(hz) - barWidth / 2, base - tall_k, Math.max(1, barWidth - 1.5), tall_k);
    }
    ctx.fillStyle = '#bfe0dc';
    ctx.textAlign = 'center';
    for (let hz = 10; hz <= 60; hz += 10) ctx.fillText(`${hz} Hz`, xOf(hz), h - 6);
    ctx.fillStyle = '#ff9cc7'; ctx.fillText('alpha rhythm', xOf(10.5), base - tall - 10);
    ctx.fillStyle = '#ffc86b'; ctx.fillText('mains hum', xOf(60), base - tall - 10);
    ctx.textAlign = 'start';

    const text = hum.checked && !notch.checked ? 'Mains hum from the wall is swamping the signal. Try the notch filter.'
      : eyes.checked ? 'Eyes closed: the 10 Hz alpha rhythm jumps up. That rise is what gives closed eyes away.'
      : 'Eyes open: the alpha rhythm is weak. Close the eyes to see it rise.';
    if (text !== message) $('spectrum-text').textContent = message = text;
  }
})();
