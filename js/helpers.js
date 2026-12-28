// Small helpers shared by every demo on the page.
window.Site = (() => {
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Pages in projects/ sit one folder down, so find files from this script's own address.
  const root = new URL('..', document.currentScript.src).href;

  // Text saved by tools/build_data.py back into numbers, one signed byte each.
  function unpack(base64) {
    const text = atob(base64), out = new Int8Array(text.length);
    for (let i = 0; i < text.length; i++) out[i] = text.charCodeAt(i) << 24 >> 24;
    return out;
  }

  function bytes(base64) {
    return Uint8Array.from(atob(base64), c => c.charCodeAt(0));
  }

  // Load a script once, only when a demo needs it.
  const loading = {};
  function loadScript(src) {
    return loading[src] ||= new Promise((resolve, reject) => {
      const tag = document.createElement('script');
      tag.src = src.startsWith('http') ? src : root + src;
      tag.onload = resolve;
      tag.onerror = () => { delete loading[src]; reject(new Error('Could not load ' + src)); };
      document.head.append(tag);
    });
  }

  // Run a function the first time an element comes near the screen.
  function whenNear(element, run) {
    const watcher = new IntersectionObserver(entries => {
      if (!entries.some(e => e.isIntersecting)) return;
      watcher.disconnect();
      run();
    }, { rootMargin: '500px' });
    watcher.observe(element);
  }

  // Call draw(ctx, width, height, seconds, elapsed) every frame while the
  // canvas is on screen. With reduced motion, or still: true, draw one frame instead.
  // The returned function redraws right away.
  // With ctx given (a WebGL one), draw clears the canvas itself.
  function animate(canvas, draw, { still = false, ctx = canvas.getContext('2d') } = {}) {
    const flat = ctx.setTransform;
    let width = 0, height = 0, visible = false, time = 0, last = 0, frame = 0;
    const paint = elapsed => {
      if (!width) return;
      if (flat) ctx.clearRect(0, 0, width, height);
      draw(ctx, width, height, time, elapsed);
    };
    const tick = now => {
      const elapsed = Math.max(0, Math.min(.05, (now - last) / 1000));
      last = now;
      time += elapsed;
      paint(elapsed);
      frame = visible ? requestAnimationFrame(tick) : 0;
    };
    new ResizeObserver(() => {
      const box = canvas.getBoundingClientRect(), sharp = Math.min(devicePixelRatio || 1, 2);
      width = box.width; height = box.height;
      canvas.width = Math.round(width * sharp); canvas.height = Math.round(height * sharp);
      if (flat) ctx.setTransform(sharp, 0, 0, sharp, 0, 0);
      paint(0);
    }).observe(canvas);
    if (!reducedMotion && !still) new IntersectionObserver(entries => {
      visible = entries[entries.length - 1].isIntersecting;
      if (visible && !frame) { last = performance.now(); frame = requestAnimationFrame(tick); }
    }).observe(canvas);
    return () => paint(0);
  }

  const el = (tag, props = {}, ...children) => {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...children);
    return node;
  };

  return { reducedMotion, unpack, bytes, loadScript, whenNear, animate, el, $: id => document.getElementById(id) };
})();
