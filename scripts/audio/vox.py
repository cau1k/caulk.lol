# /// script
# requires-python = ">=3.12,<3.14"
# dependencies = [
#   "numpy==2.5.5",
#   "scipy==1.18.1",
#   "soundfile==0.14.0",
#   "onnxruntime==1.32.0",
#   "onnx==1.23.2",
# ]
# ///
"""Offline Latin performances for the Roman reader.

Run 'uv run vox.py /tmp/roman' with FFmpeg on PATH. The directory contains
the downloaded Kokoro weights, dry timing data, WAV masters and out/*.mp3.
Kokoro-82M v1 / hexgrad, Apache-2.0. Weights and voice styles stay offline.
https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX

A single beat in the duration network represents 25 ms. The extra beats
are performance directions for specific vowels, rests and consonants.
"""

import hashlib
import json
import subprocess
import sys
from fractions import Fraction
from pathlib import Path
from urllib.request import urlretrieve

import numpy as np
import onnx
import onnxruntime as ort
import soundfile as sf
from onnx import TensorProto, helper
from scipy import ndimage, signal

RATE = 24_000
STEP = RATE // 40
# The 21:20 tape transfer plus a 7/6 stretch deepen the voice. Combine
# both in one pass before measuring mouth positions on the final takes.
TRANSFER = Fraction(21, 20) * Fraction(7, 6)
SOURCE = (
    "https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX/"
    "resolve/1939ad2a8e416c0acfeecc08a694d14ef25f2231"
)
ASSETS = {
    "onnx/model.onnx": "8fbea51ea711f2af382e88c833d9e288c6dc82ce5e98421ea61c058ce21a34cb",
    "tokenizer.json": "77a02c8e164413299b4b4c403b14f8e0e1c1b727db4d46a09d6327b861060a34",
    "voices/im_nicola.bin": "bc578e510d52a96d6940d46f12e96d7b3df00905dbea075113226d100e6e1ab0",
    "voices/am_onyx.bin": "da5d135b424164916d75a68ffb4c2abce3d7d5ccc82dd1ee6cf447ce286145e6",
}
# Original dialogue. Keep the two captions with the take that voices them.
# Each score ends with phonemes, tempo, Italian voice share and extra beats.
LINES = {
    "solium": (
        "Solium? Iam sedeō.", "A throne? I’m already sitting.",
        "sˈoliʊm? iˈam sˈɛdɛoː.", .86, .82, {"?": 4, " ": 3},
    ),
    "rex": (
        "Vidē quem rēx exspectet.", "Watch who the king waits for.",
        "wˈɪdeː kwɛm reːks ɛkspˈɛktɛt.", .86, .74, {"e": 1, " ": 2},
    ),
    "caesar": (
        "Caesar forēs pulsāvit. Legēbam.", "Caesar knocked. I was reading.",
        "kˈaɪsar fˈoreːs pulsˈaːwɪt… leɡˈeːbam.", .88, .84, {"…": 5, "w": 1, "l": 1},
    ),
    "plausus": (
        "Plausū egēs? Servīs.", "Need applause? They own you.",
        "plˈaʊsuː ˈɛɡeːs? sˈɛrwiːs.", .86, .70, {"?": 1, "w": 2},
    ),
    "corona": (
        "Illī corōna. Mihi Rōma.", "He got the crown. I got Rome.",
        "ˈilliː kɔrˈoːna, mˈiɪ rˈoːma.", .86, .72, {",": 4},
    ),
    "luna": (
        "Lūna meliōrēs rēgēs vīdit.", "The moon’s seen better kings.",
        "lˈuːna mɛliˈoːreːs rˈeːɡeːs wˈiːdɪt.", .87, .76, {" ": 2, "w": 1},
    ),
    "ventus": (
        "Ventō imperā. Age.", "Give the wind an order. Go on.",
        "wˈɛntoː ˈɪmpɛraː… ˈaɡɛ.", .86, .62, {"…": 6},
    ),
}


def provision(directory):
    for remote, checksum in ASSETS.items():
        local = directory / Path(remote).name
        if not local.exists():
            urlretrieve(f"{SOURCE}/{remote}", local)
        with local.open("rb") as file:
            if hashlib.file_digest(file, "sha256").hexdigest() != checksum:
                raise ValueError(f"Unexpected Kokoro weights in {local}")


