"""Synthesize lab sound effects for the reactor scene as small mono WAV files."""
import sys
import wave
import numpy as np

SR = 22050
rng = np.random.default_rng(7)
out_dir = sys.argv[1]


def t_of(sec):
    return np.arange(int(SR * sec)) / SR


def lowpass(x, cutoff):
    a = np.exp(-2 * np.pi * cutoff / SR)
    y = np.zeros_like(x)
    acc = 0.0
    for i, v in enumerate(x):
        acc = (1 - a) * v + a * acc
        y[i] = acc
    return y


def highpass(x, cutoff):
    return x - lowpass(x, cutoff)


def env(n, attack, release_sec=None, decay=None):
    e = np.ones(n)
    a = max(1, int(attack * SR))
    e[:a] = np.linspace(0, 1, a)
    if decay is not None:
        e *= np.exp(-np.arange(n) / SR * decay)
    if release_sec:
        r = int(release_sec * SR)
        e[-r:] *= np.linspace(1, 0, r)
    return e


def save(name, x, peak=0.9):
    x = np.asarray(x, dtype=float)
    m = np.max(np.abs(x)) or 1
    x = (x / m * peak * 32767).astype(np.int16)
    with wave.open(f"{out_dir}/{name}.wav", "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(x.tobytes())


def saw(freq_curve, t):
    phase = np.cumsum(freq_curve) / SR
    return 2 * (phase % 1) - 1


# electrical hum: mains hum with harmonics and a slow flutter
t = t_of(5)
hum = sum(np.sin(2 * np.pi * 60 * k * t) / k for k in (1, 2, 3, 5))
hum += 0.15 * saw(np.full(len(t), 120), t)
hum *= 0.85 + 0.15 * np.sin(2 * np.pi * 0.7 * t)
save("hum", hum * env(len(t), 0.4, 0.4), 0.8)

# metal clank: inharmonic partials with a noisy strike
t = t_of(0.9)
clank = sum(np.sin(2 * np.pi * f * t) * np.exp(-t * d) for f, d in ((310, 6), (737, 8), (1190, 10), (1873, 13), (2710, 17)))
strike = highpass(rng.standard_normal(len(t)), 1500) * np.exp(-t * 60)
save("clank", clank + 2 * strike)

# heavy clunk: low thud plus clank, for the blast door
t = t_of(0.8)
thud = np.sin(2 * np.pi * (70 - 30 * t) * t) * np.exp(-t * 7)
save("clunk", 1.5 * thud + 0.4 * clank[: len(t)] + lowpass(rng.standard_normal(len(t)), 300) * np.exp(-t * 12))

# electric arc: buzzing sawtooth gated by random crackle, plus hiss
t = t_of(0.7)
gate = np.repeat((rng.random(len(t) // 200 + 1) > 0.35).astype(float), 200)[: len(t)]
buzz = saw(np.full(len(t), 110), t) * gate
crackle = highpass(rng.standard_normal(len(t)), 2500) * np.repeat(rng.random(len(t) // 120 + 1) ** 4, 120)[: len(t)]
save("zap", (0.5 * buzz + 1.2 * crackle) * env(len(t), 0.002, 0.15))

# relay / breaker: two hard clacks then a dying buzz
t = t_of(0.6)
x = np.zeros(len(t))
for at in (0.0, 0.05):
    i = int(at * SR)
    n = int(0.03 * SR)
    x[i : i + n] += highpass(rng.standard_normal(n), 800) * np.exp(-np.arange(n) / SR * 160)
i = int(0.08 * SR)
tb = t[i:] - t[i]
x[i:] += 0.25 * saw(np.full(len(tb), 100), tb) * np.exp(-tb * 6)
save("relay", x)

# Geiger counter: random clicks, getting busier
t = t_of(1.8)
x = np.zeros(len(t))
pos = 0.0
while pos < 1.75:
    rate = 15 + 40 * pos
    pos += rng.exponential(1 / rate)
    i = int(pos * SR)
    n = int(0.003 * SR)
    if i + n < len(x):
        x[i : i + n] += np.exp(-np.arange(n) / SR * 1500) * (1 if rng.random() > 0.5 else -1)
save("geiger", highpass(x, 1000), 0.8)

# klaxon: a rising "whoop" with a rich, buzzy tone
t = t_of(1.0)
f = 380 + 520 * np.clip(t / 0.85, 0, 1) ** 1.4
k = saw(f, t) + 0.5 * saw(f * 1.5, t)
save("klaxon", lowpass(k, 3000) * env(len(t), 0.02, 0.12), 0.75)

# pump motor spinning up: a whine that climbs, with rumble
t = t_of(1.8)
f = 50 + 260 * (t / 1.8) ** 1.5
motor = saw(f, t) + 0.6 * np.sin(2 * np.pi * np.cumsum(f * 3) / SR)
rumble = lowpass(rng.standard_normal(len(t)), 200) * 3
save("pump", lowpass(motor, 2500) + rumble, 0.85)

# steam hiss
t = t_of(1.3)
hiss = highpass(rng.standard_normal(len(t)), 3000)
save("hiss", hiss * env(len(t), 0.04, 0.6), 0.6)

# shower: spray with patter
t = t_of(2.0)
spray = lowpass(highpass(rng.standard_normal(len(t)), 900), 6000)
patter = np.repeat(rng.random(len(t) // 300 + 1), 300)[: len(t)]
save("water", spray * (0.6 + 0.4 * patter) * env(len(t), 0.08, 0.3), 0.6)

# console beeps: up-down chirp, like an old terminal
parts = []
for f, d in ((1320, 0.07), (0, 0.04), (1760, 0.07), (0, 0.04), (1320, 0.09)):
    tt = t_of(d)
    tone = np.sign(np.sin(2 * np.pi * f * tt)) * 0.5 if f else np.zeros(len(tt))
    parts.append(lowpass(tone, 4000) * env(len(tt), 0.003, 0.01))
save("beep", np.concatenate(parts), 0.5)

# bubbling goo: a few blups that sweep upward
t = t_of(0.9)
x = np.zeros(len(t))
for at, base in ((0.0, 180), (0.22, 240), (0.4, 150), (0.62, 210)):
    i = int(at * SR)
    tb = t_of(0.09)
    fb = base + 900 * tb
    x[i : i + len(tb)] += np.sin(2 * np.pi * np.cumsum(fb) / SR) * np.sin(np.pi * tb / 0.09)
save("bubble", x, 0.7)

# explosion: a noise blast with a deep falling boom and crackle
t = t_of(2.0)
blast = lowpass(rng.standard_normal(len(t)), 700) * np.exp(-t * 2.2)
boom = np.sin(2 * np.pi * np.cumsum(55 - 25 * t) / SR) * np.exp(-t * 2.5)
crack = highpass(rng.standard_normal(len(t)), 2000) * np.exp(-t * 9) * np.repeat(rng.random(len(t) // 150 + 1) ** 3, 150)[: len(t)]
save("explosion", (4 * blast + 2 * boom + crack) * env(len(t), 0.004))

# a second, bigger explosion so two blasts can overlap without cutting each other off
t = t_of(2.4)
blast = lowpass(rng.standard_normal(len(t)), 500) * np.exp(-t * 1.6)
boom = np.sin(2 * np.pi * np.cumsum(45 - 20 * t) / SR) * np.exp(-t * 1.8)
save("blast", (4 * blast + 2.5 * boom) * env(len(t), 0.004))

# laser bolt: a bright "pew", sweeping down fast
t = t_of(0.28)
f = 1900 * np.exp(-t * 9) + 260
pew = np.sin(2 * np.pi * np.cumsum(f) / SR) + 0.4 * np.sign(np.sin(2 * np.pi * np.cumsum(f * 0.5) / SR))
save("laser", pew * env(len(t), 0.003, decay=9), 0.6)

# laser turret charging: a whine climbing in pitch, with a buzz
t = t_of(0.9)
f = 220 + 1500 * (t / 0.9) ** 2
whine = np.sin(2 * np.pi * np.cumsum(f) / SR) + 0.3 * saw(f / 2, t)
save("charge", lowpass(whine, 5000) * env(len(t), 0.05, 0.06), 0.55)

# UFO takeoff: a warbling, theremin-like sweep (two pitches, so both can play at once)
for name, base in (("ufo1", 520), ("ufo2", 700)):
    t = t_of(1.6)
    f = base + 300 * np.sin(2 * np.pi * 7 * t) + 900 * (t / 1.6) ** 2
    warble = np.sin(2 * np.pi * np.cumsum(f) / SR) + 0.25 * np.sin(2 * np.pi * np.cumsum(f * 2) / SR)
    save(name, warble * env(len(t), 0.08, 0.5), 0.5)

print("ok")
