# Portfolio website

My portfolio: a home page and one page per project, with demos you can run instead of just read about.

| Demo | Page | What really runs in the browser |
|---|---|---|
| You against the decoder | EEG decoder | My EEG decoder's prediction step, in JavaScript, on 15 recorded trials it was never trained on |
| Ask the database | EEG decoder | SQL on a SQLite database of 900 predictions (SQLite compiled to WebAssembly) |
| Spectrum | EEG board | A notch filter and FFT in C, compiled to WebAssembly |
| Break the plate | qPCR pipeline | The quality checks from my qPCR pipeline, in Python with pandas (Pyodide) |

No build step and no framework: open `index.html` and it works. The Python demo and the
GitHub list need an internet connection.

```
index.html       home: about, projects, research, skills, courses, clubs, contact
projects/        one page per project
images/          app screenshots, and pipeline figures drawn from made-up data
css/  js/        styles, and one script per demo or drawing
data/            generated files, made by tools/build_data.py and wasm/build.sh
wasm/signal.c    notch filter and FFT
python/          code the plate demo runs
tools/           Python that builds data/ from my EEG and qPCR projects
tests/           pytest for the data and Python, node --test for JavaScript and C
docs/            how each demo works, in plain language
vendor/          sql.js (MIT license)
```

Run the tests with `pytest` and `node --test tests/*.test.js`.

**Data.** The EEG is one volunteer from the open-access
[PhysioNet EEG Motor Movement/Imagery Dataset](https://physionet.org/content/eegmmidb/1.0.0/)
(Schalk et al. 2004). The qPCR plate is made up. No lab data is in this repository.