def studio(directory):
    # The pinned graph predicts all durations before it decodes any sound.
    # Add our tempo adjustments there, before the decoder aligns the voice.
    model = onnx.load(directory / "model.onnx")
    graph = model.graph
    graph.input.append(helper.make_tensor_value_info("rests", TensorProto.FLOAT, [1, None]))
    cast = next(i for i, node in enumerate(graph.node) if node.output[0] == "/encoder/Cast_output_0")
    durations = graph.node[cast].input[0]
    graph.node[cast].input[0] = "beats"
    graph.node.insert(cast, helper.make_node("Add", [durations, "rests"], ["beats"]))
    session = ort.SessionOptions()
    session.intra_op_num_threads = 4
    net = ort.InferenceSession(model.SerializeToString(), session, providers=["CPUExecutionProvider"])
    vocab = json.loads((directory / "tokenizer.json").read_text())["model"]["vocab"]
    styles = [
        np.fromfile(directory / f"{voice}.bin", dtype=np.float32).reshape(-1, 256)
        for voice in ("im_nicola", "am_onyx")
    ]

    def speak(text, tempo, blend, extra):
        row = len(text) - 1
        speaker = styles[0][row] * blend + styles[1][row] * (1 - blend)
        rests = np.zeros((1, len(text) + 2), dtype=np.float32)
        for token, beats in extra.items():
            rests[0, text.index(token) + 1] += beats
        audio, = net.run(None, {
            "input_ids": np.array([[0, *[vocab[c] for c in text], 0]], dtype=np.int64),
            "style": speaker[None],
            "speed": np.array([tempo], dtype=np.float32),
            "rests": rests,
        })
        raw = signal.resample_poly(audio[0].astype(float), TRANSFER.numerator, TRANSFER.denominator)
        start, end = np.flatnonzero(abs(raw) > .002)[[0, -1]]
        return raw[max(start - 4 * STEP, 0):end + 4 * STEP]

    return speak


def filtered(audio, band, mode):
    sos = signal.butter(2, band, btype=mode, fs=RATE, output="sos")
    return signal.sosfilt(sos, audio)


def perform(raw):
    """Remove room rumble and gently lift the consonants over the wind bed."""
    dry = filtered(raw, 52, "high")
    dry += .16 * filtered(dry, [1800, 4400], "bandpass")
    dry *= np.minimum(1, np.arange(len(raw)) / (RATE * .018))
    dry *= np.minimum(1, np.arange(len(raw))[::-1] / (RATE * .048))
    power = np.sqrt(np.maximum(0, ndimage.uniform_filter1d(dry ** 2, int(RATE * .085))))
    return dry * (1 + (power / .12) ** 2) ** -.19


