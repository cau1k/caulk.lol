"""Render the shore and plucked strings with NumPy and FFmpeg.

The score is six phrases of four bars at 100 bpm. At 44.1 kHz that is exactly
2,205 MP3 frames. Leave the Xing header intact for gapless playback. WebKit
can also expose the encoder's 1,105 leading and 47 trailing padding samples;
audio.ts trims these when necessary.
"""

import subprocess
from pathlib import Path

import numpy as np

RATE = 44_100
BEAT = 0.6
DURATION = BEAT * 16 * 6
SIZE = round(RATE * DURATION)
TAU = 2 * np.pi
rng = np.random.default_rng(753)
sea = np.zeros((SIZE, 2))
strings = np.zeros_like(sea)


def rms(signal):
    return np.sqrt(np.mean(signal**2))


def band(size, centre, octaves):
    """Synthesize band-limited noise on the loop's exact harmonic grid."""
    frequencies = np.fft.rfftfreq(size, 1 / RATE)
    distance = np.log2(np.maximum(1, frequencies) / centre) / octaves
    phases = rng.uniform(-np.pi, np.pi, len(distance))
    samples = np.fft.irfft(np.exp(-0.5 * distance**2 + 1j * phases), n=size)
    return samples / rms(samples)


def time(length):
    return np.arange(round(length * RATE / 256) * 256) / RATE


def add(track, start, signal, pan):
    # Carry each note's or wave's tail across the end of the loop.
    offset = round(start * RATE) % SIZE
    cut = min(SIZE - offset, len(signal))
    stereo = signal[:, None] * np.sqrt([1 - pan, 1 + pan])
    track[offset : offset + cut] += stereo[:cut]
    track[: len(signal) - cut] += stereo[cut:]


def lap(start, pan, strength):
    # Water against stone: short rounded impact, a wider wash and the long
    # fizz of the backwash, with a few pitched bubbles just under the surface.
    t = time(rng.uniform(2.8, 4.8))
    shore = np.sin(np.pi * t / t[-1])
    wave = band(len(t), rng.uniform(155, 275), 0.65)
    wave *= (1 - np.exp(-t / 0.2)) * np.exp(-t / 0.69)
    add(sea, start, wave * strength, pan)
    for side in (-1, 1):
        foam = 0.23 * band(len(t), 690, 0.84) + 0.082 * band(len(t), 3100, 0.72)
        foam *= 1 + 0.31 * band(len(t), 6, 0.86)
        add(sea, start + side * 0.12, strength * shore**2 * foam, pan + side * 0.39)
    for _ in range(22):
        t = time(rng.uniform(0.025, 0.135))
        pitch = rng.uniform(330, 1520)
        bubble = np.sin(TAU * pitch * t * (1 + t * 0.6))
        bubble *= np.sin(np.pi * t / t[-1]) * np.exp(-t / 0.021)
        add(sea, start + rng.uniform(0, 1.4), strength * bubble * 0.44, pan)


def coast():
    # The distant water is partly correlated between ears. Nearer waves
    # arrive at different times at each end of the quay.
    swell = 0.29 + 0.09 * np.tanh(band(SIZE, 0.14, 0.45))
    distant = band(SIZE, 188, 0.67)
    for channel in sea.T:
        channel += swell * (0.53 * distant + 0.64 * band(SIZE, 310, 0.79))
        breeze = 0.062 + 0.031 * np.tanh(band(SIZE, 0.08, 0.55))
        channel += breeze * (band(SIZE, 960, 0.73) + 0.26 * band(SIZE, 3200, 0.61))
    for i in range(17):
        pan = (-1) ** i * rng.uniform(0.23, 0.51)
        lap(i * DURATION / 17 + rng.uniform(-0.6, 0.6), pan, rng.uniform(0.54, 1.22))


