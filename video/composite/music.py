"""Soft, warm ambient bed: I–vi–IV–V pad + gentle plucked arpeggio. Output music.wav (48k stereo)."""
import json, numpy as np, wave
from pathlib import Path
HERE = Path(__import__('os').environ.get('VID_DIR') or Path(__file__).parent)
total = json.load(open(HERE / "timeline.json"))["total"] + 1.0
SR = 48000; n = int(total * SR); t = np.arange(n) / SR
bpm = 76; beat = 60 / bpm; bar = beat * 4
f = lambda m: 440 * 2 ** ((m - 69) / 12)
chords = [[48, 55, 60, 64], [45, 52, 57, 60], [41, 48, 53, 57], [43, 50, 55, 59]]  # C Am F G
L = np.zeros(n); R = np.zeros(n)
def env(length, a, r):
    e = np.ones(length); ai = min(int(a * SR), length); ri = min(int(r * SR), length)
    e[:ai] = np.linspace(0, 1, ai); e[-ri:] *= np.linspace(1, 0, ri); return e
k = 0; start = 0.0
while start < total:
    ch = chords[k % 4]; s0 = int(start * SR); ln = min(int(bar * 2 * SR), n - s0)
    if ln <= 0: break
    tt = np.arange(ln) / SR; e = env(ln, 1.2, 1.5)
    for i, m in enumerate(ch):
        fr = f(m); ph = np.random.rand() * 6.28
        tone = np.sin(2 * np.pi * fr * tt + ph) + 0.3 * np.sin(2 * np.pi * fr * 2.003 * tt) + 0.12 * np.sin(2 * np.pi * fr * 3.01 * tt)
        pan = 0.3 + 0.4 * (i / 3)
        L[s0:s0 + ln] += tone * e * (1 - pan) * 0.06; R[s0:s0 + ln] += tone * e * pan * 0.06
    # arpeggio (eighth notes) an octave up
    arp = [ch[1] + 12, ch[2] + 12, ch[3] + 12, ch[2] + 12]
    for j in range(16):
        ts = start + j * beat / 2
        if ts >= total - 1: break
        a0 = int(ts * SR); al = min(int(1.6 * SR), n - a0); ta = np.arange(al) / SR
        fr = f(arp[j % 4]); note = (np.sin(2 * np.pi * fr * ta) + 0.25 * np.sin(4 * np.pi * fr * ta)) * np.exp(-ta * 3.2) * np.minimum(1, ta * 200)
        p = 0.5 + 0.25 * np.sin(j)
        L[a0:a0 + al] += note * (1 - p) * 0.05; R[a0:a0 + al] += note * p * 0.05
    start += bar * 2; k += 1
# simple reverb-ish: a few delayed copies
for d, g in [(0.11, .25), (0.23, .18), (0.37, .12)]:
    di = int(d * SR); L[di:] += R[:-di] * g; R[di:] += L[:-di] * g
fade = np.ones(n); fi = int(2 * SR); fo = int(4 * SR)
fade[:fi] = np.linspace(0, 1, fi); fade[-fo:] = np.linspace(1, 0, fo)
st = np.stack([L * fade, R * fade], 1); st /= np.abs(st).max() * 1.05
with wave.open(str(HERE / "music.wav"), "w") as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((st * 32767).astype(np.int16).tobytes())
print("music ok", total)
