// One small animation per course, each showing an idea the course teaches.
(() => {
  const { $, animate, reducedMotion } = Site;
  const TAU = Math.PI * 2;
  const label = (ctx, text, x, y, color = '#c9d3f7', align = 'center') => {
    ctx.fillStyle = color; ctx.textAlign = align;
    ctx.font = '500 15px "IBM Plex Sans", sans-serif';
    ctx.fillText(text, x, y);
  };

  // Imperative computation: numbers drop into a binary search tree.
  const keys = [50, 25, 75, 12, 37, 62, 88, 6, 18, 31, 44, 56, 69, 81, 94];
  animate($('art-imperative'), (ctx, w, h, time) => {
    const t = reducedMotion ? 15 : (time * 1.1 + 7) % 21, rows = 4;
    const spot = i => {
      const depth = Math.floor(Math.log2(i + 1)), place = i + 1 - 2 ** depth;
      return [w * (place + .5) / 2 ** depth, h * .14 + depth * h * .235];
    };
    const r = Math.min(20, w / 22);
    keys.forEach((key, i) => {
      if (t < i) return;
      const [x, y] = spot(i), age = Math.min(1, t - i);
      if (i) {
        const [px, py] = spot((i - 1) >> 1);
        ctx.strokeStyle = '#5ee7ff'; ctx.lineWidth = 2; ctx.globalAlpha = .55 * age;
        ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + (x - px) * age, py + (y - py) * age); ctx.stroke();
        ctx.globalAlpha = 1;
      }
    });
    keys.forEach((key, i) => {
      if (t < i) return;
      // A new number walks down from the root, one comparison at a time.
      const path = [i];
      while (path[0]) path.unshift((path[0] - 1) >> 1);
      const step = Math.min(1, t - i) * (path.length - 1), k = Math.min(path.length - 1, Math.floor(step));
      const a = spot(path[k]), b = spot(path[Math.min(path.length - 1, k + 1)]), f = step - k;
      const x = a[0] + (b[0] - a[0]) * f, y = a[1] + (b[1] - a[1]) * f, fresh = t - i < 1.3;
      ctx.fillStyle = fresh ? '#ffc86b' : '#16245c'; ctx.strokeStyle = fresh ? '#ffc86b' : '#5ee7ff'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); ctx.stroke();
      label(ctx, key, x, y + 5, fresh ? '#07101f' : '#edf1ff');
    });
  });

  // Fundamentals: a tree drawn by a function that calls itself.
  animate($('art-programming'), (ctx, w, h, time) => {
    const sway = reducedMotion ? 0 : Math.sin(time * .8) * .05, grow = reducedMotion ? 9 : Math.min(9, 4 + time * 1.8);
    const colors = ['#ff6fae', '#ff86b0', '#ff9db0', '#ffb39a', '#ffc86b'];
    (function branch(x, y, angle, length, depth) {
      const part = Math.min(1, grow - depth);
      if (part <= 0 || depth > 8) return;
      const x2 = x + Math.cos(angle) * length * part, y2 = y + Math.sin(angle) * length * part;
      ctx.strokeStyle = colors[Math.min(4, depth >> 1)]; ctx.lineWidth = Math.max(1, 9 - depth * 1.1);
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x2, y2); ctx.stroke();
      branch(x2, y2, angle - .42 + sway, length * .76, depth + 1);
      branch(x2, y2, angle + .36 + sway, length * .76, depth + 1);
    })(w / 2, h, -Math.PI / 2, h * .235, 0);
  });

  // Discrete math: join each point n to n times k, counting around a circle.
  animate($('art-discrete'), (ctx, w, h, time) => {
    const points = 160, k = reducedMotion ? 3 : 2 + (time * .09) % 5, r = Math.min(w, h) * .45;
    const at = n => { const a = n / points * TAU - Math.PI / 2; return [w / 2 + r * Math.cos(a), h / 2 + r * Math.sin(a)]; };
    ctx.lineWidth = 1;
    for (let n = 0; n < points; n++) {
      ctx.strokeStyle = `hsla(${165 + 170 * n / points}, 90%, 72%, .55)`;
      ctx.beginPath(); ctx.moveTo(...at(n)); ctx.lineTo(...at(n * k)); ctx.stroke();
    }
    ctx.strokeStyle = '#c9d3f7'; ctx.beginPath(); ctx.arc(w / 2, h / 2, r, 0, TAU); ctx.stroke();
    if (w > 330) label(ctx, `n × ${k.toFixed(1)}`, 14, h - 14, '#c9d3f7', 'left');
  });

  // Electrical and computer engineering: a square wave through a resistor and capacitor.
  animate($('art-ece'), (ctx, w, h, time) => {
    const period = w * .42, move = reducedMotion ? 0 : (time * 60) % period, top = h * .24, low = h * .76;
    let v = 0;
    const input = [], output = [];
    for (let x = -Math.ceil(period * 2); x <= w; x++) {
      const on = (((x + move) % period) + period) % period < period / 2;
      v += ((on ? 1 : 0) - v) * .028;
      if (x >= 0) { input.push(on ? top : low); output.push(low - v * (low - top)); }
    }
    for (const [wave, color, width] of [[input, '#6d7fc4', 2], [output, '#ffc86b', 3.5]]) {
      ctx.strokeStyle = color; ctx.lineWidth = width; ctx.beginPath();
      wave.forEach((y, x) => ctx.lineTo(x, y)); ctx.stroke();
    }
    label(ctx, 'voltage in', 14, h * .13, '#a9b4da', 'left');
    label(ctx, 'across the capacitor', w - 14, h * .93, '#ffc86b', 'right');
  });

  // Biomedical engineering: a heartbeat, built from five bumps (P, Q, R, S, T).
  const beat = t => [[.2, .12, .025], [.345, -.12, .009], [.37, 1, .011], [.4, -.26, .011], [.62, .28, .04]]
    .reduce((sum, [at, size, width]) => sum + size * Math.exp(-((t - at) ** 2) / (2 * width ** 2)), 0);
  animate($('art-bme'), (ctx, w, h, time) => {
    const span = w > 420 ? 3 : 2, sweep = reducedMotion ? span : (time * .9) % span;
    ctx.strokeStyle = 'rgba(255,111,174,.16)'; ctx.lineWidth = 1;
    for (let x = 0; x < w; x += 24) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
    for (let y = 0; y < h; y += 24) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
    const y = t => h * .66 - beat(t % 1) * h * .48;
    ctx.lineWidth = 3; ctx.lineJoin = 'round';
    for (const [from, to, alpha] of [[0, sweep, 1], [Math.min(span, sweep + .12), span, .3]]) {
      ctx.strokeStyle = `rgba(255,111,174,${alpha})`; ctx.beginPath();
      for (let t = from; t <= to; t += .003) ctx.lineTo(t / span * w, y(t));
      ctx.stroke();
    }
    if (!reducedMotion) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(sweep / span * w, y(sweep), 5, 0, TAU); ctx.fill(); }
  });

  // Fun with robots: a small robot drives around, and steers away from what its sensors see.
  const blocks = [[.2, .28, .07], [.5, .62, .09], [.8, .3, .08], [.24, .8, .06], [.76, .82, .06], [.5, .14, .05]];
  const robot = { x: .36, y: .42, heading: .4, turn: 0, trail: [] };
  animate($('art-robots'), (ctx, w, h, time, elapsed) => {
    const u = h, wide = w / h, REACH = .3;
    const spots = blocks.map(([x, y, r]) => [x * wide, y, r]);
    if (robot.wide !== wide) { robot.px = robot.x * wide; robot.py = robot.y; robot.wide = wide; robot.trail = []; }
    const see = angle => {                              // how far until something is in the way
      for (let d = 0; d < REACH; d += .01) {
        const x = robot.px + Math.cos(angle) * d, y = robot.py + Math.sin(angle) * d;
        if (x < .04 || y < .04 || x > wide - .04 || y > .96 || spots.some(([bx, by, r]) => Math.hypot(x - bx, y - by) < r + .02)) return d;
      }
      return REACH;
    };
    const angles = [-.7, -.35, 0, .35, .7], rays = angles.map(a => see(robot.heading + a));
    const left = rays[0] + rays[1], right = rays[3] + rays[4], near = Math.min(...rays);
    // Pick the roomier side once, then keep turning that way until the path is clear.
    if (near === REACH) robot.turn = 0;
    else robot.turn ||= right >= left ? 1 : -1;
    robot.heading += robot.turn * elapsed * (near < .12 ? 5 : 2.6);
    const go = elapsed * .2 * Math.min(1, Math.max(0, rays[2] - .05) / .12);
    robot.px += Math.cos(robot.heading) * go; robot.py += Math.sin(robot.heading) * go;
    if (elapsed && robot.trail.push([robot.px, robot.py]) > 420) robot.trail.shift();

    ctx.fillStyle = '#2b5a9e';
    for (const [x, y, r] of spots) { ctx.beginPath(); ctx.arc(x * u, y * u, r * u, 0, TAU); ctx.fill(); }
    ctx.strokeStyle = 'rgba(94,231,255,.4)'; ctx.lineWidth = 2; ctx.beginPath();
    for (const [x, y] of robot.trail) ctx.lineTo(x * u, y * u);
    ctx.stroke();
    ctx.save(); ctx.translate(robot.px * u, robot.py * u); ctx.rotate(robot.heading);
    angles.forEach((a, i) => {
      const seen = rays[i] < REACH, x = Math.cos(a) * rays[i] * u, y = Math.sin(a) * rays[i] * u;
      ctx.strokeStyle = seen ? '#ff6fae' : 'rgba(255,200,107,.45)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(x, y); ctx.stroke();
      if (seen) { ctx.fillStyle = '#ff6fae'; ctx.beginPath(); ctx.arc(x, y, 4, 0, TAU); ctx.fill(); }
    });
    ctx.fillStyle = '#edf1ff'; ctx.fillRect(-10, -16, 14, 5); ctx.fillRect(-10, 11, 14, 5);      // wheels
    ctx.fillStyle = '#ffc86b'; ctx.beginPath(); ctx.roundRect(-15, -11, 30, 22, 7); ctx.fill();
    ctx.fillStyle = '#07101f'; ctx.beginPath(); ctx.arc(8, -4, 2.5, 0, TAU); ctx.arc(8, 4, 2.5, 0, TAU); ctx.fill();
    ctx.restore();
  });

  // PCB design: copper traces route themselves from a chip to the parts around it.
  animate($('art-pcb'), (ctx, w, h, time) => {
    const u = h / 250, cx = w / 2, cy = h / 2, t = reducedMotion ? 9 : (time * .9 + 1) % 11, out = Math.min(w * .4, 300 * u);
    const routes = [];
    for (const side of [-1, 1]) for (let i = 0; i < 5; i++) {
      const y = cy + (i - 2) * 16 * u, far = cy + (i - 2) * 42 * u, bend = 88 - Math.abs(i - 2) * 13;
      // Traces turn at 45 degrees, as they do on a real board.
      routes.push([[cx + side * 44 * u, y], [cx + side * bend * u, y], [cx + side * (bend * u + Math.abs(far - y)), far], [cx + side * out, far]]);
    }
    routes.forEach((points, n) => {
      const done = Math.max(0, Math.min(1, t - n * .6));
      const lengths = points.slice(1).map((p, i) => Math.hypot(p[0] - points[i][0], p[1] - points[i][1]));
      let left = done * lengths.reduce((a, b) => a + b, 0);
      ctx.strokeStyle = '#ffc86b'; ctx.lineWidth = 4 * u; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      if (done) {
        ctx.beginPath(); ctx.moveTo(...points[0]);
        for (let i = 0; i < lengths.length && left > 0; i++) {
          const part = Math.min(1, left / lengths[i]), [a, b] = [points[i], points[i + 1]];
          ctx.lineTo(a[0] + (b[0] - a[0]) * part, a[1] + (b[1] - a[1]) * part);
          left -= lengths[i];
        }
        ctx.stroke();
      }
      const [x, y] = points[3];                          // the pad each trace is heading for
      ctx.fillStyle = done === 1 ? '#ffc86b' : '#2f8b77'; ctx.beginPath(); ctx.arc(x, y, 9 * u, 0, TAU); ctx.fill();
      ctx.fillStyle = '#07231d'; ctx.beginPath(); ctx.arc(x, y, 4 * u, 0, TAU); ctx.fill();
      ctx.fillStyle = '#c9d3f7'; ctx.fillRect(points[0][0] - 8 * u, points[0][1] - 4 * u, 16 * u, 8 * u);
    });
    ctx.fillStyle = '#0a1412'; ctx.strokeStyle = '#c9d3f7'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(cx - 40 * u, cy - 48 * u, 80 * u, 96 * u, 6 * u); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#c9d3f7'; ctx.beginPath(); ctx.arc(cx - 26 * u, cy - 34 * u, 4 * u, 0, TAU); ctx.fill();
    ctx.lineCap = 'butt';
  });

  // Calculus 1: the slope at a point, and the area under the curve up to it.
  animate($('art-calc1'), (ctx, w, h, time) => {
    const f = x => .5 + .26 * Math.sin(x * 5.2) + .1 * Math.sin(x * 11), at = reducedMotion ? .6 : .5 - .42 * Math.cos(time * .5);
    const X = x => x * w, Y = v => h - v * h * .82, base = Y(0);
    ctx.fillStyle = 'rgba(94,231,255,.24)';
    const strip = 1 / 48;                                // the area, as thin strips
    for (let x = 0; x < at; x += strip) ctx.fillRect(X(x), Y(f(x)), X(strip) - 1.5, base - Y(f(x)));
    ctx.strokeStyle = '#5ee7ff'; ctx.lineWidth = 3; ctx.beginPath();
    for (let x = 0; x <= 1; x += .005) ctx.lineTo(X(x), Y(f(x)));
    ctx.stroke();
    const slope = (Y(f(at + .001)) - Y(f(at - .001))) / X(.002), reach = Math.min(90, w * .22) / Math.hypot(1, slope);
    ctx.strokeStyle = '#ffc86b'; ctx.beginPath();
    ctx.moveTo(X(at) - reach, Y(f(at)) - reach * slope); ctx.lineTo(X(at) + reach, Y(f(at)) + reach * slope); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(X(at), Y(f(at)), 6, 0, TAU); ctx.fill();
  });

  // Calculus 2: adding terms of a Taylor series until it matches a sine wave.
  animate($('art-calc2'), (ctx, w, h, time) => {
    const terms = reducedMotion ? 4 : 1 + Math.floor(time * .7) % 7, X = x => w / 2 + x / 8 * w / 2, Y = v => h * .48 - v * h * .25;
    const taylor = x => { let term = x, sum = x; for (let n = 1; n < terms; n++) sum += term *= -x * x / (2 * n * (2 * n + 1)); return sum; };
    for (const [curve, color, width] of [[Math.sin, '#7d5a9c', 7], [taylor, '#ff6fae', 3]]) {
      ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineJoin = 'round'; ctx.beginPath();
      for (let x = -8; x <= 8; x += .05) ctx.lineTo(X(x), Math.max(-20, Math.min(h + 20, Y(curve(x)))));
      ctx.stroke();
    }
    label(ctx, terms === 1 ? '1 term' : `${terms} terms`, 14, h - 14, '#ff9cc7', 'left');
  });

  // Physics 1: a thrown ball. Sideways speed stays the same; gravity changes the rest.
  animate($('art-phys1'), (ctx, w, h, time) => {
    const flight = 2.4, t = reducedMotion ? .8 : Math.min(flight, (time * .9) % (flight + .5)), ground = h * .86, peak = h * .66;
    const spot = s => [w * (.1 + .8 * s / flight), ground - peak * 4 * (s / flight) * (1 - s / flight)];
    ctx.strokeStyle = '#6d7fc4'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, ground + 11); ctx.lineTo(w, ground + 11); ctx.stroke();
    ctx.fillStyle = 'rgba(255,200,107,.4)';
    for (let s = 0; s < t; s += .15) { ctx.beginPath(); ctx.arc(...spot(s), 4, 0, TAU); ctx.fill(); }
    const [x, y] = spot(t), up = 1 - 2 * t / flight;
    const arrow = (dx, dy, color) => {
      const size = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
      if (size < 6) return;
      ctx.strokeStyle = ctx.fillStyle = color; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + dx, y + dy); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x + dx + 8 * Math.cos(a), y + dy + 8 * Math.sin(a));
      for (const side of [2.4, -2.4]) ctx.lineTo(x + dx + 7 * Math.cos(a + side), y + dy + 7 * Math.sin(a + side));
      ctx.fill();
    };
    arrow(36, 0, '#5ee7ff'); arrow(0, -52 * up, '#ff6fae');
    ctx.fillStyle = '#ffc86b'; ctx.beginPath(); ctx.arc(x, y, 11, 0, TAU); ctx.fill();
  });

  // Physics 2: field lines from a positive charge to a negative one, with charges riding along them.
  const linesFor = (w, h) => {
    const gap = Math.min(w * .22, h * .42), charges = [[w / 2 - gap, h / 2, 1], [w / 2 + gap, h / 2, -1]];
    return { charges, lines: Array.from({ length: 16 }, (_, i) => {
      const a = (i + .5) / 16 * TAU;
      let x = charges[0][0] + 14 * Math.cos(a), y = h / 2 + 14 * Math.sin(a);
      const line = [[x, y]];
      for (let n = 0; n < 900; n++) {                    // step along the direction of the field
        let ex = 0, ey = 0;
        for (const [cx, cy, q] of charges) { const d = Math.hypot(x - cx, y - cy) ** 3; ex += q * (x - cx) / d; ey += q * (y - cy) / d; }
        const size = Math.hypot(ex, ey); x += ex / size * 3; y += ey / size * 3; line.push([x, y]);
        if (Math.hypot(x - charges[1][0], y - charges[1][1]) < 14) break;
      }
      return line;
    }) };
  };
  let field;
  animate($('art-phys2'), (ctx, w, h, time) => {
    if (!field || field.w !== w || field.h !== h) field = { w, h, ...linesFor(w, h) };
    ctx.lineWidth = 1.6;
    for (const line of field.lines) {
      ctx.strokeStyle = 'rgba(127,216,196,.5)'; ctx.beginPath();
      for (const point of line) ctx.lineTo(...point);
      ctx.stroke();
      ctx.fillStyle = '#ffc86b';
      for (let n = Math.floor(time * 22) % 45; n < line.length; n += 45) { ctx.beginPath(); ctx.arc(...line[n], 2.6, 0, TAU); ctx.fill(); }
    }
    for (const [x, y, q] of field.charges) {
      ctx.fillStyle = q > 0 ? '#ff6fae' : '#5ee7ff'; ctx.beginPath(); ctx.arc(x, y, 14, 0, TAU); ctx.fill();
      ctx.fillStyle = '#07101f'; ctx.fillRect(x - 7, y - 1.5, 14, 3);
      if (q > 0) ctx.fillRect(x - 1.5, y - 7, 3, 14);
    }
  });
})();
