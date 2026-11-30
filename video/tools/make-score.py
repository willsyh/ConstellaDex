"""Synthesises the film's score (23 s, 48 kHz stereo) so the project needs no outside audio.

Ambient pad -> a chime as each constellation draws in -> rumble and riser as the black hole
pulls everything in -> silence inside -> a bright swell when the app appears.
Usage: python tools/make-score.py film/assets/score.wav
"""
import sys
import wave

import numpy as np
from scipy.signal import butter, sosfilt

SR, DUR = 48000, 23.0
t = np.arange(int(SR * DUR)) / SR
rng = np.random.default_rng(88)
L = np.zeros_like(t)
R = np.zeros_like(t)


def env(a, b, c, d):
    """Trapezoid gain: 0 before a, ramps to 1 at b, holds to c, back to 0 at d."""
    return np.clip(np.minimum((t - a) / max(b - a, 1e-6), (d - t) / max(d - c, 1e-6)), 0, 1)


def note(f):
    return 440.0 * 2 ** ((f - 69) / 12)


# --- ambient pad (A minor add9), detuned pairs panned apart ---
pad = env(0, 3.5, 15.2, 15.9)
for m, g in [(45, 0.22), (52, 0.16), (57, 0.12), (60, 0.09), (64, 0.07), (71, 0.05)]:
    f = note(m)
    lfo = 0.75 + 0.25 * np.sin(2 * np.pi * (0.07 + m * 0.002) * t + m)
    L += g * pad * lfo * np.sin(2 * np.pi * f * 0.998 * t)
    R += g * pad * lfo * np.sin(2 * np.pi * f * 1.002 * t + 0.6)

# --- chimes as constellations draw in ---
chimes = [(0.35, 81, -0.4), (0.7, 84, 0.4), (2.1, 79, -0.3), (3.55, 88, 0.35), (5.0, 83, -0.35),
          (6.45, 86, 0.3), (7.9, 81, -0.25), (12.7, 88, 0.5), (13.2, 84, -0.5), (13.6, 91, 0.2)]
for at, m, pan in chimes:
    k = t >= at
    tt = t[k] - at
    f = note(m)
    s = (np.sin(2 * np.pi * f * tt) + 0.35 * np.sin(2 * np.pi * f * 2.01 * tt)) * np.exp(-tt * 2.2) * 0.11
    s *= np.clip(tt / 0.004, 0, 1)
    L[k] += s * (1 - pan) * 0.7
    R[k] += s * (1 + pan) * 0.7

# --- black hole: sub rumble + rising noise ---
rum = env(9.6, 12.5, 15.4, 15.75) * (0.4 + 0.6 * np.clip((t - 12.5) / 3.2, 0, 1) ** 2)
fsub = 32 + 26 * np.clip((t - 9.6) / 6, 0, 1) ** 2
phase = 2 * np.pi * np.cumsum(fsub) / SR
sub = 0.42 * rum * np.sin(phase) * (1 + 0.3 * np.sin(2 * np.pi * 7 * t))
L += sub
R += sub
noise = rng.standard_normal((2, len(t)))
riser = np.zeros((2, len(t)))
# filtered noise in slices whose band climbs with time
for a in np.arange(11.5, 15.75, 0.25):
    x = (a - 11.5) / 4.25
    lo, hi = 120 + 1800 * x ** 2, 600 + 7000 * x ** 2
    sos = butter(2, [lo, hi], btype='band', fs=SR, output='sos')
    w = env(a - 0.25, a, a + 0.25, a + 0.5)
    riser += sosfilt(sos, noise, axis=1) * w * (0.05 + 0.3 * x ** 2.5)
cut = t < 15.72
L += riser[0] * cut
R += riser[1] * cut

# --- app reveal at 15.9 s: soft boom + bright swell (F major add9 -> held) ---
k = t >= 15.95
tt = t[k] - 15.95
boom = 0.55 * np.sin(2 * np.pi * (70 * np.exp(-tt * 3) + 38) * tt) * np.exp(-tt * 2.5)
L[k] += boom
R[k] += boom
swell = env(15.95, 16.6, 21.8, 23.0)
for m, g in [(53, 0.14), (60, 0.11), (65, 0.09), (69, 0.08), (72, 0.06), (79, 0.035)]:
    f = note(m)
    L += g * swell * np.sin(2 * np.pi * f * 0.999 * t)
    R += g * swell * np.sin(2 * np.pi * f * 1.001 * t + 0.4)
shimmer = env(16.0, 16.3, 17.0, 18.5)
for i, m in enumerate([84, 88, 91, 96]):
    at = 16.05 + i * 0.09
    kk = t >= at
    tt2 = t[kk] - at
    s = 0.07 * np.sin(2 * np.pi * note(m) * tt2) * np.exp(-tt2 * 1.6)
    L[kk] += s * (1.2 - i * 0.2)
    R[kk] += s * (0.8 + i * 0.2)
_ = shimmer

# --- simple room: two short feedback delays for space ---
for d, g in [(0.113, 0.28), (0.197, 0.22)]:
    n = int(SR * d)
    for _ in range(3):
        L[n:] += g * R[:-n]
        R[n:] += g * L[:-n]

mix = np.stack([L, R], axis=1)
mix *= 0.89 / np.max(np.abs(mix))
fade = np.clip(t / 0.05, 0, 1) * np.clip((DUR - t) / 0.3, 0, 1)
mix *= fade[:, None]
pcm = (mix * 32767).astype('<i2')
with wave.open(sys.argv[1], 'wb') as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes(pcm.tobytes())
print('wrote', sys.argv[1], f'{DUR}s')
