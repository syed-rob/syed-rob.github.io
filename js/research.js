// Two drawings for the research section: tracked joints, and a turning 3D part.
(() => {
  const { $, animate, reducedMotion } = Site;

  // A walking figure with its joints marked, the way pose estimation marks them.
  animate($('art-pose'), (ctx, w, h, time) => {
    const t = reducedMotion ? .7 : time * 3.2, u = h / 330, cx = w / 2, hip = [cx, h * .5 + 3 * u * Math.sin(2 * t)];
    const go = ([x, y], angle, length) => [x + Math.sin(angle) * length * u, y + Math.cos(angle) * length * u];
    const chest = go(hip, Math.PI - .06, 88), head = go(chest, Math.PI - .1, 40);
    const limb = (start, swing, bend, a, b) => { const mid = go(start, swing, a); return [start, mid, go(mid, swing + bend, b)]; };
    const leg = p => limb(hip, .5 * Math.sin(p), -.28 - .45 * Math.max(0, Math.cos(p)), 66, 66);
    const arm = p => limb(chest, .55 * Math.sin(p), .5, 46, 44);
    const parts = [[leg(t + Math.PI), '#6b5bb5'], [arm(t), '#6b5bb5'], [[head, chest, hip], '#b9a2ff'], [leg(t), '#b9a2ff'], [arm(t + Math.PI), '#b9a2ff']];
    ctx.strokeStyle = 'rgba(185,162,255,.35)'; ctx.lineWidth = 2;
    const ground = hip[1] + 138 * u, shift = reducedMotion ? 0 : (time * 70 * u) % 40;
    ctx.beginPath(); ctx.moveTo(0, ground); ctx.lineTo(w, ground); ctx.stroke();
    for (let x = -shift; x < w; x += 40) { ctx.beginPath(); ctx.moveTo(x, ground); ctx.lineTo(x - 12, ground + 12); ctx.stroke(); }
    ctx.lineCap = 'round';
    for (const [points, color] of parts) {
      ctx.strokeStyle = color; ctx.lineWidth = 9 * u; ctx.beginPath();
      points.forEach(p => ctx.lineTo(...p)); ctx.stroke();
    }
    ctx.fillStyle = '#b9a2ff'; ctx.beginPath(); ctx.arc(head[0], head[1] - 8 * u, 20 * u, 0, 7); ctx.fill();
    for (const [points] of parts) for (const [x, y] of points) {
      ctx.fillStyle = '#ffc86b'; ctx.beginPath(); ctx.arc(x, y, 5.5 * u, 0, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(255,200,107,.6)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, y, 11 * u, 0, 7); ctx.stroke();
    }
    ctx.lineCap = 'butt';
  });

  // A tube connector as a turning wireframe: each pair is (height, radius).
  const outline = [[-1.1, .42], [-.5, .42], [-.42, .78], [-.2, .78], [-.12, .5], [.35, .5], [.42, .64], [.52, .64], [.6, .5], [.68, .62], [.78, .62], [.86, .46], [1.1, .4]];
  animate($('art-part'), (ctx, w, h, time) => {
    const turn = reducedMotion ? .4 : time * .5, tilt = .42, size = Math.min(w, h) * .4, sides = 28;
    const place = (height, radius, a) => {
      const x = radius * Math.cos(a + turn), z = radius * Math.sin(a + turn);
      return [w / 2 + (x * .94 + height * .34) * size, h / 2 - (height * .9 - x * .3 + z * tilt) * size, z];
    };
    const line = (a, b) => {
      ctx.globalAlpha = a[2] < 0 ? .85 : .2;
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
    };
    ctx.strokeStyle = '#7fd8c4'; ctx.lineWidth = 1.4;
    for (let s = 0; s < sides; s++) {
      const a = s / sides * Math.PI * 2, b = (s + 1) / sides * Math.PI * 2;
      outline.forEach(([height, radius], i) => {
        line(place(height, radius, a), place(height, radius, b));
        if (i) line(place(...outline[i - 1], a), place(height, radius, a));
      });
    }
    ctx.globalAlpha = 1;
  });
})();
