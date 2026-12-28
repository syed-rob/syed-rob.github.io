// Draws the point clouds from shapes.js on the graphics card, and flows one into the next.
// <canvas data-shapes="brain open" data-colors="#ff6fae #5ee7ff" data-points="16000">
(() => {
  const { animate, reducedMotion } = Site;
  const HOLD = 6, FLOW = 2.6;                            // seconds on each shape, and between shapes

  const VERTEX = `
    attribute vec4 a, b;             // where this point sits in the old and new shape, and how bright
    attribute float seed;
    uniform float mixed, time, zoom, sharp, narrow;
    uniform vec2 turn, middle, pointer;
    uniform vec3 colorA, colorB;
    varying vec4 color;
    void main() {
      float m = smoothstep(0., 1., clamp(mixed * 1.7 - seed * .7, 0., 1.));
      vec4 s = mix(a, b, m);
      // On the way, points swirl outward instead of moving in straight lines.
      float loose = sin(m * 3.14159);
      s.xyz += loose * .5 * vec3(sin(seed * 91. + time), cos(seed * 57. + time * .8), sin(seed * 33. - time));
      s.xyz *= 1. + .012 * sin(time * 1.6 + seed * 6.28);
      float cy = cos(turn.x), sy = sin(turn.x), cx = cos(turn.y), sx = sin(turn.y);
      vec3 p = vec3(s.x * cy + s.z * sy, s.y, -s.x * sy + s.z * cy);
      p = vec3(p.x, p.y * cx - p.z * sx, p.y * sx + p.z * cx);
      float lens = 1. / (1.0 - p.z * .28);
      vec2 at = p.xy * lens * zoom;
      // The pointer pushes points away and lights them up.
      vec2 away = at - pointer;
      float touch = exp(-dot(away, away) * 26.);
      at += away * touch * .55;
      gl_Position = vec4(at.x * narrow + middle.x, at.y + middle.y, 0., 1.);
      // Signals: bright waves that travel through the shape.
      float wave = pow(.5 + .5 * sin(s.x * 3.2 + s.y * 2.1 + s.z * 2.6 - time * 1.9), 40.)
                 + pow(.5 + .5 * sin(s.z * 3.7 - s.y * 3.3 + s.x * 1.4 - time * 1.3 + 2.), 50.);
      float near = smoothstep(-1., 1., p.z);
      float light = s.w * (.16 + .62 * near) + wave * (.2 + .4 * near) + touch * .7 + loose * .25;
      color = vec4(mix(colorA, colorB, clamp(.5 + s.y * .62 + s.x * .3, 0., 1.)) + wave * .25 + touch * .15, light);
      gl_PointSize = sharp * lens * (1.15 + seed * .9 + wave * 1.1 + touch * 1.4);
    }`;
  const FRAGMENT = `
    precision mediump float;
    varying vec4 color;
    void main() {
      float d = length(gl_PointCoord - .5) * 2.;
      gl_FragColor = vec4(color.rgb, 1.) * color.a * smoothstep(1., .25, d);
    }`;

  const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
  function cloud(name, count) {
    const out = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) out.set(Shapes[name](), i * 4);
    return out;
  }

  function start(canvas) {
    const names = canvas.dataset.shapes.split(' '), small = matchMedia('(max-width: 860px)').matches;
    const count = Math.round(+canvas.dataset.points * (small ? .55 : 1));
    const clouds = names.map(name => cloud(name, count)), colors = canvas.dataset.colors.split(' ').map(rgb);
    const rest = +(canvas.dataset.turn || 0), sway = +(canvas.dataset.sway || .55), tilt = +(canvas.dataset.tilt || .12);
    let shape = 0, flow = 1, held = 0, dragX = 0, dragY = 0, grab = null, pointer = [9, 9];

    const say = canvas.dataset.says && document.getElementById(canvas.dataset.says);
    function next() {
      if (names.length < 2 || flow < 1) return;
      shape = (shape + 1) % names.length; flow = 0; held = 0; load();
      if (say) say.textContent = say.dataset[names[shape]] || '';
    }

    // Drag to turn, tap to move to the next shape.
    const place = e => {
      const box = canvas.getBoundingClientRect(), [mx, my] = middle(box.width, box.height);
      return [((e.clientX - box.left) / box.width * 2 - 1 - mx) * box.width / box.height, 1 - (e.clientY - box.top) / box.height * 2 - my];
    };
    canvas.addEventListener('pointermove', e => {
      if (e.pointerType === 'mouse') pointer = place(e);
      if (!grab) return;
      dragX += (e.clientX - grab.x) * .008; dragY = Math.max(-1, Math.min(1, dragY + (e.clientY - grab.y) * .005));
      grab = { x: e.clientX, y: e.clientY, far: grab.far + Math.abs(e.movementX) + Math.abs(e.movementY) };
      if (reducedMotion) redraw();
    });
    canvas.addEventListener('pointerleave', () => { pointer = [9, 9]; });
    if (!canvas.closest('a')) {
      canvas.addEventListener('pointerdown', e => { grab = { x: e.clientX, y: e.clientY, far: 0 }; canvas.setPointerCapture(e.pointerId); });
      canvas.addEventListener('pointerup', () => { if (grab && grab.far < 6) { next(); if (reducedMotion) { flow = 1; redraw(); } } grab = null; });
      canvas.addEventListener('pointercancel', () => { grab = null; });
    }
    // Wide canvases can push the shape to one side, to leave room for text.
    const middle = (w, h) => !small && w / h > 1.15 ? [+(canvas.dataset.x || 0), 0] : [0, 0];
    const fit = (w, h) => Math.min(+(canvas.dataset.zoom || .8), w / h * .82);

    function tick(time, elapsed) {
      if (flow < 1) flow = Math.min(1, flow + elapsed / FLOW);
      else if ((held += elapsed) > HOLD && !grab) next();
      return [rest + dragX + (sway > 3 ? time * .35 : sway * Math.sin(time * .3)), tilt + dragY];
    }

    const gl = canvas.getContext('webgl', { alpha: true, antialias: false, powerPreference: 'low-power' });
    let load, redraw;
    if (!gl) {                                           // no graphics card: fewer points, plain drawing
      load = () => {};
      redraw = animate(canvas, (ctx, w, h, time, elapsed) => {
        const [ty, tx] = tick(time, elapsed), old = clouds[(shape + names.length - 1) % names.length], now = clouds[shape];
        const zoom = fit(w, h) * h / 2, [mx, my] = middle(w, h), m = flow * flow * (3 - 2 * flow);
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = canvas.dataset.colors.split(' ')[0];
        for (let i = 0; i < count * 4; i += 16) {
          const [x, y, z, light] = [0, 1, 2, 3].map(k => old[i + k] + (now[i + k] - old[i + k]) * m);
          const px = x * Math.cos(ty) + z * Math.sin(ty), pz = z * Math.cos(ty) - x * Math.sin(ty);
          const py = y * Math.cos(tx) - pz * Math.sin(tx), lens = 1 / (1 - pz * .28);
          ctx.globalAlpha = Math.min(1, .15 + light * (.5 + pz * .4));
          ctx.fillRect(w / 2 * (1 + mx) + px * lens * zoom, h / 2 * (1 - my) - py * lens * zoom, 1.8, 1.8);
        }
        ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
      });
      return;
    }

    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source); gl.compileShader(shader); gl.attachShader(program, shader);
    }
    gl.linkProgram(program); gl.useProgram(program);
    const at = name => gl.getUniformLocation(program, name);
    const spots = Object.fromEntries(['mixed', 'time', 'zoom', 'sharp', 'narrow', 'turn', 'middle', 'pointer', 'colorA', 'colorB'].map(n => [n, at(n)]));
    const upload = data => {
      const buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      return buffer;
    };
    const read = (name, size, buffer) => {               // which buffer an input reads from
      const slot = gl.getAttribLocation(program, name);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.enableVertexAttribArray(slot); gl.vertexAttribPointer(slot, size, gl.FLOAT, false, 0, 0);
    };
    const buffers = clouds.map(upload);
    read('seed', 1, upload(Float32Array.from({ length: count }, Math.random)));
    load = () => {
      read('a', 4, buffers[(shape + names.length - 1) % names.length]);
      read('b', 4, buffers[shape]);
    };
    load();
    gl.uniform3fv(spots.colorA, colors[0]); gl.uniform3fv(spots.colorB, colors[1]);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);   // light adds up where points overlap

    redraw = animate(canvas, (_, w, h, time, elapsed) => {
      const sharp = canvas.width / w, zoom = fit(w, h), turn = tick(time, elapsed);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform1f(spots.mixed, flow); gl.uniform1f(spots.time, time + 4); gl.uniform1f(spots.zoom, zoom);
      gl.uniform1f(spots.sharp, sharp * Math.max(1.15, h * zoom / 330)); gl.uniform1f(spots.narrow, h / w);
      gl.uniform2fv(spots.turn, turn); gl.uniform2fv(spots.middle, middle(w, h)); gl.uniform2fv(spots.pointer, pointer);
      gl.drawArrays(gl.POINTS, 0, count);
    }, { ctx: gl });
  }

  // Words need the page's font, so wait for it (or a moment) before making any shapes.
  Promise.race([document.fonts.load('800 150px "Bricolage Grotesque"'), new Promise(done => setTimeout(done, 1500))]).catch(() => {})
    .then(() => document.querySelectorAll('canvas[data-shapes]').forEach(canvas => Site.whenNear(canvas, () => start(canvas))));
})();
