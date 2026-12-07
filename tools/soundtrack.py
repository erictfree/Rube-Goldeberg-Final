"""soundtrack.py — rebuild the montage soundtrack from the notes each scene logged.

usage: python3 tools/soundtrack.py <outDir> <scene> [scene ...]   (in montage order)
Writes <outDir>/soundtrack.wav. The voices mirror the ones in machine.js.
"""
import json
import sys
import wave

import numpy as np

SR = 44100
FPS = 30


def env(n, attack, decay):
    t = np.arange(n) / SR
    return np.minimum(t / attack, 1.0) * np.exp(-t * (6.9 / decay))


def tri(phase):
    return 2 / np.pi * np.arcsin(np.sin(phase))


def voice(name, midi, gain):
    f = 440 * 2 ** ((midi - 69) / 12)
    g = gain * 0.5
    if name == "bell":
        n = int(SR * 1.5)
        t = np.arange(n) / SR
        return g * env(n, 0.005, 1.4) * (np.sin(2 * np.pi * f * t) + 0.35 * np.sin(2 * np.pi * f * 2.76 * t)) / 1.35
    if name == "thunk":
        n = int(SR * 0.2)
        t = np.arange(n) / SR
        freq = f * (1 + 0.6 * np.exp(-t / 0.02))
        return g * env(n, 0.003, 0.16) * np.sin(2 * np.pi * np.cumsum(freq) / SR)
    if name == "whoosh":
        n = int(SR * 0.65)
        t = np.arange(n) / SR
        freq = f * 4 ** np.minimum(t / 0.55, 1)
        ph = 2 * np.pi * np.cumsum(freq) / SR
        body = 0.5 * np.sin(ph) + 0.25 * np.sin(2 * ph) + 0.12 * np.sin(3 * ph)
        return g * np.sin(np.pi * np.minimum(t / 0.6, 1)) ** 1.5 * body
    if name == "lift":
        n = int(SR * 1.0)
        t = np.arange(n) / SR
        freq = f * 4 ** np.minimum(t / 0.9, 1)
        shape = np.minimum(t / 0.08, 1) * np.minimum(np.maximum(0.95 - t, 0) / 0.25, 1)
        return g * 0.6 * shape * tri(2 * np.pi * np.cumsum(freq) / SR)
    n = int(SR * 0.5)  # pluck
    t = np.arange(n) / SR
    return g * env(n, 0.004, 0.45) * tri(2 * np.pi * f * t)


def main():
    out_dir, scenes = sys.argv[1], sys.argv[2:]
    clips = [json.load(open(f"{out_dir}/{s}.json")) for s in scenes]
    total = sum(c["frames"] for c in clips) / FPS
    mix = np.zeros(int(SR * (total + 2)))
    offset = 0.0
    for c in clips:
        for note in c["notes"]:
            start = int(SR * (offset + note["frame"] / FPS))
            v = voice(note["voice"], note["midi"], note["gain"])
            mix[start : start + len(v)] += v[: len(mix) - start]
        offset += c["frames"] / FPS
    # a little room: two quiet echoes
    for delay, level in ((0.09, 0.22), (0.19, 0.1)):
        d = int(SR * delay)
        mix[d:] += level * mix[:-d]
    mix = mix[: int(SR * total)]
    fade = int(SR * 0.35)
    mix[-fade:] *= np.linspace(1, 0, fade)
    mix = np.tanh(mix * 1.4)
    pcm = (mix * 0.9 * 32767).astype("<i2")
    with wave.open(f"{out_dir}/soundtrack.wav", "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(np.repeat(pcm, 2).tobytes())
    print(f"soundtrack: {total:.2f} s, peak {np.abs(mix).max():.2f}")


if __name__ == "__main__":
    main()
