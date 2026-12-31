<p align="center">
  <a href="https://syed-rob.github.io"><img src="docs/images/home.jpg" alt="The home page: my name beside a glowing 3D brain made of thousands of points"></a>
</p>

<h1 align="center">syed-rob.github.io</h1>

<p align="center">
  My portfolio, with demos you can run instead of just read about.<br>
  <b><a href="https://syed-rob.github.io">Open the site</a></b>
</p>

<p align="center">
  <a href="https://github.com/syed-rob/syed-rob.github.io/actions/workflows/tests.yml"><img src="https://github.com/syed-rob/syed-rob.github.io/actions/workflows/tests.yml/badge.svg" alt="Test status"></a>
</p>

I'm Syed Rob, a Carnegie Mellon sophomore working on brain signals, medical hardware and lab software.
This site runs **JavaScript, SQL, C and Python in the browser**, with no framework, no server and no build step.
I directed and reviewed the build with [Claude Code](#how-i-built-it-with-claude-code), and 15 automated tests check it on every push.

**Contents:** [Demos](#try-the-demos) · [Pages](#whats-on-the-site) · [How it fits together](#how-it-fits-together) · [Run it](#run-it) · [Rebuild it](#rebuild-the-data-and-the-c-code) · [Tests](#tests) · [Claude Code](#how-i-built-it-with-claude-code) · [Data](#data-and-privacy)

## Try the demos

<table>
  <tr>
    <td width="50%" valign="top">
      <a href="https://syed-rob.github.io/projects/eeg-decoder.html#play"><img src="docs/images/demo-decoder.jpg" alt="A head map of brain activity beside two buttons, left hand and right hand"></a>
      <h3>You against the decoder</h3>
      <p>Look at a real brainwave recording and guess which hand the person was imagining. Then see what my decoder said, on trials it was never trained on.</p>
      <p><b>JavaScript</b></p>
    </td>
    <td width="50%" valign="top">
      <a href="https://syed-rob.github.io/projects/eeg-decoder.html#database"><img src="docs/images/demo-database.jpg" alt="A SQL query and a table of accuracy for each person"></a>
      <h3>Ask the database</h3>
      <p>Write your own SQL against 900 predictions stored in three SQLite tables.</p>
      <p><b>SQL, SQLite compiled to WebAssembly</b></p>
    </td>
  </tr>
  <tr>
    <td valign="top">
      <a href="https://syed-rob.github.io/projects/eeg-board.html#spectrum-lab"><img src="docs/images/demo-filter.jpg" alt="A noisy signal with switches for mains hum and a notch filter"></a>
      <h3>Find the rhythm under the hum</h3>
      <p>Switch on 60 Hz mains hum, then remove it with a notch filter and watch the spectrum change.</p>
      <p><b>C, compiled to WebAssembly</b></p>
    </td>
    <td valign="top">
      <a href="https://syed-rob.github.io/projects/qpcr-pipeline.html#try"><img src="docs/images/demo-plate.jpg" alt="A grid of lab wells, some marked as failed, beside a quality report"></a>
      <h3>Break the plate</h3>
      <p>Spoil a well and my lab pipeline's own quality checks find the problem.</p>
      <p><b>Python and pandas, through Pyodide</b></p>
    </td>
  </tr>
</table>

## What's on the site

| Page | What it covers |
|---|---|
| [Home](https://syed-rob.github.io) | A 3D brain that turns into a hand, then about me, projects, research, a map of skills, courses, clubs and contact |
| [EEG decoder](https://syed-rob.github.io/projects/eeg-decoder.html) | Guessing left or right hand from two seconds of brainwaves, step by step, plus the results, database, API, AI agent and app |
| [EEG and ECG board](https://syed-rob.github.io/projects/eeg-board.html) | A low-cost brain and heart signal board: circuit you can tune, firmware, classifier and wiring plans, all simulated while the hardware is built |
| [qPCR pipeline](https://syed-rob.github.io/projects/qpcr-pipeline.html) | Turning raw lab spreadsheets into results you can trust, and the six checks behind that |
| [Prosthetic hand](https://syed-rob.github.io/projects/prosthetic-hand.html) | Motor control for an affordable hand, with a finger you can tune |
| [This website](https://syed-rob.github.io/projects/this-site.html) | How the site was directed, built and tested |

The projects have their own repositories: [EEG decoder](https://github.com/syed-rob/EEG-Motor-Imagery-Decoder-Interactive-BCI-Web-App), [EEG/ECG board](https://github.com/syed-rob/eeg-ecg-board) and [qPCR pipeline](https://github.com/syed-rob/qpcr-pipeline).

## How it fits together

```mermaid
flowchart LR
  EEG[EEG decoder project] --> Build[tools/build_data.py]
  PCR[qPCR pipeline project] --> Build
  Build --> Data[data/]
  C[wasm/signal.c] -->|clang| Data
  Data --> JS[js/]
  Check[python/check_plate.py] -->|Pyodide| JS
  Sql[vendor/ sql.js] --> JS
  JS --> Pages[index.html and projects/]
  Tests[tests/] -.->|check| Data
  Tests -.->|check| JS
  Tests -.->|check| Pages
```

```
index.html       the home page
projects/        one page per project
css/style.css    every style, in one file
js/              one script per demo or drawing
data/            generated files, so the site needs no server
wasm/            the notch filter and Fourier transform, in C
python/          the code the plate demo runs
tools/           Python that builds data/ from my EEG and qPCR projects
tests/           pytest for the data and Python, node --test for JavaScript, C and links
docs/            how each demo works, in plain language
images/          screenshots, and pipeline figures drawn from made-up data
vendor/          sql.js (MIT license)
```

A few choices worth knowing:

- **The 3D shapes** are clouds of thousands of points. A small program on the graphics card (a WebGL shader) moves each point from one shape to the next, so the page does very little work per frame.
- **Nothing runs off screen.** Animations pause when you scroll past, and hold still if your device asks for less motion.
- **Big downloads wait.** The recordings, the database and Python load only when you reach the demo that needs them.

[docs/how_it_works.md](docs/how_it_works.md) explains every demo in plain language.

## Run it

```bash
git clone https://github.com/syed-rob/syed-rob.github.io.git
cd syed-rob.github.io
```

Open `index.html` in a browser. That's all: there's nothing to install. The plate demo's Python and the
list of GitHub projects need an internet connection.

If you'd rather use a local server:

```bash
python3 -m http.server 8000    # then open http://localhost:8000
```

## Rebuild the data and the C code

You only need this if you change the decoder, the pipeline or the C code.

**Data.** This reads my two projects and writes everything the demos load. The first run downloads the public EEG recordings.

```bash
git clone https://github.com/syed-rob/EEG-Motor-Imagery-Decoder-Interactive-BCI-Web-App.git ../eeg-bci
git clone https://github.com/syed-rob/qpcr-pipeline.git ../qpcr-pipeline
pip install -r tools/requirements.txt
python tools/build_data.py ../eeg-bci ../qpcr-pipeline
```

**The board page.** This reruns the EEG/ECG board's simulations and saves the results the charts draw. It needs `ngspice`.

```bash
git clone https://github.com/syed-rob/eeg-ecg-board.git ../eeg-ecg-board
pip install -r ../eeg-ecg-board/python/requirements.txt
(cd ../eeg-ecg-board && python sim/run_all.py)
python tools/build_board.py ../eeg-ecg-board
```

**C to WebAssembly.** This needs `clang` with the WebAssembly target and `wasm-ld`.

```bash
sh wasm/build.sh
```

**Publishing.** After editing anything in `css/`, `js/`, `data/` or `images/`, or replacing the resume, run `python tools/stamp.py`. It tags each
script, style and picture link with a fingerprint, so visitors never get an old file from their browser's saved copy.
GitHub Pages serves the `main` branch as it is, so a push updates the live site.

## Tests

```bash
pip install pytest pandas
pytest
node --test tests/*.test.js
```

[GitHub Actions](https://github.com/syed-rob/syed-rob.github.io/actions) runs all 15 on every push.

| What is tested | How |
|---|---|
| The decoder | The JavaScript version must agree with the Python original on all 15 trials |
| The Fourier transform in C | Compared with one written out the slow way |
| The notch filter | Must remove 60 Hz and keep 10 Hz |
| The board's circuit | The formula behind the sliders must agree with the SPICE simulation |
| The numbers on the page | Accuracy and the results chart must match the database |
| The copies inside the page | The database and C code the page carries must match the original files |
| The plate checks | A repaired plate must pass, and a contaminated one must be caught |
| The pages | Every link, script and picture must lead somewhere |

## How I built it with Claude Code

I ran this like a small engineering project, with me as the lead and Claude Code writing code to my direction.

1. **Direct.** I decided what the site should show and how it should feel, then turned that into prompts, round after round.
2. **Set limits.** Real lab data was off limits, and the facts had to match my resume. Anything simulated is labeled.
3. **Review.** I looked at each version, asked for changes and cut what didn't earn its place. Nothing went live until I approved it.
4. **Verify.** Automated tests decide whether the code is right. A demo has to match an independent answer, not just look good.

Some calls I made along the way:

| What I saw | What I asked for | Result |
|---|---|---|
| Everything on one page | Clear sections and more detail | A home page and a page for each project |
| A strip of brainwaves competing with the 3D brain | Remove it | A cleaner opening |
| A lab pipeline whose research isn't published yet | Show the pipeline, never the data | A demo that runs the real checks on a made-up plate |

AI writes code quickly. Knowing what to ask for, what to reject and how to prove the result is the part I practiced here.

## Data and privacy

- **EEG:** one volunteer from the open-access [PhysioNet EEG Motor Movement/Imagery Dataset](https://physionet.org/content/eegmmidb/1.0.0/) (Schalk et al. 2004).
- **qPCR:** the plate is made up. There is no lab data in this repository.
- **EEG/ECG board:** every trace and result is simulated. The hardware is still being built.
- **Drawings:** the 3D brain, hand, DNA and robotic finger are illustrations or simplified models, not scans or measurements.

## Credits

- **Syed Rob:** direction, prompts, review and the projects behind the demos
- **Claude Code:** collaborator on the code and tests
- **Open source:** [sql.js](https://github.com/sql-js/sql.js), [Pyodide](https://pyodide.org) and [pandas](https://pandas.pydata.org)

## Contact

[LinkedIn](https://www.linkedin.com/in/syed-rob/) · [Resume](https://syed-rob.github.io/Syed-Rob-Resume.pdf) · [More projects](https://github.com/syed-rob)
