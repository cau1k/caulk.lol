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
# The actor's original score was aligned after a 21:20 tape transfer.
# Lengthening that take by 7/6 lowers the register by 2.67 semitones.
# Combine both ratios in one pass so the consonants stay clean.
PACE = Fraction(7, 6)
TRANSFER = Fraction(21, 20) * PACE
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
# Text, phonemes, tempo, weight of the Italian speaker, beats held longer.
LINES = {
    "salve": ("Salvē, viātor.", "sˈalweː, wiˈaːtor.", .86, .80, {"w": 1, "e": 2, ",": 2, " ": 2}),
    "quid": ("Quid quaeris?", "kwˈɪd kwˈaɪrɪs?", .86, .65, {}),
    "festina": ("Festīnā lentē.", "festˈiːnaː, lˈɛnteː.", .85, .65, {}),
    "astra": ("Per aspera ad astra.", "pɛr ˈaspˌɛra ad ˈastra.", .86, .65, {"ɛ": 2, " ": 1}),
    "aperi": ("Aperī librum.", "ˈaperiː lˈibrum.", .87, .65, {}),
    "sapere": ("Sapere audē.", "sˈapɛrɛ ˈaʊdeː.", .86, .80, {"ɛ": 1, "ʊ": 1}),
    "ventus": ("Audi. Ventus surgit.", "ˈaʊdi… wˈɛntʊs sˈʊrɡˌit.", .86, .65, {"i": 2, "…": 4, " ": 3}),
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


# Landmarks from a phonetic alignment of each mastered take. The small jaw
# widths of /w/ and /i/ and complete /p b m/ closures matter even at distance.
# Each tuple holds milliseconds from playback start and opening in percent.
GESTURES = {
    "salve": [
        (100, 10), (265, 93), (375, 38), (446, 19), (554, 70), (730, 9),
        (858, 32), (1015, 94), (1100, 81), (1230, 14), (1350, 59), (1500, 19),
    ],
    "quid": [
        (127, 17), (253, 39), (377, 9), (480, 24), (535, 16), (635, 100),
        (770, 53), (826, 22), (900, 44), (1040, 8),
    ],
    "festina": [
        (130, 8), (241, 66), (357, 14), (449, 9), (556, 40), (667, 23),
        (794, 90), (951, 22), (1060, 76), (1190, 25), (1360, 11), (1490, 63),
    ],
    "astra": [
        (137, 0), (230, 71), (343, 33), (469, 97), (601, 12), (710, 0),
        (820, 67), (905, 29), (990, 87), (1100, 19), (1230, 95), (1410, 10),
        (1560, 4), (1650, 23), (1760, 78),
    ],
    "aperi": [
        (191, 94), (325, 0), (415, 67), (493, 18), (560, 40), (651, 22),
        (744, 43), (816, 39), (918, 0), (1010, 21), (1093, 56), (1210, 0),
    ],
    "sapere": [
        (121, 13), (280, 95), (386, 0), (490, 64), (564, 22), (651, 57),
        (738, 35), (842, 100), (1030, 48), (1140, 12), (1260, 67),
    ],
    "ventus": [
        (234, 94), (352, 49), (437, 14), (537, 47), (673, 8), (785, 2),
        (893, 17), (983, 72), (1087, 26), (1142, 14), (1217, 42), (1343, 9),
        (1487, 55), (1577, 27), (1670, 13), (1770, 45), (1934, 8),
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
    # Trimming always leaves 100 ms before the first consonant. Stretch
    # phonetic landmarks from that anchor, leaving the hall decay untouched.
    times = 100 + (np.asarray(times) - 100) * float(PACE)
    close = times[-1] + 165 * float(PACE)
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
    for name, (line, *directions) in LINES.items():
        dry = perform(speak(*directions))
        mix = master(signal.fftconvolve(dry, room))
        wav = directory / f"{name}.wav"
        sf.write(wav, mix, RATE, subtype="PCM_16")
        subprocess.run([
            "ffmpeg", "-y", "-nostdin", "-v", "error", "-i", str(wav), "-codec:a",
            "libmp3lame", "-b:a", "96k", str(out / f"{name}.mp3"),
        ], check=True)
        timing[name] = {"duration": round(len(mix) / RATE, 4), "jaw": articulation(name, dry)}
        print(name, line, timing[name]["duration"], flush=True)
    (out / "timing.json").write_text(json.dumps(timing, ensure_ascii=False) + "\n")


if __name__ == "__main__":
    render(Path(sys.argv[1]))
