// The parts every page shares: menu highlight, neurons, email button and GitHub list.
(() => {
  const { $, el, animate } = Site;

  if ($('neurons')) {
    const cells = Array.from({ length: 70 }, (_, i) => ({ x: Math.random(), y: Math.random(), drift: i * 2.4, glow: 0 }));
    animate($('neurons'), (ctx, w, h, time, elapsed) => {
      if (Math.random() < elapsed * 2) cells[Math.floor(Math.random() * cells.length)].glow = 1;
      const spots = cells.map(c => [c.x * w + 14 * Math.sin(time * .4 + c.drift), c.y * h + 14 * Math.cos(time * .33 + c.drift)]);
      const reach = 150, fade = w > 860 ? x => .15 + .85 * Math.min(1, Math.max(0, x / w - .35) * 2.2) : () => .35;
      spots.forEach(([x, y], i) => {
        for (let j = i + 1; j < spots.length; j++) {
          const d = Math.hypot(x - spots[j][0], y - spots[j][1]);
          if (d > reach) continue;
          if (cells[i].glow > .6 && cells[j].glow < .05 && Math.random() < elapsed * .8) cells[j].glow = 1;
          ctx.globalAlpha = (1 - d / reach) * (.35 + .65 * Math.max(cells[i].glow, cells[j].glow)) * fade(x);
          ctx.strokeStyle = '#ff6fae';
          ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(...spots[j]); ctx.stroke();
        }
        ctx.globalAlpha = fade(x);
        ctx.fillStyle = cells[i].glow > .3 ? '#ffe1ee' : '#ff6fae';
        ctx.beginPath(); ctx.arc(x, y, 2.5 + 4 * cells[i].glow, 0, 7); ctx.fill();
        cells[i].glow *= Math.exp(-elapsed * 2);
      });
      ctx.globalAlpha = 1;
    });
  }

  // Project cards lean toward the pointer.
  if (!Site.reducedMotion) document.querySelectorAll('.card').forEach(card => {
    card.addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse') return;
      const box = card.getBoundingClientRect(), x = (e.clientX - box.left) / box.width - .5, y = (e.clientY - box.top) / box.height - .5;
      card.style.transform = `perspective(900px) rotateX(${-y * 7}deg) rotateY(${x * 7}deg) scale(1.015)`;
    });
    card.addEventListener('pointerleave', () => { card.style.transform = ''; });
  });

  if ($('copy-email')) $('copy-email').addEventListener('click', async e => {
    try {
      await navigator.clipboard.writeText($('email').textContent);
      e.target.textContent = 'Copied';
    } catch {
      getSelection().selectAllChildren($('email'));
      e.target.textContent = 'Selected, now copy it';
    }
    setTimeout(() => { e.target.textContent = 'Copy email'; }, 2500);
  });

  // Live list of public repositories. If GitHub can't be reached, the links
  // already in the page stay.
  if ($('repos')) fetch('https://api.github.com/users/syed-rob/repos?per_page=100&sort=pushed')
    .then(r => r.ok ? r.json() : Promise.reject())
    .then(repos => repos.filter(r => !r.fork && r.size && r.name !== 'syed-rob').slice(0, 5))
    .then(repos => {
      if (!repos.length) return;
      $('repos').replaceChildren(...repos.map(r => {
        const when = new Date(r.pushed_at).toLocaleDateString(undefined, { month: 'short', year: 'numeric' });
        const link = el('a', { href: `https://github.com/syed-rob/${encodeURIComponent(r.name)}`, target: '_blank', rel: 'noopener', textContent: r.name });
        return el('li', {}, link, el('br'), el('span', { textContent: r.description || '' }), el('br'),
          el('span', { textContent: `${r.language ? r.language + ', ' : ''}updated ${when}` }));
      }));
    }).catch(() => {});

  // Underline the section being read, in the top menu or a project page's own menu.
  const links = [...document.querySelectorAll('nav a[href^="#"]')];
  const mark = () => {
    const passed = links.filter(a => document.querySelector(a.hash).getBoundingClientRect().top < innerHeight * .4);
    links.forEach(a => a.classList.toggle('on', a === passed[passed.length - 1]));
  };
  if (links.length) { addEventListener('scroll', mark, { passive: true }); mark(); }
})();
