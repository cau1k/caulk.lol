"""Render Jupiter's Latin replies with eSpeak NG, FFmpeg and the Walzer throat stem.

Run from any directory: python scripts/audio/voice.py path/to/artifacts/throat-wasm.wav
"""

import argparse
from array import array
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory
import wave

media = Path(__file__).resolve().parents[2] / "apps/blog/public/media/skills"
lines = (
    ("audet", "Quis audet?", 131, 33),
    ("iterum", "Iterum?", 119, 38),
    ("satis", "Satis est.", 122, 26),
)


def render(stem, folder, name, words, speed, pitch):
    speech = folder / "latin.wav"
    subprocess.run(
        [
            "espeak-ng",
            "-v",
            "la+croak",
            "-s",
            str(speed),
            "-p",
            str(pitch),
            "-w",
            speech,
            words,
        ],
        check=True,
    )
    # Retain the unmodulated consonants in the main voice. The second throat is
    # pitched down and flutters; a sidechain opens the Walzer reeds on each syllable.
    graph = (
        "[0:a]aresample=24000,asetrate=20200,aresample=24000,highpass=f=58,lowpass=f=4200,"
        "silenceremove=stop_periods=1:stop_duration=0.14:stop_threshold=-54dB,asplit=3[mouth][fold][key];"
        "[fold]asetrate=16200,aresample=24000,atempo=1.4815,lowpass=f=790,"
        "tremolo=f=23:d=0.58,adelay=12:all=1[rough];"
        "[1:a]aformat=channel_layouts=mono,aresample=24000[reed];"
        "[reed][key]sidechaingate=threshold=0.024:ratio=6:attack=7:release=48[bronze];"
        "[mouth][rough][bronze]amix=inputs=3:duration=first:weights='1 0.64 0.37':normalize=0,"
        "aecho=0.83:0.85:49|111|196:0.22|0.15|0.08,lowpass=f=4400[out]"
    )
    pcm = array(
        "h",
        subprocess.check_output(
            [
                "ffmpeg",
                "-v",
                "error",
                "-i",
                speech,
                "-i",
                stem,
                "-filter_complex",
                graph,
                "-map",
                "[out]",
                "-ar",
                "24000",
                "-ac",
                "1",
                "-f",
                "s16le",
                "-",
            ]
        ),
    )
    # Peak-match the three performances. Leave headroom for the impact and the wind.
    scale = 11900 / max(map(abs, pcm))
    with wave.open(str(media / f"{name}.wav"), "wb") as output:
        output.setparams((1, 2, 24000, 0, "NONE", "not compressed"))
        output.writeframes(
            array("h", (round(sample * scale) for sample in pcm)).tobytes()
        )


if __name__ == "__main__":
    args = argparse.ArgumentParser(description=__doc__)
    args.add_argument("stem", type=Path)
    with TemporaryDirectory() as temp:
        stem = args.parse_args().stem
        for line in lines:
            render(stem, Path(temp), *line)
