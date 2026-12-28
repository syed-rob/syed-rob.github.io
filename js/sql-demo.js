// Runs real SQL on the predictions database, using SQLite compiled to WebAssembly.
(() => {
  const { $, bytes, loadScript, whenNear, el } = Site;
  const PRESETS = [
    ['How accurate is it for each person?',
`SELECT s.code AS person,
       AVG(p.predicted_hand = t.true_hand) AS accuracy
FROM predictions p
JOIN trials t   ON t.trial_id = p.trial_id
JOIN subjects s ON s.subject_id = t.subject_id
WHERE t.task = 'imagined'
GROUP BY s.subject_id
ORDER BY accuracy DESC;`],
    ['Is imagining easier to read than moving?',
`SELECT t.task,
       COUNT(*) AS trials,
       AVG(p.predicted_hand = t.true_hand) AS accuracy
FROM predictions p
JOIN trials t ON t.trial_id = p.trial_id
GROUP BY t.task
ORDER BY accuracy DESC;`],
    ['When it feels sure, is it right?',
`SELECT CASE
         WHEN MAX(p_right, 1 - p_right) >= 0.8 THEN '80% sure or more'
         WHEN MAX(p_right, 1 - p_right) >= 0.6 THEN '60 to 80% sure'
         ELSE 'under 60% sure'
       END AS how_sure,
       COUNT(*) AS guesses,
       AVG(p.predicted_hand = t.true_hand) AS accuracy
FROM predictions p
JOIN trials t ON t.trial_id = p.trial_id
GROUP BY how_sure
ORDER BY accuracy DESC;`],
    ['Which wrong guesses was it surest about?',
`SELECT s.code AS person, t.task, t.true_hand, p.predicted_hand,
       ROUND(MAX(p.p_right, 1 - p.p_right), 2) AS confidence
FROM predictions p
JOIN trials t   ON t.trial_id = p.trial_id
JOIN subjects s ON s.subject_id = t.subject_id
WHERE p.predicted_hand <> t.true_hand
ORDER BY confidence DESC
LIMIT 10;`],
  ];
  const MAX_ROWS = 200;
  const query = $('query'), status = $('query-status'), output = $('query-result');
  let database;

  const buttons = PRESETS.map(([question, sql]) => {
    const button = el('button', { type: 'button', textContent: question });
    button.addEventListener('click', () => { query.value = sql; mark(button); run(); });
    return button;
  });
  const mark = chosen => buttons.forEach(b => b.setAttribute('aria-pressed', b === chosen));
  $('presets').append(...buttons);
  query.value = PRESETS[0][1];
  mark(buttons[0]);

  async function open() {
    await Promise.all([loadScript('vendor/sql-wasm-inline.js'), loadScript('data/database.js')]);
    const SQL = await initSqlJs();
    return new SQL.Database(bytes(window.PREDICTIONS_DB));
  }

  async function run() {
    status.textContent = database ? '' : 'Starting the database…';
    try {
      database = await (database || open());
      const start = performance.now(), statement = database.prepare(query.value);
      const columns = statement.getColumnNames(), rows = [];
      while (rows.length < MAX_ROWS && statement.step()) rows.push(statement.get());
      const more = rows.length === MAX_ROWS && statement.step();
      statement.free();
      const ms = Math.max(1, Math.round(performance.now() - start));
      status.textContent = `${more ? 'First ' : ''}${rows.length} row${rows.length === 1 ? '' : 's'} in ${ms} ms`;
      output.replaceChildren(table(columns, rows));
    } catch (error) {
      status.textContent = '';
      output.replaceChildren(el('p', { textContent: `That didn't run: ${error.message || error}` }));
    }
  }

  function table(columns, rows) {
    const cell = (value, column) => {
      if (value === null) return el('td', { textContent: 'null' });
      if (typeof value === 'number' && /accuracy/i.test(column) && value >= 0 && value <= 1) {
        const bar = el('i');
        bar.style.width = `${value * 130}px`;
        return el('td', {}, el('span', { className: 'barcell' }, bar, `${(value * 100).toFixed(1)}%`));
      }
      const text = typeof value === 'number' && !Number.isInteger(value) ? +value.toFixed(4) : value;
      return el('td', { textContent: text });
    };
    return el('table', {},
      el('thead', {}, el('tr', {}, ...columns.map(c => el('th', { textContent: c.replaceAll('_', ' ') })))),
      el('tbody', {}, ...rows.map(r => el('tr', {}, ...r.map((v, i) => cell(v, columns[i]))))));
  }

  $('run-query').addEventListener('click', run);
  query.addEventListener('input', () => mark(null));
  query.addEventListener('keydown', e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); run(); } });
  whenNear($('sql-demo'), run);
})();
