"""Render the night soundscape with NumPy and FFmpeg (libmp3lame).

Run this file directly. All sounds are synthesized, including the impulse response.
57.6 seconds is 2,205 whole MP3 frames at 44.1 kHz. The Xing header carries
encoder delay and padding for gapless decoding in Web Audio. Decoders that
leave this extra frame in place return 1,105 leading and 47 trailing samples
at 44.1 kHz. Keep playback timing in sync if changing rate or duration.
"""

import subprocess
from pathlib import Path

import numpy as np

RATE = 44_100
SIZE = 2205 * 1152
PERIOD = SIZE / RATE
TAU = 2 * np.pi
rng = np.random.default_rng(1210)
field = np.zeros((SIZE, 2))
voices = np.zeros_like(field)


def unit(signal):
    return signal / np.sqrt(np.mean(signal * signal))


def band(size, centre, width):
    """Filter random phases on the loop's own frequency grid. Width in octaves."""
    hz = np.fft.rfftfreq(size, 1 / RATE)
    spread = np.log2(np.maximum(hz, 1) / centre) / width
    amplitude = np.exp(-0.5 * spread**2)
    phases = rng.uniform(-np.pi, np.pi, len(hz))
    return unit(np.fft.irfft(amplitude * np.exp(1j * phases), n=size))


