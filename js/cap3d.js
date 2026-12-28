// The rotating head: 64 electrodes in their real 3D positions, glowing with the
// strength of the 8-30 Hz rhythm under each one. Drag to turn it.
(() => {
  const { $, unpack, animate, reducedMotion } = Site;
  const cap = window.CAP, level = unpack(cap.data), canvas = $('cap');
  let turn = -.5, tilt = .32, spin = .22, held = null;

  // Head outline: rings of points on a sphere, drawn as thin lines.
  const rings = [];
  for (let lat = -60; lat <= 75; lat += 15) rings.push(circle(a => sphere(lat, a)));
  for (let lon = 0; lon < 180; lon += 20) rings.push(circle(a => sphere(a, lon)));
  function circle(point) { return Array.from({ length: 61 }, (_, i) => point(i * 6)); }
  function sphere(lat, lon) {
    const a = lat * Math.PI / 180, b = lon * Math.PI / 180, r = .93;
    return [r * .88 * Math.cos(a) * Math.cos(b), r * 1.05 * Math.cos(a) * Math.sin(b), r * Math.sin(a)];
  }
  const nose = [[-.11, .97, -.1], [0, 1.2, -.18], [.11, .97, -.1], [0, 1, .12], [0, 1.2, -.18]];
  const ears = [-1, 1].map(side => circle(a => [side * (.84 + .07 * Math.cos(a * Math.PI / 180)), -.06 + .1 * Math.cos(a * Math.PI / 180), -.16 + .19 * Math.sin(a * Math.PI / 180)]));

  // Join each electrode to its nearest neighbours to make the net.
  const near = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const links = [];
  cap.xyz.forEach((p, i) => cap.xyz.map((q, j) => [near(p, q), j]).sort((a, b) => a[0] - b[0]).slice(1, 5)
    .forEach(([, j]) => { if (i < j || !links.some(l => l[0] === j && l[1] === i)) links.push([i, j]); }));

  canvas.addEventListener('pointerdown', e => { held = [e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => {
    if (!held) return;
    turn += (e.clientX - held[0]) * .008;
    tilt = Math.max(-.3, Math.min(1.3, tilt + (e.clientY - held[1]) * .006));
    held = [e.clientX, e.clientY];
    if (reducedMotion) redraw();
  });
  for (const end of ['pointerup', 'pointercancel']) canvas.addEventListener(end, () => { held = null; });

  const redraw = animate(canvas, (ctx, w, h, time, elapsed) => {
    if (!held) turn += elapsed * spin;
    const wide = w / h > 1.4 && canvas.className === 'cloud';     // beside the title on a project page
    const size = Math.min(w, h) * .4, cx = w * (wide ? .74 : .5), cy = h * .5;
    const [st, ct, sp, cp] = [Math.sin(turn), Math.cos(turn), Math.sin(tilt), Math.cos(tilt)];
    // Turn around the neck, then lean toward the viewer.
    const place = ([x, y, z]) => {
      const x1 = x * ct - y * st, y1 = x * st + y * ct;
      const depth = y1 * cp - z * sp, up = y1 * sp + z * cp, zoom = 1 / (1 + depth * .22);
      return [cx + x1 * size * zoom, cy - up * size * zoom, depth];
    };
    const line = (points, color, width) => {
      ctx.strokeStyle = color; ctx.lineWidth = width;
      for (let i = 1; i < points.length; i++) {
        const a = points[i - 1], b = points[i];
        ctx.globalAlpha = (a[2] + b[2]) / 2 < 0 ? .5 : .1;     // the far side is fainter
        ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
      }
      ctx.globalAlpha = 1;
    };
    for (const ring of rings) line(ring.map(place), '#5570d8', 1.2);
    line(nose.map(place), '#c9d3f7', 3);
    for (const ear of ears) line(ear.map(place), '#c9d3f7', 3);

    const at = (time * cap.rate) % cap.frames, low = Math.floor(at), high = (low + 1) % cap.frames, mix = at - low;
    const strength = cap.xyz.map((_, i) =>
      (level[i * cap.frames + low] * (1 - mix) + level[i * cap.frames + high] * mix) * cap.scale);
    const spots = cap.xyz.map(place);
    for (const [i, j] of links) line([spots[i], spots[j]], '#5ee7ff', 1.2);
    spots.map((s, i) => [s, i]).sort((a, b) => b[0][2] - a[0][2]).forEach(([[x, y, depth], i]) => {
      const v = Math.max(-1, Math.min(1, strength[i] / 1.8)), front = depth < .15;
      const color = v > 0 ? `255,${Math.round(230 - 119 * v)},${Math.round(180 - 6 * v)}` : `${Math.round(150 + 90 * v)},${Math.round(215 + 40 * v)},255`;
      const r = (front ? 4.2 : 2.4) + Math.max(0, v) * 5;
      ctx.globalAlpha = front ? 1 : .3;
      if (v > .15 && front) {
        const glow = ctx.createRadialGradient(x, y, 0, x, y, r * 4);
        glow.addColorStop(0, `rgba(${color},.5)`); glow.addColorStop(1, `rgba(${color},0)`);
        ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x, y, r * 4, 0, 7); ctx.fill();
      }
      ctx.fillStyle = `rgb(${color})`;
      ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    });
    ctx.globalAlpha = 1;
  });
})();
