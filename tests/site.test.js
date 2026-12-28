// Run with: node --test tests/site.test.js
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
global.window = {};
for (const file of ['decoder', 'signal-wasm', 'plate', 'board']) require(`../data/${file}.js`);
const { predict } = require('../js/decoder-math.js');
const FS = 256;

test('the JavaScript decoder agrees with the Python one on every trial', () => {
  for (const trial of window.DECODER.trials) {
    const eeg = new Int8Array(Buffer.from(trial.data, 'base64'));
    const result = predict(window.DECODER, eeg, trial.scale);
    // Storing each sample in one byte rounds it, which moves scores slightly.
    assert.ok(Math.abs(result.score - trial.python_score) < 0.1);
    assert.equal(result.label, trial.python_score > 0 ? 'right' : 'left');
    assert.ok(result.confidence >= 0 && result.confidence <= 1);
  }
});

async function loadC() {
  const { instance } = await WebAssembly.instantiate(Buffer.from(window.SIGNAL_WASM, 'base64'));
  const c = instance.exports, n = c.window_size();
  return { c, n,
    input: new Float64Array(c.memory.buffer, c.samples_ptr(), n),
    power: new Float64Array(c.memory.buffer, c.power_ptr(), n / 2) };
}

test('the C code finds a 10 Hz sine at 10 Hz, with the right strength', async () => {
  const { c, n, input, power } = await loadC();
  for (let i = 0; i < n; i++) input[i] = 3 * Math.sin(2 * Math.PI * 10 * i / FS);
  c.spectrum();
  const peak = power.indexOf(Math.max(...power));
  assert.equal(peak * FS / n, 10);
  assert.ok(Math.abs(power[peak] - 9) < 0.1);          // amplitude 3, squared
});

test('the C spectrum matches a Fourier transform written out in full', async () => {
  const { c, n, input, power } = await loadC();
  const x = Array.from({ length: n }, (_, i) => Math.sin(i * i * .01) + (i % 7) / 7);
  input.set(x);
  c.spectrum();
  for (const k of [0, 1, 17, 100, 255]) {
    let re = 0, im = 0;
    x.forEach((v, i) => {
      const hann = .5 - .5 * Math.cos(2 * Math.PI * i / (n - 1));
      re += v * hann * Math.cos(2 * Math.PI * k * i / n);
      im -= v * hann * Math.sin(2 * Math.PI * k * i / n);
    });
    assert.ok(Math.abs(power[k] - 16 * (re * re + im * im) / n ** 2) < 1e-6);
  }
});

test('the notch filter removes 60 Hz and keeps 10 Hz', async () => {
  const { c, n, input } = await loadC();
  const strength = hz => {
    for (let i = 0; i < n; i++) input[i] = Math.sin(2 * Math.PI * hz * i / FS);
    c.notch(FS, 60, 6);
    return Math.max(...input.slice(n / 2).map(Math.abs));   // after it settles
  };
  assert.ok(strength(60) < 0.02);
  assert.ok(strength(10) > 0.95);
});

const pages = ['index.html', ...fs.readdirSync(path.join(root, 'projects')).map(f => 'projects/' + f)];
const read = page => fs.readFileSync(path.join(root, page), 'utf8');
const idsIn = page => [...read(page).matchAll(/ id="([^"]+)"/g)].map(m => m[1]);

test('the circuit formula on the board page agrees with the SPICE simulation', () => {
  const { gain, notch } = require('../js/board-math.js'), { spice, results } = window.BOARD;
  spice.hz.forEach((hz, i) => {
    if (Math.abs(hz - notch()) > 6) assert.ok(Math.abs(gain(hz) / spice.gain[i] - 1) < 0.05, `${hz} Hz`);
  });
  assert.ok(Math.abs(gain(10) - results.instruments.gain_10hz_model) < 1);
  assert.ok(Math.abs(gain(10, { vr1: 0 }) - 1036) < 15);          // the heart setting
});

test('every link, script and picture on every page leads somewhere', () => {
  assert.equal(pages.length, 6);
  for (const page of pages) {
    for (const [, link] of read(page).matchAll(/(?:src|href)="([^"]+)"/g)) {
      if (/^(https?|data):/.test(link)) continue;
      const [address, id] = link.split('#'), file = address.split('?')[0];
      const target = file ? path.posix.join(path.posix.dirname(page), file) : page;
      assert.ok(fs.existsSync(path.join(root, target)), `${page} links to ${link}`);
      if (id) assert.ok(idsIn(target).includes(id), `${page} links to ${link}`);
    }
  }
});

test('no page uses the same id twice', () => {
  for (const page of pages) assert.equal(new Set(idsIn(page)).size, idsIn(page).length, page);
});