def pluck(start, semitones, level):
    """Nylon string over a small wooden soundbox, tuned from D3."""
    t = time(4)
    pitch = 146.8324 * 2 ** (semitones / 12)
    contact = rng.uniform(0.15, 0.27)
    # The tension briefly rises when the string is pulled aside. Harmonics
    # have slightly different tuning and decay faster than the fundamental.
    phase = TAU * pitch * (t - 0.0005 * np.exp(-t / 0.09))
    note = np.zeros_like(t)
    for n in range(1, 10):
        weight = np.sin(np.pi * n * contact) / n**1.65
        decay = 0.96 / (1 + 0.24 * n + 0.017 * semitones)
        note += weight * np.sin(n * phase * (1 + n**2 * 0.000042)) * np.exp(-t / decay)
    note += 0.04 * band(len(t), 1520, 0.63) * np.exp(-t / 0.014)
    note += 0.09 * band(len(t), 193, 0.29) * np.exp(-t / 0.047)
    note *= (1 - np.exp(-t / 0.004)) * np.minimum(1, (t[-1] - t) * 5)
    pan = rng.uniform(-0.19, 0.19) + (semitones - 10) / 78
    add(strings, start, note * level, pan)


def music():
    # D major pentatonic, shared with the playable notes on the page.
    # Each tuple holds the beat, pitch above D3 and right-hand weight.
    score = (
        [(1, 0, 1), (1.23, 7, 0.59), (2, 16, 0.68), (3.5, 14, 0.57),
         (5, 12, 0.61), (8, 7, 0.49), (9.5, 9, 0.45)],
        [(0, 7, 0.87), (0.25, 14, 0.55), (2.5, 19, 0.65), (4, 16, 0.54),
         (6, 14, 0.42), (11, 9, 0.68), (12, 12, 0.53), (12.5, 16, 0.46)],
        [(1, 4, 0.73), (1.25, 12, 0.67), (2, 19, 0.52), (4.5, 21, 0.57),
         (5.5, 19, 0.48), (7, 16, 0.62), (9, 14, 0.49), (9.5, 12, 0.43)],
        [(0, 0, 0.75), (0.18, 9, 0.55), (0.35, 16, 0.52), (1.5, 14, 0.47),
         (3, 12, 0.6), (7, 9, 0.58), (8.5, 7, 0.46)],
        [(0, 7, 0.84), (0.22, 14, 0.6), (2, 19, 0.59), (4, 21, 0.44),
         (5.5, 24, 0.4), (7, 21, 0.41), (8, 19, 0.47), (11, 16, 0.55)],
        [(0, 2, 0.76), (0.22, 9, 0.49), (1.5, 14, 0.55), (4, 12, 0.57),
         (8, 0, 0.77), (8.25, 7, 0.45), (8.5, 12, 0.5)],
    )
    for bar, phrase in enumerate(score):
        for beat, pitch, level in phrase:
            pluck((16 * bar + beat) * BEAT + rng.normal(0, 0.014), pitch, level)

    # Circular convolution keeps reflections from the terrace seamless.
    reflections = np.zeros_like(strings)
    t = time(3)
    for i in range(2):
        impulse = band(len(t), 720, 1.2) * (1 - np.exp(-t / 0.05)) * np.exp(-t / 0.47)
        source = 0.6 * strings[:, i] + 0.4 * strings[:, 1 - i]
        reflections[:, i] = np.fft.irfft(np.fft.rfft(source) * np.fft.rfft(impulse, n=SIZE))
    strings[:] += 0.38 * reflections * rms(strings) / rms(reflections)


if __name__ == "__main__":
    coast()
    music()
    mix = 0.024 * sea / rms(sea) + 0.019 * strings / rms(strings)
    dest = Path(__file__).resolve().parents[3] / "public/media/coast/sea.mp3"
    dest.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(
        [
            "ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(RATE), "-ac", "2",
            "-i", "pipe:0", "-c:a", "libmp3lame", "-b:a", "112k", "-write_xing", "1", str(dest),
        ],
        input=mix.astype("<f4").tobytes(),
        check=True,
    )
