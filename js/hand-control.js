// A finger motor under feedback control. A simplified model made for this page.
(() => {
  const { $, animate, reducedMotion } = Site;
  const NS = 'http://www.w3.org/2000/svg';
  const grip = $('grip'), damping = $('damping'), object = $('object');
  const fingers = [[50, 60], [76, 72], [102, 74], [128, 62]].map(([x, length]) => {
    const parts = [0, 1].map(() => $('fingers').appendChild(document.createElementNS(NS, 'rect')));
    parts.forEach(p => { p.setAttribute('x', x); p.setAttribute('width', 22); p.setAttribute('rx', 8); });
    return { parts, length };
  });
  let angle = 0, speed = 0, history = [], text = '';
  const LIMIT = 55;                                    // where the fingers meet the ball

  function step(dt) {
    // The controller: push toward the target, and brake in proportion to speed.
    const target = +grip.value, error = target - angle, push = 60 * error - (+damping.value) * speed;
    speed += push * dt;
    angle += speed * dt;
    if (object.checked && angle > LIMIT) { angle = LIMIT; speed = Math.min(0, speed); }
    angle = Math.max(0, Math.min(100, angle));
  }

  function pose() {
    const bend = angle / 90;
    fingers.forEach(({ parts: [lower, upper], length }) => {
      const low = length * .58 * (1 - .62 * bend), high = length * .42 * (1 - .7 * bend);
      lower.setAttribute('y', 106 - low); lower.setAttribute('height', low);
      upper.setAttribute('y', 106 - low - high); upper.setAttribute('height', high + 3);
    });
    $('thumb').setAttribute('transform', `rotate(${bend * 34} 32 150)`);
    $('ball').style.display = object.checked ? '' : 'none';
    const held = object.checked && +grip.value > LIMIT && angle >= LIMIT - 1;
    const say = held ? 'The fingers have met the ball. The motor holds there and doesn\u2019t crush it.'
      : Math.abs(+grip.value - angle) < 2 && Math.abs(speed) < 6 ? 'On target.' : 'Moving to the target.';
    if (say !== text) $('hand-text').textContent = text = say;
  }

  const redraw = animate($('response'), (ctx, w, h, time, elapsed) => {
    for (let left = reducedMotion ? 3 : elapsed; left > 0; left -= 1 / 240) {
      step(1 / 240);
      if (history.push([+grip.value, angle]) > 960) history.shift();
    }
    pose();
    const y = v => h - 26 - v / 110 * (h - 50), x = i => w - (history.length - i) / 960 * w;
    ctx.strokeStyle = 'rgba(255,255,255,.16)'; ctx.lineWidth = 1;
    for (const v of [0, 45, 90]) { ctx.beginPath(); ctx.moveTo(0, y(v)); ctx.lineTo(w, y(v)); ctx.stroke(); }
    [[0, '#ffc86b', [7, 6]], [1, '#7fd8c4', []]].forEach(([k, color, dash]) => {
      ctx.strokeStyle = color; ctx.lineWidth = k ? 3 : 2; ctx.setLineDash(dash); ctx.beginPath();
      for (let i = 0; i < history.length; i += 2) ctx.lineTo(x(i), y(history[i][k]));
      ctx.stroke();
    });
    ctx.setLineDash([]);
    ctx.font = '500 15px "IBM Plex Sans", sans-serif'; ctx.textAlign = 'left';
    ctx.fillStyle = '#ffc86b'; ctx.fillText('target', 2, 16);
    ctx.fillStyle = '#7fd8c4'; ctx.fillText('finger', 60, 16);
    ctx.fillStyle = '#b8d8d1'; ctx.textAlign = 'right'; ctx.fillText('last 4 seconds', w - 2, h - 5);
  });
  for (const input of [grip, damping, object]) input.addEventListener('input', () => { if (reducedMotion) redraw(); });
})();