def reflections():
    """A short diffuse decay behind distinct stone reflections, shared by every line."""
    t = np.arange(int(.86 * RATE)) / RATE
    rng = np.random.default_rng(305)
    decay = np.maximum(t - .045, 0)
    field = rng.normal(size=t.shape) * np.minimum(decay / .050, 1) * np.exp(-8.5 * decay)
    field = filtered(field, [190, 4400], "bandpass")
    field *= .145 / np.linalg.norm(field)
    for delay, gain in [(21, .098), (35, -.069), (57, .053), (83, .042), (129, -.021)]:
        field[delay * RATE // 1000] += gain
    field[0] = 1
    return field


def master(mix):
    measured = subprocess.run(
        ["ffmpeg", "-nostdin", "-f", "f32le", "-ar", str(RATE), "-ac", "1", "-i", "-",
         "-af", "ebur128=framelog=verbose", "-f", "null", "-"],
        input=mix.astype("<f4").tobytes(), stderr=subprocess.PIPE, check=True,
    ).stderr.decode()
    lufs = float(measured.rsplit("I:", 1)[1].strip().split()[0])
    gain = min(.66 / abs(mix).max(), 10 ** ((-20.5 - lufs) / 20))
    return mix * gain


# Landmarks aligned to the finished takes, in milliseconds and percent open.
# Close the jaw on /p b m/ and through the pause between a setup and its reply.
GESTURES = {
    "solium": [
        (145, 12), (306, 76), (444, 28), (513, 38), (616, 30), (736, 0),
        (917, 0), (1014, 33), (1176, 98), (1320, 0), (1460, 11), (1650, 70),
        (1830, 20), (1940, 54), (2120, 78), (2260, 46),
    ],
    "rex": [
        (196, 12), (302, 37), (398, 16), (489, 67), (628, 41), (736, 16),
        (830, 73), (913, 0), (1008, 23), (1093, 79), (1230, 19), (1340, 65),
        (1500, 16), (1680, 0), (1786, 82), (1970, 27), (2090, 18), (2190, 66),
        (2350, 22), (2440, 12),
    ],
    "caesar": [
        (168, 14), (275, 94), (430, 26), (550, 74), (700, 21), (786, 10),
        (868, 56), (960, 29), (1030, 67), (1125, 12), (1210, 0), (1310, 44),
        (1410, 30), (1510, 10), (1650, 99), (1790, 84), (1875, 22), (1940, 43),
        (2060, 0), (2250, 0), (2380, 64), (2490, 24), (2610, 77), (2770, 0),
        (2860, 93), (3020, 0),
    ],
    "plausus": [
        (186, 0), (271, 33), (349, 96), (481, 51), (549, 11), (657, 34),
        (824, 75), (978, 28), (1070, 69), (1195, 14), (1294, 0), (1410, 8),
        (1576, 74), (1722, 27), (1840, 13), (1960, 42), (2160, 12),
    ],
    "corona": [
        (202, 47), (313, 21), (462, 44), (583, 25), (688, 59), (794, 26),
        (886, 80), (1060, 22), (1145, 94), (1360, 0), (1510, 0), (1620, 43),
        (1730, 36), (1810, 22), (1940, 78), (2090, 67), (2200, 0), (2290, 94),
        (2440, 54),
    ],
    "luna": [
        (215, 26), (330, 42), (457, 19), (524, 96), (687, 0), (757, 60),
        (854, 24), (961, 39), (1094, 76), (1222, 27), (1300, 71), (1416, 11),
        (1532, 7), (1618, 25), (1710, 76), (1850, 24), (1950, 65), (2060, 10),
        (2250, 9), (2420, 42), (2610, 21), (2730, 45), (2880, 10),
    ],
    "ventus": [
        (195, 14), (280, 73), (400, 23), (473, 13), (540, 66), (667, 35),
        (757, 0), (879, 0), (955, 67), (1080, 27), (1194, 97), (1350, 72),
        (1460, 0), (1590, 0), (1730, 97), (1810, 89), (1970, 31), (2090, 71),
        (2220, 30),
    ],
}


def articulation(name, dry):
    """Estimate jaw opening from the dry vowel band before effects.

    Ignore sibilants and the reverb tail. A slight lead lets the mouth begin
    shaping a syllable before the viewer hears it. Linear sampling at 40 Hz.
    """
    vowels = filtered(dry, [240, 1400], "bandpass")
    chunks = np.pad(vowels, (0, STEP - len(vowels) % STEP)).reshape(-1, STEP)
    level = np.sqrt(np.mean(chunks ** 2, axis=1))
    normalized = np.clip(level / np.quantile(level, .93), 0, 1)
    movement = ndimage.gaussian_filter1d(normalized ** .65, 1.1, mode="constant")
    jaw = np.clip((movement - .048) / .90, 0, 1)
    times, width = zip(*GESTURES[name])
    close = times[-1] + 145
    frames = np.arange(0, close + 25, 25)
    posed = np.interp(frames, [0, *times, close], [0, *width, 0])
    curve = ndimage.gaussian_filter1d(posed, 1.05, mode="constant")
    movement = .81 * curve + 19 * jaw[1:len(frames) + 1]
    movement[0] = movement[-1] = 0
    return np.rint(movement).astype(int).tolist()


def render(directory):
    out = directory / "out"
    out.mkdir(exist_ok=True, parents=True)
    provision(directory)
    speak = studio(directory)
    room = reflections()
    timing = {}
    for name, (line, english, *directions) in LINES.items():
        dry = perform(speak(*directions))
        mix = master(signal.fftconvolve(dry, room))
        wav = directory / f"{name}.wav"
        sf.write(wav, mix, RATE, subtype="PCM_16")
        subprocess.run([
            "ffmpeg", "-y", "-nostdin", "-v", "error", "-i", str(wav), "-codec:a",
            "libmp3lame", "-b:a", "96k", str(out / f"{name}.mp3"),
        ], check=True)
        timing[name] = {
            "latin": line,
            "english": english,
            "duration": round(len(mix) / RATE, 4),
            "jaw": articulation(name, dry),
        }
        print(name, line, timing[name]["duration"], flush=True)
    (out / "timing.json").write_text(json.dumps(timing, ensure_ascii=False) + "\n")


if __name__ == "__main__":
    render(Path(sys.argv[1]))
