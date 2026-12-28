// Accuracy per volunteer: imagined against real movement (the same numbers the database gives).
(() => {
  const { $, el } = Site;
  const RESULTS = [['S007', 95.6, 86.7], ['S002', 91.1, 53.3], ['S001', 71.1, 53.3], ['S005', 68.9, 55.6], ['S003', 62.2, 57.8],
    ['S010', 62.2, 84.4], ['S008', 48.9, 40.0], ['S004', 40.0, 57.8], ['S009', 40.0, 37.8], ['S006', 35.6, 53.3]];
  const at = value => `${(value - 25) / 75 * 100}%`;                // the axis runs from 25 to 100
  $('results-chart').append(...RESULTS.map(([who, imagined, real]) => {
    const bar = el('i', { className: 'span' }), low = Math.min(imagined, real);
    bar.style.left = at(low); bar.style.width = `${Math.abs(imagined - real) / 75 * 100}%`;
    const dots = [['real', real], ['imagined', imagined]].map(([kind, value]) => {
      const dot = el('i', { className: `mark ${kind}` });
      dot.style.left = at(value);
      return dot;
    });
    return el('div', { className: 'result' }, el('b', { textContent: who }),
      el('span', { className: 'axis' }, bar, ...dots),
      el('span', { className: 'numbers', textContent: `${imagined.toFixed(0)}% imagined, ${real.toFixed(0)}% real` }));
  }));
})();
