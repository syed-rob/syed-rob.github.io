// Clouds of points in the shape of things. Each function returns one point
// [x, y, z, brightness], and is called thousands of times with fresh random numbers.
// x is right, y is up, z is toward you, and everything fits in a ball of radius 1.
window.Shapes = (() => {
  const { sin, cos, abs, exp, sqrt, PI } = Math, TAU = PI * 2;
  const rand = (a = 0, b = 1) => a + (b - a) * Math.random();
  const onBall = () => { const y = rand(-1, 1), a = rand(0, TAU), r = sqrt(1 - y * y); return [r * cos(a), y, r * sin(a)]; };

  // Seen from the side: x runs from the back of the head to the front, z from left to right.
  function brain() {
    const pick = Math.random();
    if (pick < .1) {                                     // cerebellum, with its fine stripes
      const [x, y, z] = onBall(), stripe = .5 + .5 * sin(y * 34 + x * 3);
      return [-.56 + x * .3, -.47 + y * .2, z * .44, .15 + .75 * stripe];
    }
    if (pick < .14) {                                    // brain stem
      const a = rand(0, TAU), t = rand();
      return [-.2 - t * .1 + .1 * cos(a) * (1 - t * .3), -.42 - t * .5, .1 * sin(a) * (1 - t * .3), .35];
    }
    // The folds: waves bent by other waves, so the lines wander like the real thing.
    // Points gather on top of each fold and leave the grooves dark.
    let x, y, z, fold;
    do {
      [x, y, z] = onBall();
      const bend = 1.7 * sin(3.1 * x + 2.2 * y) + 1.3 * sin(4.3 * y - 2.4 * z) + sin(5 * z + 3 * x);
      fold = abs(sin(7.5 * x + 4 * y * sin(2 * x + 1) + bend * 1.4 + 3 * abs(z)));
    } while (Math.random() > .1 + .9 * fold ** 4);
    let r = .93 + .07 * fold;
    r -= .3 * exp(-((z / .09) ** 2)) * Math.max(0, y + .35);                 // the gap between the halves
    r -= .1 * exp(-(((y + .12 - x * .28) / .05) ** 2)) * (abs(z) > .3 && x > -.35 ? 1 : 0);   // the groove above the temple
    let py = y * .72 * r;
    if (py < -.3) py = -.3 + (py + .3) * (x > -.35 && x < .55 && abs(z) > .25 ? .75 : .22);   // flat underside, temples hang lower
    return [x * r * (1 - .1 * Math.max(0, x)), py + .08, z * .74 * r, .1 + .8 * fold ** 3];
  }

  // A finger or arm bone: points on a tube with round ends.
  function tube(from, to, r0, r1) {
    const t = rand(-.06, 1.06), k = Math.min(1, Math.max(0, t)), r = (r0 + (r1 - r0) * k) * (t < 0 || t > 1 ? .75 : 1), a = rand(0, TAU);
    const d = to.map((v, i) => v - from[i]), n = Math.hypot(...d), u = d.map(v => v / n);
    const side = abs(u[2]) < .9 ? [u[1], -u[0], 0] : [0, u[2], -u[1]], m = Math.hypot(...side), p = side.map(v => v / m);
    const q = [u[1] * p[2] - u[2] * p[1], u[2] * p[0] - u[0] * p[2], u[0] * p[1] - u[1] * p[0]];
    const joint = exp(-((Math.min(abs(t), abs(1 - t)) / .07) ** 2));
    return [0, 1, 2].map(i => from[i] + d[i] * t + (p[i] * cos(a) + q[i] * sin(a)) * r).concat(.36 + .64 * joint);
  }
  // A hand with every finger bent by the same amount: 0 is open, 1 is a fist.
  const handAt = bend => {
    const bones = [];
    [[-.27, .16, .5, -.13], [-.09, .2, .58, -.03], [.09, .18, .54, .06], [.26, .1, .43, .17]].forEach(([x, y, length, lean]) => {
      let at = [x, y, 0], angle = .12;
      [.46, .31, .23].forEach((part, i) => {
        angle += bend * [1.35, 1.5, 1.1][i];
        const size = length * part * 1.25, to = [at[0] + lean * size, at[1] + cos(angle) * size, at[2] + sin(angle) * size];
        bones.push([at, to, .09 - i * .012, .08 - i * .013, size]);
        at = to;
      });
    });
    let at = [-.3, -.3, .05];
    [[-.27, .24, .06], [-.13, .24, .05], [-.05, .19, .04]].forEach(([x, y, z], i) => {
      const to = [at[0] + x * (1 - bend * [.2, 1.6, 4][i]), at[1] + y * (1 - bend * .25), at[2] + z + bend * .17];
      bones.push([at, to, .095 - i * .013, .085 - i * .013, .32]);
      at = to;
    });
    bones.push([[0, -.52, 0], [0, -1, 0], .17, .2, .6]);
    const total = bones.reduce((sum, b) => sum + b[4], 0);
    return () => {
      if (Math.random() < .4) {                          // the palm, a rounded box
        const [x, y, z] = onBall(), box = v => Math.sign(v) * abs(v) ** .45;
        const ridge = exp(-((((x * 2.2 + 9) % 1 - .5) / .16) ** 2));
        return [box(x) * (.34 + .03 * y), -.18 + box(y) * .38, box(z) * .11, .3 + .5 * ridge];
      }
      let left = rand(0, total);
      for (const [a, b, r0, r1, size] of bones) if ((left -= size) <= 0) return tube(a, b, r0, r1);
      return tube(...bones[0]);
    };
  };

  // DNA: two strands and the rungs between them.
  const helixAt = (cx, size, spin) => {
    const t = rand(-1, 1), a = t * 7.5 + spin, pick = Math.random();
    if (pick < .3) {
      const rung = Math.round(t * 13) / 13, b = rung * 7.5 + spin, k = rand(-1, 1);
      return [cx + size * k * cos(b), rung * .98, size * k * sin(b), abs(k) < .06 ? .1 : .5];
    }
    const side = pick < .65 ? 0 : PI, wide = .035;
    return [cx + size * cos(a + side) + rand(-wide, wide), t + rand(-wide, wide), size * sin(a + side) + rand(-wide, wide), .95];
  };
  const helix = () => helixAt(0, .4, 0);
  const helices = () => Math.random() < .5 ? helixAt(-.52, .3, 0) : helixAt(.52, .3, 1.5);

  // Brain rhythms as a landscape: frequency runs across, time runs back, height is power.
  const landAt = alpha => () => {
    const x = rand(-1, 1), z = Math.round(rand(-1, 1) * 13) / 13, hz = (x + 1) * 17;
    const rough = .06 * sin(z * 21 + x * 15) * sin(x * 31 + z * 9) + .03 * sin(z * 47 + x * 70);
    const high = .55 * exp(-hz / 5) + alpha * (.75 + .25 * sin(z * 7)) * exp(-(((hz - 10) / 2.1) ** 2)) + rough;
    return [x * 1.25, high - .35, z * .85, .4 + Math.min(.6, Math.max(0, high) * .9)];
  };

  // Words, drawn on a hidden canvas and given some depth.
  const wordAt = text => {
    let spots;
    return () => {
      if (!spots) {
        const c = document.createElement('canvas'), ctx = c.getContext('2d', { willReadFrequently: true });
        c.width = 400; c.height = 200; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.font = '800 150px "Bricolage Grotesque", "Avenir Next", system-ui, sans-serif';
        ctx.fillText(text, 200, 108, 390);
        const { data } = ctx.getImageData(0, 0, 400, 200);
        const on = (x, y) => data[(y * 400 + x) * 4 + 3] > 128;
        spots = [];
        for (let y = 1; y < 199; y++) for (let x = 1; x < 399; x++) if (on(x, y)) {
          const edge = !on(x - 1, y) || !on(x + 1, y) || !on(x, y - 1) || !on(x, y + 1);
          for (let n = edge ? 6 : 1; n; n--) spots.push([x, y, edge]);
        }
      }
      const [x, y, edge] = spots[Math.floor(rand(0, spots.length))];
      return [(x + rand() - 200) / 190, (100 - y + rand()) / 190, edge ? rand(-.14, .14) : Math.random() < .5 ? -.14 : .14, edge ? .9 : .3];
    };
  };

  return { brain, open: handAt(.08), fist: handAt(.92), helix, helices, calm: landAt(.12), alpha: landAt(1),
    tags: wordAt('</>'), js: wordAt('JS'), sql: wordAt('SQL'), c: wordAt('C'), python: wordAt('Python') };
})();
