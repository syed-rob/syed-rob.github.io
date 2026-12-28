"""Run the EEG/ECG board project's simulations and save what the board page draws.

Usage (needs ngspice, and the packages in the board project's python/requirements.txt):
    python sim/run_all.py                      # once, inside the board project
    python tools/build_board.py path/to/eeg-ecg-board

Writes data/board.js. Every number in it is simulated. None is a measurement
from real hardware.
"""
import importlib.util
import json
import sys
from pathlib import Path

import numpy as np
from scipy import signal

ROOT = Path(__file__).resolve().parent.parent
FS = 2000                       # the simulated circuit's time steps per second


def rounded(values, digits=4):
    return [float(f"{v:.{digits}g}") for v in values]


def load(path):
    spec = importlib.util.spec_from_file_location(path.stem, path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def signal_chain(seconds=2, keep=4):
    """The same eyes-closed brainwave after each stage of the circuit, and its spectrum."""
    import eeg_common as ec
    import frontend_model as fm
    import physio
    board, person = fm.FrontEnd(), physio.EEGGenerator(fs=FS, seed=11, artifacts=False)
    person.eyes_closed = True
    person.generate(FS * 2)
    warm = FS * 30
    skin = person.generate(warm + FS * seconds)              # microvolts
    names = list(board.stages())
    after = {}
    for label, count in (("amplifier", 1), ("highpass", 3), ("notch", 4), ("pin", 8)):
        num, den = np.array([1.0]), np.array([1.0])
        for name in names[:count]:
            b, a = board.stages()[name]
            num, den = np.polymul(num, b), np.polymul(den, a)
        zeros, poles, gain = signal.tf2zpk(num, den)
        sos = signal.zpk2sos(*signal.bilinear_zpk(zeros, poles, gain, FS))
        after[label] = signal.sosfilt(sos, skin * 1e-6)[warm:]
    spectra = {}
    for closed in (False, True):
        source = ec.HardwareSimSource(realtime=False, seed=5)
        source.eyes_closed = closed
        source.read(ec.FS * 3)
        uv = ec.adc_to_uv(source.read(ec.FS * 30), source.gain)
        hz, power = signal.welch(uv, fs=ec.FS, nperseg=ec.FS * 2)
        spectra["closed" if closed else "open"] = rounded(power[hz <= 40], 3)
    return {"rate": FS // keep,
            "traces": [rounded(skin[warm:][::keep] / 1000),          # mV
                       rounded(after["amplifier"][::keep] * 1000),   # mV
                       rounded(after["highpass"][::keep] * 1000),    # mV
                       rounded(after["notch"][::keep] * 1000),       # mV
                       rounded(2.5 + after["pin"][::keep])],         # V
            "samples": rounded(2.5 + after["pin"][::FS // ec.FS]),
            "hz": [float(h) for h in hz[hz <= 40]], **spectra}


def hum(project):
    """Mains hum on the body in SPICE, with the right-leg drive on and off."""
    spice = load(project / "hardware" / "spice" / "run_spice.py")
    off = spice.COMMON.replace("Rdrl body drl 10k", "Rdrl body drl 1G")
    times = np.arange(6, 6.2, 0.001)
    out = {}
    for name, circuit in (("on", None), ("off", off)):
        t, columns = spice.tran_columns(spice.run("hum", circuit))
        body = columns[1] * 1000
        out[name] = rounded(np.interp(times, t, body))
        out[name + "_peak_to_peak"] = round(float(np.ptp(body[t > 6])), 2)
    return out


def classifier(project):
    import eeg_common as ec
    import joblib
    import train_classifier as tc
    saved = joblib.load(project / "sim" / "data" / "sim_eyes_model.joblib")
    x, truth, _ = tc.make_dataset(tc.load_blocks([project / "sim" / "data" / "sim_person_b.csv"]),
                                  saved["epoch_sec"], 0.5, 2.0)
    guess = saved["model"].predict(x)
    alpha = x[:, ec.FEATURE_NAMES.index("log_alpha")]
    edges = np.arange(-0.6, 1.81, 0.1)                       # a few artifact windows lie beyond
    count = lambda label: np.histogram(alpha[truth == label], edges)[0].tolist()
    table = [[int(np.sum((truth == t) & (guess == g))) for g in (0, 1)] for t in (0, 1)]
    return {"edges": rounded(edges, 3), "open": count(0), "closed": count(1), "table": table}


def heart(seconds=8):
    import ecg_heart_rate as ecg
    import eeg_common as ec
    source = ec.HardwareSimSource(realtime=False, seed=32, signal_type="ecg")
    source.gen.bpm = 72
    uv = ec.adc_to_uv(source.read(ec.FS * 20), ecg.ECG_GAIN)
    beats = ecg.detect_beats(uv)
    clean = signal.sosfiltfilt(signal.butter(2, [0.7, 40], btype="band", fs=ec.FS, output="sos"), uv)
    clean = signal.filtfilt(*signal.iirnotch(60, 30, fs=ec.FS), clean)
    last = seconds * ec.FS
    return {"rate": ec.FS, "mv": rounded(clean[:last] / 1000, 3), "beats": [int(b) for b in beats if b < last]}


if __name__ == "__main__":
    project = Path(sys.argv[1]).resolve()
    sys.path.insert(0, str(project / "python"))
    curve = np.loadtxt(project / "docs" / "figures" / "spice_ac.csv", delimiter=",", skiprows=1)
    curve = curve[curve[:, 0] <= 200][::4]
    board = {"results": json.loads((project / "docs" / "figures" / "sim_results.json").read_text()),
             "chain": signal_chain(), "hum": hum(project), "classifier": classifier(project), "heart": heart(),
             "stress": json.loads((project / "docs" / "figures" / "sim_robustness.json").read_text()),
             "spice": {"hz": rounded(curve[:, 0]), "gain": rounded(curve[:, 1])}}
    text = json.dumps(board, separators=(",", ":"))
    (ROOT / "data" / "board.js").write_text(f"// Generated by tools/build_board.py. Everything here is simulated.\nwindow.BOARD = {text};\n")
    print(board["results"], board["hum"]["on_peak_to_peak"], board["hum"]["off_peak_to_peak"], board["classifier"])
