// A made-up qPCR plate you can break. The quality checks are the pipeline's own
// Python file, run in the browser by Pyodide the first time a well is changed.
(() => {
  const { $, loadScript, animate, el } = Site;
  const PYODIDE = 'https://cdn.jsdelivr.net/pyodide/v0.28.3/full/';
  const original = window.PLATE.wells, wells = original.map(w => ({ ...w }));
  const report = $('report'), status = $('python-status');
  const tools = { late: $('well-late'), melt: $('well-melt'), fix: $('well-fix') };
  let flags = window.PLATE.report, chosen = 1, python, job = 0;
  $('py-source').textContent = window.PLATE.qc_source;

  const buttons = wells.map((well, i) => {
    const button = el('button', { type: 'button', textContent: well.well });
    button.addEventListener('click', () => { chosen = i; render(); });
    return button;
  });
  $('plate').append(...buttons);

  // Does a flag point at this well? Replicate flags name "sample / target".
  const about = (flag, well) => flag.where === well.well || flag.where === `${well.sample} / ${well.target}`;
  const isLate = i => wells[i].ct !== null && wells[i].ct > groupMiddle(i) + 1.5;
  function groupMiddle(i) {
    const cts = original.filter(w => w.sample === wells[i].sample && w.target === wells[i].target).map(w => w.ct).sort((a, b) => a - b);
    return cts[Math.floor(cts.length / 2)];
  }

  function render() {
    wells.forEach((well, i) => {
      const own = flags.filter(f => about(f, well));
      const level = own.some(f => f.level === 'fail') ? 'fail' : own.length ? 'warn' : 'ok';
      buttons[i].className = level;
      buttons[i].setAttribute('aria-pressed', i === chosen);
      buttons[i].setAttribute('aria-label', `Well ${well.well}, ${level === 'fail' ? 'failed' : level === 'warn' ? 'warning' : 'passed'}`);
    });
    const well = wells[chosen], blank = well.ct === null;
    $('well-info').textContent = blank
      ? `Well ${well.well} is a blank control. Nothing should grow in it, and nothing did.`
      : `Well ${well.well} (${well.sample}, ${well.target}) crossed the threshold at cycle ${well.ct.toFixed(1)} and melted at ${well.tm.toFixed(1)} °C.`;
    tools.late.disabled = blank || isLate(chosen);
    tools.melt.disabled = blank || well.tm > 83;
    tools.fix.disabled = blank || !(isLate(chosen) || well.tm > 83);
    report.replaceChildren(...(flags.length ? flags.map(f => el('div', { className: f.level },
      el('span', { className: 'tag', textContent: f.level === 'fail' ? 'Fail' : 'Warn' }),
      el('span', { textContent: `${f.where}: ${f.message}` }))) : [el('p', { textContent: 'All checks passed.' })]));
    redraw();
  }

  async function startPython() {
    status.textContent = 'Downloading Python. This takes a few seconds the first time.';
    await loadScript(PYODIDE + 'pyodide.js');
    const py = await loadPyodide({ indexURL: PYODIDE });
    status.textContent = 'Python is running. Loading pandas.';
    await py.loadPackage('pandas');
    py.FS.mkdirTree('/home/pyodide/qpcr');
    py.FS.writeFile('/home/pyodide/qpcr/__init__.py', '');
    py.FS.writeFile('/home/pyodide/qpcr/qc.py', window.PLATE.qc_source);
    py.FS.writeFile('/home/pyodide/check_plate.py', window.PLATE.check_source);
    return py.pyimport('check_plate');
  }

  async function recheck() {
    const mine = ++job;
    report.classList.add('busy');
    try {
      const checker = await (python ||= startPython());
      if (mine !== job) return;
      const start = performance.now();
      flags = JSON.parse(checker.check(JSON.stringify(wells)));
      status.textContent = `Checked live in Python, in ${Math.max(1, Math.round(performance.now() - start))} ms.`;
    } catch {
      python = undefined;
      if (mine === job) status.textContent = 'Python could not load here, so this report is from before your change. Check your connection and change a well to try again.';
    }
    if (mine !== job) return;
    report.classList.remove('busy');
    render();
  }

  function change(edit) { edit(wells[chosen]); render(); recheck(); }
  tools.late.addEventListener('click', () => change(w => { w.ct = +(w.ct + 3).toFixed(3); }));
  tools.melt.addEventListener('click', () => change(w => { w.tm = +(w.tm + 6).toFixed(2); }));
  tools.fix.addEventListener('click', () => change(w => {
    if (isLate(chosen)) w.ct = +(w.ct - 3).toFixed(3);
    if (w.tm > 83) w.tm = +(w.tm - 6).toFixed(2);
  }));

  // Growth curves: a slow S shape that crosses the threshold at each well's Ct.
  const shown = wells.map(w => w.ct);
  const redraw = animate($('curves'), (ctx, w, h, time, elapsed) => {
    const left = 4, base = h - 26, tall = base - 12, reveal = elapsed ? Math.min(40, time * 22) : 40;
    const x = cycle => left + (cycle / 40) * (w - left - 8), midShift = Math.log2(2 / .2 - 1);
    ctx.font = '500 14px "IBM Plex Sans", sans-serif';
    ctx.fillStyle = '#e2c4dd';
    for (let cycle = 10; cycle <= 30; cycle += 10) { ctx.textAlign = 'center'; ctx.fillText(`cycle ${cycle}`, x(cycle), h - 5); }
    ctx.textAlign = 'start';
    const line = base - .1 * tall;
    ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.setLineDash([5, 5]); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(left, line); ctx.lineTo(w, line); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillText('threshold', left, line - 8);
    wells.forEach((well, i) => {
      if (well.ct === null) return;
      shown[i] += (well.ct - shown[i]) * (elapsed ? Math.min(1, elapsed * 6) : Site.reducedMotion ? 1 : 0);
      const picked = i === chosen;
      ctx.strokeStyle = picked ? '#fff' : buttons[i].className === 'fail' ? '#ff5d6c' : '#7fd8c4';
      ctx.globalAlpha = picked ? 1 : .6;
      ctx.lineWidth = picked ? 3 : 1.6;
      ctx.beginPath();
      for (let cycle = 0; cycle <= reveal; cycle += .5)
        ctx.lineTo(x(cycle), base - tall / (1 + 2 ** (shown[i] + midShift - cycle)));
      ctx.stroke();
      ctx.globalAlpha = 1;
    });
  });
  render();
})();
