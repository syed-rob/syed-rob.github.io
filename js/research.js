// Two drawings for the research section: a mouse with tracked body points, and a turning 3D part.
(() => {
  const { $, animate, reducedMotion } = Site;

  // A walking mouse with the points a tracking model follows: nose, ears, body center and tail.
  const body = new Path2D('M-92 22C-98-40-40-68 5-57C40-49 60-36 84-30C112-26 134 2 146 17C150 25 138 31 126 31C104 36 86 38 66 41C30 55-30 58-62 51C-82 46-92 36-92 22Z');
  animate($('art-pose'), (ctx, w, h, time) => {
    const t = reducedMotion ? .35 : time * .9, u = Math.min(h / 300, w / 400), stride = 24, ground = 84;
    ctx.save();
    ctx.translate(w / 2 + 26 * u, h * .5); ctx.scale(u, u);
    // Each paw stays put on the ground, then swings forward.
    const paw = (x, phase) => {
      const p = (phase % 1 + 1) % 1, q = (p - .6) / .4;
      return p < .6 ? [x + stride * (1 - p / .3), ground] : [x - stride + 2 * stride * q, ground - 15 * Math.sin(Math.PI * q)];
    };
    // Where a joint sits between two points, given both bone lengths and which way it bends.
    const joint = (a, b, one, two, way) => {
      const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.min(Math.hypot(dx, dy), one + two - .1);
      const along = (one * one - two * two + d * d) / (2 * d), off = way * Math.sqrt(Math.max(0, one * one - along * along));
      return [a[0] + (dx * along - dy * off) / d, a[1] + (dy * along + dx * off) / d];
    };
    const hind = phase => { const hip = [-50, 20], toe = paw(-34, phase), heel = [toe[0] - 20, toe[1] - 9]; return [hip, joint(hip, heel, 36, 36, -1), heel, toe]; };
    const fore = phase => { const shoulder = [58, 14], toe = paw(66, phase); return [shoulder, joint(shoulder, toe, 38, 40, 1), toe]; };
    const sway = k => 7 * Math.sin(t * 5 - k * 1.3);
    const tail = [[-90, 24], [-128, 34 + sway(1)], [-168, 22 + sway(2)], [-206, 6 + sway(3)]];
    const line = (points, color, width) => {
      ctx.strokeStyle = color; ctx.lineWidth = width; ctx.beginPath(); points.forEach(p => ctx.lineTo(...p)); ctx.stroke();
    };
    const far = '#5a4a9c', near = '#8f7ae0', reach = w / u;
    ctx.lineCap = ctx.lineJoin = 'round';
    line([[-reach, ground + 6], [reach, ground + 6]], 'rgba(185,162,255,.35)', 2);
    const shift = reducedMotion ? 0 : t * 2 * stride / .6 % 40;
    for (let x = -Math.ceil(reach / 40) * 40 - shift; x < reach; x += 40) line([[x, ground + 6], [x - 10, ground + 16]], 'rgba(185,162,255,.35)', 2);
    const back = [hind(t + .5), fore(t)], front = [hind(t), fore(t + .5)];
    for (const leg of back) line(leg, far, 12);
    ctx.strokeStyle = near; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(...tail[0]);
    ctx.bezierCurveTo(...tail[1], ...tail[2], ...tail[3]); ctx.stroke();
    ctx.fillStyle = near; ctx.fill(body);
    for (const leg of front) line(leg, '#a48ff0', 13);
    ctx.fillStyle = '#b9a2ff'; ctx.beginPath(); ctx.arc(80, -38, 19, 0, 7); ctx.fill();
    ctx.fillStyle = '#d9b8e8'; ctx.beginPath(); ctx.arc(82, -37, 11, 0, 7); ctx.fill();
    ctx.fillStyle = '#270a27'; ctx.beginPath(); ctx.arc(116, -4, 4.5, 0, 7); ctx.fill();
    for (const end of [[158, 34], [152, 42], [140, 46]]) line([[132, 22], end], 'rgba(237,241,255,.5)', 1.2);
    // The tracked points.
    // The tail's middle lies halfway along its curve.
    const tailMiddle = [0, 1].map(i => (tail[0][i] + 3 * tail[1][i] + 3 * tail[2][i] + tail[3][i]) / 8);
    const points = [[146, 18], [82, -37], [0, -2], tail[0], tailMiddle, tail[3]];
    line(points, 'rgba(255,200,107,.7)', 2);
    points.forEach(([x, y], i) => {
      const pulse = 11 + 2 * Math.sin(t * 6 - i);
      ctx.strokeStyle = 'rgba(255,200,107,.6)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, y, pulse, 0, 7); ctx.stroke();
      ctx.fillStyle = '#ffc86b'; ctx.beginPath(); ctx.arc(x, y, 5.5, 0, 7); ctx.fill();
      ctx.strokeStyle = '#270a27'; ctx.stroke();
    });
    ctx.restore();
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