def gust(cycles):
    # A slow, irregular envelope shared by related sounds (leaves and branches).
    bins = np.zeros(SIZE // 2 + 1, dtype=complex)
    bins[1 : cycles + 1] = np.exp(1j * rng.uniform(-np.pi, np.pi, cycles))
    return 0.5 + 0.5 * np.tanh(unit(np.fft.irfft(bins)) * 0.81)


def wind():
    weather = gust(9)
    branches = gust(37)
    # Correlated pressure in the bass. More space between close leaves on each side.
    base = band(SIZE, 101, 0.72) * (0.21 + 0.25 * weather)
    breath = band(SIZE, 340, 0.61) * (0.06 + 0.12 * branches)
    for channel in field.T:
        channel += base + breath
        channel += band(SIZE, 170, 0.69) * (0.08 + 0.095 * gust(16))
        channel += band(SIZE, 710, 0.59) * (0.014 + 0.07 * weather * gust(31))
        channel += band(SIZE, 2340, 0.74) * (0.009 + 0.054 * branches * gust(98))
        channel += band(SIZE, 5210, 0.44) * (0.002 + 0.013 * gust(135) * gust(450))
        channel += band(SIZE, 448, 0.038) * 0.065 * weather**2 * gust(12)
    for _ in range(175):
        start = rng.uniform(0, PERIOD)
        t = seconds(rng.uniform(0.04, 0.25))
        leaf = band(len(t), rng.uniform(1700, 4500), 0.36) * np.sin(np.pi * t / t[-1]) ** 3
        place(field, start, 0.023 * weather[int(start * RATE)] * leaf, rng.uniform(-1, 1))


def seconds(length):
    return np.arange(2 * round(length * RATE / 2)) / RATE


def place(bus, start, sound, pan):
    """Wrap a stereo event across the seam, preserving any tail from the previous pass."""
    head = int(start * RATE) % SIZE
    cut = min(SIZE - head, len(sound))
    stereo = sound[:, None] * np.sqrt([1 - pan, 1 + pan])
    bus[head : head + cut] += stereo[:cut]
    bus[: len(sound) - cut] += stereo[cut:]


def bell(start, gain, pan):
    t = seconds(18)
    metal = np.zeros_like(t)
    # Hum, prime, minor third, fifth, nominal and crown. Each casting mode
    # is slightly split, so harmonics beat slowly against their own reflections.
    for ratio, level, decay in (
        (0.499, 0.48, 4.1), (1, 0.81, 2.9), (1.192, 0.60, 2.2),
        (1.487, 0.20, 1.9), (2.009, 0.58, 1.5), (2.691, 0.32, 0.8),
        (3.04, 0.33, 0.61), (3.861, 0.24, 0.53), (5.43, 0.225, 0.39),
        (6.36, 0.18, 0.34), (8.42, 0.103, 0.25), (9.98, 0.11, 0.13),
    ):
        f = 196 * ratio
        wave = np.sin(TAU * f * t) + 0.59 * np.sin(TAU * f * 1.0022 * t)
        metal += level * wave * np.exp(-t / decay)
    metal *= (1 - np.exp(-t / 0.024)) * np.minimum(1, (18 - t) / 0.6)
    place(voices, start, gain * metal, pan)


def swell(start, length, pitch, level, pan):
    """Stagger a few bowed harmonics. Raise the vowel resonances on the high voices."""
    t = seconds(length)
    for side in (-1, 1):
        envelope = np.sin(np.pi * t / length) ** rng.uniform(1.8, 3.4)
        vibrato = rng.uniform(0.65, 0.98) + 0.11 * np.sin(TAU * t / 9)
        freq = pitch * (1 + 0.0018 * side + 0.0025 * np.sin(TAU * t * vibrato))
        phase = TAU * np.cumsum(freq) / RATE
        chord = np.zeros_like(t)
        for n in range(1, 11):
            gain = n ** -1.65
            if pitch > 130:
                gain += 0.4 * np.exp(-(((pitch * n - 510) / 134) ** 2))
            chord += gain * np.sin(n * phase + rng.uniform(0, TAU))
        place(voices, start, level * envelope * unit(chord), pan + side * 0.31)


def raven(start, length, pitch, pan):
    t = seconds(length)
    x = t / length
    throat = 1 + 0.081 * band(len(t), 57, 0.63)
    sweep = pitch * (0.82 + 0.24 * np.sin(3.3 * x) - 0.18 * x)
    phase = TAU * np.cumsum(sweep * throat) / RATE
    cry = 0.33 * np.sin(phase) + np.sin(2 * phase) + 0.46 * np.sin(3 * phase)
    cry *= 1 + 0.49 * np.sin(phase * 0.19)
    cry += 0.51 * band(len(t), 1220, 0.54)
    place(voices, start, 0.054 * cry * np.sin(np.pi * x) ** 1.7, pan)


def echoes():
    # A circular convolution places the last few seconds of reverberation
    # before the first bell. Let high frequencies die sooner in the fog.
    t = seconds(6)
    for i in range(2):
        impulse = np.zeros_like(t)
        for centre, decay, weight in ((335, 1.08, 1), (1160, 0.78, 0.62), (3280, 0.4, 0.3)):
            impulse += weight * band(len(t), centre, 1) * np.exp(-t / decay)
        impulse *= (1 - np.exp(-t / 0.09)) * np.minimum(1, 6 - t)
        spectrum = np.fft.rfft(voices[:, i] * 0.7 + voices[:, 1 - i] * 0.3)
        reflection = np.fft.irfft(spectrum * np.fft.rfft(impulse, n=SIZE))
        field[:, i] += 0.79 * voices[:, i] + 0.22 * unit(reflection)


def compose():
    wind()
    for part in (
        (47, 25, 49, 0.29, 0), (52, 19, 146.83, 0.056, -0.21),
        (6, 24, 73.42, 0.14, -0.05), (13, 21, 49, 0.21, 0.05),
        (18, 15, 233.08, 0.047, -0.26), (20, 14, 220, 0.026, 0.24),
        (25, 23, 98, 0.10, -0.08), (29, 17, 73.42, 0.16, 0.1),
        (39, 21, 65.41, 0.19, 0.02), (40, 16, 196, 0.05, 0.19),
        (44, 14, 293.66, 0.027, -0.39),
    ):
        swell(*part)
    bell(1.68, 0.50, 0.30)
    bell(33.92, 0.39, 0.29)
    bell(39.75, 0.28, 0.29)
    raven(13.8, 0.48, 590, -0.37)
    raven(14.69, 0.39, 562, -0.42)
    raven(45.4, 0.54, 512, 0.33)
    echoes()
    return unit(field) * 0.042


if __name__ == "__main__":
    dest = Path(__file__).resolve().parents[3] / "public/media/night/dusk.mp3"
    dest.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(
        [
            "ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(RATE), "-ac", "2",
            "-i", "pipe:0", "-c:a", "libmp3lame", "-b:a", "128k", "-write_xing", "1", str(dest),
        ],
        input=compose().astype("<f4").tobytes(),
        check=True,
    )
