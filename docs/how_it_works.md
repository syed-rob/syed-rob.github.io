# How the site works

Read this before an interview that might touch on the site. Each part says what happens,
which file does it, and a question you might get.

## The basics

`index.html` is the home page and `projects/` has a page for each project. They hold all the text. `css/style.css` styles it. Each demo has its own file in `js/`,
and `js/helpers.js` holds what they share. There is no framework.

`Site.animate` runs every moving picture. A canvas is a blank image that JavaScript repaints about
60 times a second. An `IntersectionObserver` pauses any canvas that is off screen, so the page
doesn't waste battery.

**Why are the data files `.js` and not `.json`?** Browsers refuse to `fetch` files when a page is
opened from a folder. A script tag still works, so the site runs without a server.

## 1. You against the decoder (`js/decoder-demo.js`, `js/decoder-math.js`)

Python trained the decoder on two of volunteer 7's recording runs. The page gets the trained numbers and
the 15 trials of the third run. For each trial, `predict` does four steps:

1. **Spatial filters (CSP).** Mix 64 electrodes into 4 signals, each a weighted sum.
2. **Features.** How strong each signal is: the log of its share of the total variance.
3. **LDA.** Multiply each feature by a weight and add a bias. Above 0 means "right".
4. **Platt scaling.** An S-shaped curve turns that score into a probability.

The head map shows each electrode's power compared with its average, so blue means quieter than
usual. Between electrodes, colours are blended by distance.

**Is it always this good?** No. Volunteer 7 is the easiest to read. The average is about 62%,
and for several people it is no better than guessing.

**How do you know the JavaScript is right?** A test compares its score with Python's on all 15 trials.

## 2. The database (`js/sql-demo.js`)

SQLite is written in C. sql.js is SQLite compiled to WebAssembly, a compact format browsers run at
near-native speed. The page loads the database file into memory and runs whatever you type.

The three tables link up: a prediction points to a trial, and a trial points to a subject.
`JOIN` follows those links. Accuracy isn't stored. `predicted_hand = true_hand` is 1 or 0, so its
`AVG` is the share that were correct, and `GROUP BY` gives one row per person.

**Can someone damage the data?** No. Each visitor has a private copy that disappears when they leave.

## 3. The spectrum (`wasm/signal.c`, `js/spectrum-demo.js`)

JavaScript makes a simulated signal and writes 512 numbers into the C program's memory. C then:

1. **Notch filter.** Each output mixes the last three inputs and last two outputs, with weights
   chosen so 60 Hz cancels out and everything else passes.
2. **Hann window.** Fades both ends to zero, so cutting the signal there doesn't create false frequencies.
3. **FFT.** Finds how strong each frequency is. The direct way takes about N² steps. The FFT splits the
   problem in half again and again, which takes about N log N.

**Why must the window be a power of two?** Because the FFT keeps halving it.

**Why C?** It is the language of the EEG board's firmware, and WebAssembly lets it run in a page.

## The board page (`js/board-math.js`, `js/board-charts.js`)

`tools/build_board.py` runs the EEG/ECG board's own simulations and saves the results in `data/board.js`.
Nothing there is a measurement, because the hardware is still being built.

**The sliders.** Each stage of the circuit has a formula for how much it amplifies each frequency. A resistor
and a capacitor in a row, for example, block slow changes and pass fast ones. Multiplying every stage gives
the gold curve. The white dots are SPICE, which solves the whole circuit from its parts list instead. A test
checks that the two agree within 5% away from the notch.

**Why is the notch at 58.9 Hz?** Its center is 1 / (2π × R × C). With 27 kΩ and 100 nF that is 58.9 Hz.

**Why test on a second simulated person?** Overlapping windows from one recording look alike, so testing on
the same person would flatter the score.

## 4. The plate (`python/check_plate.py`, `js/qpcr-demo.js`)

`python/qpcr/qc.py` is copied unchanged from the qPCR pipeline. Pyodide is Python compiled to
WebAssembly. It is about 20 MB, so it downloads only when someone changes a well. The page sends
the wells to Python as JSON and gets a list of problems back.

Ct is the cycle where a well's signal crosses the threshold. Copies of the same sample should cross
together, so a spread above 0.5 cycles fails. Melting temperature identifies the product, so a well
that melts more than 1 °C from the rest probably holds the wrong one.

## 5. The graphics

**The glowing shapes (`js/shapes.js`, `js/particles.js`).** Each shape is a cloud of thousands of random
points. `shapes.js` has one function per shape that returns a point: the brain is a stretched ball whose
surface is pushed in and out by sine waves to make folds, the hand is a set of tubes joined at the knuckles,
DNA is two spirals with rungs, and the words are drawn on a hidden canvas and sampled. `particles.js` sends
two clouds to the graphics card with WebGL. A small program there, called a shader, moves every point from
its place in the first shape to its place in the second, so the page itself does almost no work per frame.
Overlapping points add their light, which makes the glow. With no WebGL it draws fewer points on a normal
canvas, and with reduced motion it shows a still. The shapes are drawings, not scans or measurements.

**The 3D head (`js/cap3d.js`).** Each electrode has an x, y and z position. Every frame, the code turns
those points with sines and cosines (a rotation), then divides by distance so nearer points look
bigger. That is all 3D drawing is. The glow is the real 8 to 30 Hz strength from 40 seconds of recording.

**The skills map (`js/skills.js`).** One table says which project uses which skill. The map and the
table below it are both drawn from it, so they can't disagree.

**The course pictures (`js/courses.js`).** Each shows a real idea. The tree is a binary search tree:
smaller numbers go left, bigger go right, so finding one of 15 numbers takes at most 4 comparisons.
The branching tree is recursion, a function that calls itself. The curve in the circuit picture is a
capacitor charging through a resistor.

The small robot measures the distance ahead along five lines and turns toward the side with more room.
The circuit board draws each trace from a chip to its pad, turning at 45 degrees.
The calculus pictures show a tangent line (the slope) with the area so far, and a Taylor series, where
each added term matches the sine wave a little further out. The thrown ball keeps its sideways speed
while gravity changes its upward speed. The field lines are found by taking small steps in the
direction a positive charge would be pushed.

**Follow one trial (`js/decoder-steps.js`).** The same decoder as section 1, stopped after each step.
The head maps show the CSP patterns: how strongly each mix shows up at each electrode.

**The results chart (`js/results.js`).** The numbers match the database. A test checks that.

**The robotic hand (`js/hand-control.js`).** A proportional-derivative controller. It pushes harder the
further the finger is from the target, and brakes harder the faster it moves. Too little braking and
it overshoots. This is a simplified model made for the site, not the Robo Club team's code.

**The mouse (`js/research.js`).** Each paw follows a simple walking path, and the law of cosines places the
knees and elbows between body and paw. The gold dots are
the kind of points a tracking model follows: nose, ear, body center and tail. It is a drawing, not lab data.

## 6. Tests (`tests/`, `.github/workflows/tests.yml`)

`pytest` checks the database and the Python. `node --test` checks the decoder, the C code and that
every link between pages works. GitHub runs both on every push.
