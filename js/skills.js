// The skills map: every line joins a skill to a project that uses it.
(() => {
  const { $, el } = Site;
  const PROJECTS = ['EEG app', 'EEG board', 'qPCR pipeline', 'Robotic hand', 'Lab research', 'This site'];
  const LINKS = ['projects/eeg-decoder.html', 'projects/eeg-board.html', 'projects/qpcr-pipeline.html',
    'projects/prosthetic-hand.html', '#research', 'projects/this-site.html'];
  const COLORS = ['#5ee7ff', '#ffc86b', '#ff6fae', '#7fd8c4', '#b9a2ff', '#8fb4ff'];
  // 1 = the project uses the skill, in PROJECTS order.
  const SKILLS = {
    'Languages': {
      'Python': [1, 1, 1, 0, 1, 1], 'SQL': [1, 0, 0, 0, 0, 1], 'C / C++': [0, 1, 0, 1, 0, 1],
      'JavaScript, HTML, CSS': [0, 0, 0, 0, 0, 1],
    },
    'Backend and web': {
      'REST APIs, FastAPI': [1, 0, 0, 0, 0, 0], 'SQLite': [1, 0, 0, 0, 0, 1],
      'Streamlit, Plotly': [1, 0, 0, 0, 0, 0], 'AI agents (Claude API)': [1, 0, 0, 0, 0, 0],
    },
    'Data and machine learning': {
      'NumPy': [1, 1, 1, 0, 0, 1], 'pandas': [0, 0, 1, 0, 0, 1], 'SciPy': [1, 1, 0, 0, 0, 0],
      'scikit-learn': [0, 1, 0, 0, 0, 0], 'Matplotlib': [1, 1, 1, 0, 0, 0],
      'Computer vision': [0, 0, 0, 0, 1, 0],
    },
    'Tools and hardware': {
      'Testing (pytest)': [1, 1, 1, 0, 0, 1], 'Git, GitHub Actions': [1, 0, 1, 0, 0, 1],
      'Claude Code': [1, 0, 0, 0, 0, 1], 'Arduino, ESP32': [0, 1, 0, 0, 0, 0],
      'SPICE simulation': [0, 1, 0, 0, 0, 0],
      'Motor control': [0, 0, 0, 1, 0, 0], 'SolidWorks, 3D printing': [0, 0, 0, 0, 1, 0],
    },
  };

  // ------------------------------------------------------------ the map ----
  const NS = 'http://www.w3.org/2000/svg', svg = $('skill-map');
  const add = (parent, tag, attributes, text) => {
    const node = document.createElementNS(NS, tag);
    for (const name in attributes) node.setAttribute(name, attributes[name]);
    if (text) node.textContent = text;
    parent.append(node);
    return node;
  };
  const all = Object.values(SKILLS).flatMap(group => Object.entries(group));
  const half = Math.ceil(all.length / 2), W = 1160, H = 660;
  const lines = add(svg, 'g', {}), nodes = [];
  const centers = PROJECTS.map((_, p) => [W / 2 + (p % 2 ? 74 : -74), 62 + p * (H - 124) / (PROJECTS.length - 1)]);

  all.forEach(([name, uses], i) => {
    const left = i < half, row = left ? i : i - half, count = left ? half : all.length - half;
    const y = 36 + row * (H - 72) / (count - 1), x = left ? 236 : W - 236;
    uses.forEach((used, p) => {
      if (!used) return;
      const [cx, cy] = centers[p], bend = (x + cx) / 2;
      add(lines, 'path', { d: `M${x} ${y} C${bend} ${y} ${bend} ${cy} ${cx} ${cy}`, stroke: COLORS[p], 'data-p': p, 'data-s': i });
    });
    const g = add(svg, 'g', { class: 'skill', tabindex: 0, 'data-s': i });
    add(g, 'rect', { x: left ? 0 : x, y: y - 24, width: 236, height: 48, fill: 'transparent' });
    add(g, 'circle', { cx: x, cy: y, r: 6 });
    add(g, 'text', { x: left ? x - 18 : x + 18, y: y + 7, 'text-anchor': left ? 'end' : 'start' }, name);
    nodes.push(g);
  });
  const hubs = PROJECTS.map((name, p) => {
    const a = add(svg, 'a', { href: LINKS[p], class: 'hub', 'data-p': p }), [cx, cy] = centers[p];
    add(a, 'circle', { cx, cy, r: 46, stroke: COLORS[p] });
    const words = name.split(' ');
    words.forEach((word, i) => add(a, 'text', { x: cx, y: cy + 6 + (i - (words.length - 1) / 2) * 20, 'text-anchor': 'middle' }, word));
    return a;
  });
  // Light up whatever joins the chosen skill or project; fade the rest.
  function focus(kind, id) {
    svg.classList.toggle('focused', kind !== null);
    const paths = [...lines.children].map(path => {
      const on = kind !== null && path.dataset[kind] === String(id);
      path.classList.toggle('on', on);
      return on ? path : null;
    }).filter(Boolean);
    nodes.forEach((n, i) => n.classList.toggle('on', kind === 's' && i === id || paths.some(p => +p.dataset.s === i)));
    hubs.forEach((n, i) => n.classList.toggle('on', kind === 'p' && i === id || paths.some(p => +p.dataset.p === i)));
  }
  for (const [list, kind] of [[nodes, 's'], [hubs, 'p']]) list.forEach((node, i) => {
    for (const event of ['pointerenter', 'focus', 'click']) node.addEventListener(event, () => focus(kind, i));
    for (const event of ['pointerleave', 'blur']) node.addEventListener(event, () => focus(null));
  });

  // ------------------------------------------------- the same, as a table ----
  const row = (name, uses) => el('tr', {}, el('th', { scope: 'row', textContent: name }),
    ...uses.map((used, p) => {
      if (!used) return el('td');
      const dot = el('span', { className: 'dot' });
      dot.style.background = COLORS[p];
      return el('td', {}, dot, el('span', { className: 'sr', textContent: 'used' }));
    }));
  $('skill-table').append(
    el('thead', {}, el('tr', {}, el('td'), ...PROJECTS.map(c => el('th', { scope: 'col', textContent: c })))),
    ...Object.entries(SKILLS).map(([group, skills]) => el('tbody', {},
      el('tr', { className: 'group' }, el('th', { colSpan: PROJECTS.length + 1, textContent: group })),
      ...Object.entries(skills).map(([name, uses]) => row(name, uses)))));
  if (matchMedia('(max-width: 860px)').matches) $('skill-table').closest('details').open = true;
})();
