"""Step 2: synthesise music + SFX, place the voice-over from timeline.json, duck the music
under the voice, master to about -16 LUFS and write mix.wav + stems.

Run:  uv run --offline --no-project --with numpy==2.5.5 python -I pitch/video/tools/make_audio.py
Needs ffmpeg (winget) to decode the mp3s and write 24-bit wavs.
"""
import json
import os
import re
import subprocess

import numpy as np

SR = 48000
HERE = os.path.dirname(os.path.abspath(__file__))
VIDEO = os.path.dirname(HERE)
AUDIO = os.path.join(VIDEO, "audio")
FFBIN = os.path.join(os.environ["LOCALAPPDATA"], "Microsoft", "WinGet", "Links")
FFMPEG = os.path.join(FFBIN, "ffmpeg.exe")
rng = np.random.default_rng(6096)

TL = json.load(open(os.path.join(VIDEO, "timeline.json"), encoding="utf-8"))
TOTAL = TL["total_duration"]
N = int(round(TOTAL * SR))
SC = {s["id"]: s for s in TL["scenes"]}

BPM = 96.0
BEAT = 60.0 / BPM          # 0.625 s
BAR = 4 * BEAT             # 2.5 s


def db(x):
    return 10 ** (x / 20)


def mtof(m):
    return 440.0 * 2 ** ((m - 69) / 12)


def tarr(dur):
    return np.arange(int(dur * SR)) / SR


def add(buf, sig, t0, pan=0.0, gain=1.0):
    """Add a mono signal into a stereo buffer at time t0 (seconds), with constant-power pan."""
    i0 = int(round(t0 * SR))
    if i0 >= buf.shape[0] or i0 + len(sig) <= 0:
        return
    s0 = max(0, -i0)
    i1 = min(buf.shape[0], i0 + len(sig))
    seg = sig[s0:s0 + (i1 - max(i0, 0))] * gain
    a = (pan + 1) * np.pi / 4
    buf[max(i0, 0):i1, 0] += seg * np.cos(a)
    buf[max(i0, 0):i1, 1] += seg * np.sin(a)


def add_st(buf, sig2, t0, gain=1.0):
    """Add a stereo (n,2) signal."""
    i0 = int(round(t0 * SR))
    s0 = max(0, -i0)
    i1 = min(buf.shape[0], i0 + len(sig2))
    if i1 <= max(i0, 0):
        return
    buf[max(i0, 0):i1] += sig2[s0:s0 + (i1 - max(i0, 0))] * gain


# ------------------------------------------------------------------ reverb (comb + allpass)
def comb_block(x, D, g):
    y = x.copy()
    for k in range(D, len(x), D):
        m = min(D, len(x) - k)
        y[k:k + m] += g * y[k - D:k - D + m]
    return y


def allpass_block(x, D, g):
    y = np.zeros_like(x)
    for k in range(0, len(x), D):
        xs = x[k:k + D]
        prev_x = x[k - D:k] if k >= D else np.zeros(len(xs))
        prev_y = y[k - D:k] if k >= D else np.zeros(len(xs))
        y[k:k + D] = -g * xs + prev_x[:len(xs)] + g * prev_y[:len(xs)]
    return y


def reverb(x, rt60=2.0):
    """Schroeder reverb, stereo in -> wet stereo out (decorrelated L/R delay sets)."""
    out = np.zeros_like(x)
    sets = [(1427, 1637, 1783, 1931, 241, 83), (1481, 1699, 1847, 1993, 251, 89)]
    for ch in range(2):
        c1, c2, c3, c4, a1, a2 = sets[ch]
        src = x[:, ch]
        acc = np.zeros(len(src))
        for D in (c1, c2, c3, c4):
            g = 10 ** (-3 * D / (rt60 * SR))
            acc += comb_block(src, D, g)
        acc /= 4.0
        acc = allpass_block(acc, a1, 0.7)
        acc = allpass_block(acc, a2, 0.7)
        # soften: gentle low-pass so the tail is warm
        k = np.array([0.2, 0.3, 0.3, 0.2])
        acc = np.convolve(acc, k, mode="same")
        out[:, ch] = acc
    return out


# ------------------------------------------------------------------ voices for the music
def epiano(m, dur, vel=0.8):
    f = mtof(m)
    t = tarr(dur + 0.05)
    sig = np.zeros_like(t)
    for det in (-0.0012, 0.0012):
        ff = f * (1 + det)
        for k, (a, tau) in enumerate([(1.0, 1.4), (0.75, 0.8), (0.4, 0.45), (0.22, 0.28), (0.1, 0.16)], start=1):
            sig += 0.5 * a * np.exp(-t / tau) * np.sin(2 * np.pi * ff * k * t + 0.3 * k)
    # soft tine at onset
    sig += 0.05 * vel * np.exp(-t / 0.05) * np.sin(2 * np.pi * f * 5.97 * t)
    att = np.minimum(1.0, t / 0.004)
    rel = np.minimum(1.0, np.maximum(0.0, (dur + 0.05 - t) / 0.08))
    return sig * att * rel * vel


def pad_voice(m, dur, rel=0.9):
    f = mtof(m)
    L = dur + rel
    t = tarr(L)
    sig = np.zeros_like(t)
    for cents in (-7, 0, 7):
        ff = f * 2 ** (cents / 1200)
        ph = rng.uniform(0, 2 * np.pi, 3)
        sig += np.sin(2 * np.pi * ff * t + ph[0]) + 0.5 * np.sin(2 * np.pi * 2 * ff * t + ph[1]) + 0.25 * np.sin(2 * np.pi * 3 * ff * t + ph[2])
    a = 0.7
    env = np.minimum(1.0, t / a)
    env = 0.5 - 0.5 * np.cos(np.pi * env)
    r = np.minimum(1.0, np.maximum(0.0, (L - t) / rel))
    r = 0.5 - 0.5 * np.cos(np.pi * r)
    return sig * env * r / 3.0


def sub_voice(m, dur):
    f = mtof(m)
    t = tarr(dur + 0.12)
    sig = np.sin(2 * np.pi * f * t) + 0.6 * np.sin(2 * np.pi * 2 * f * t) + 0.22 * np.sin(2 * np.pi * 3 * f * t)
    att = np.minimum(1.0, t / 0.03)
    rel = np.minimum(1.0, np.maximum(0.0, (dur + 0.12 - t) / 0.12))
    return np.tanh(1.4 * sig) / np.tanh(1.4) * att * rel


# chord voicings (midi). Am F C G
CHORDS = {
    "Am": dict(pad=[57, 60, 64], root=33, arp=[57, 60, 64, 69], top=[72, 76, 81]),
    "F": dict(pad=[57, 60, 65], root=29, arp=[53, 57, 60, 65], top=[72, 77, 81]),
    "C": dict(pad=[55, 60, 64], root=36, arp=[55, 60, 64, 67], top=[72, 76, 79]),
    "G": dict(pad=[55, 59, 62], root=31, arp=[55, 59, 62, 67], top=[71, 74, 79]),
}
BASE = ["Am", "F", "C", "G"]

T_B = SC["s04_app_enrol_healthy"]["start"]
T_C = SC["s07_how"]["start"]
T_D = SC["s10_close"]["start"]
T_WOW = [s["time"] for s in SC["s05_app_wobble_live"]["sfx"] if s["type"] == "alert_check"][0]


def snap_bar(t):
    return int(round(t / BAR))


BAR_B = snap_bar(T_B)
BAR_C = snap_bar(T_C)
BAR_D = snap_bar(T_D)
NBARS = int(np.ceil(TOTAL / BAR)) + 1
LAST_BAR = int(TOTAL // BAR)  # bar that holds the final chord


def chord_for(n):
    if n < BAR_D:
        return BASE[n % 4]
    seq = ["F", "C", "G", "Am", "C"]
    return seq[min(n - BAR_D, len(seq) - 1)] if n - BAR_D < 4 else "C"


def intensity(t):
    """Overall music level curve (linear, 1.0 = app block)."""
    pts = [(0, 0.50), (T_B - 8, 0.60), (T_B, 0.82), (T_WOW - 2.6, 0.95), (T_WOW, 1.08), (T_WOW + 6, 1.0),
           (T_C - 1, 0.92), (T_C + 2, 0.86), (T_D - 1, 0.92), (T_D + 1.5, 1.22), (TOTAL - 1.6, 1.15), (TOTAL, 0.0)]
    xs, ys = zip(*pts)
    return np.interp(t, xs, ys)


def build_music():
    bus = np.zeros((N, 2))      # goes through reverb
    dry = np.zeros((N, 2))      # bass, kick, hats
    hit_hat, hit_open, hit_kick = [], [], []

    for n in range(NBARS):
        t0 = n * BAR
        if t0 >= TOTAL:
            break
        name = chord_for(n)
        ch = CHORDS[name]
        final = n >= LAST_BAR
        bar_dur = min(BAR, TOTAL - t0) if not final else min(BAR, TOTAL - t0)
        # pad
        pad_gain = 0.55 if t0 < T_B else 0.50
        d = BAR if not final else max(0.5, TOTAL - t0 - 0.9)
        for m in ch["pad"]:
            add(bus, pad_voice(m, d), t0, pan=rng.uniform(-0.3, 0.3), gain=pad_gain)
        add(bus, pad_voice(ch["pad"][0] - 12, d), t0, pan=0.0, gain=pad_gain * 0.8)
        for m in ch["pad"]:
            add(bus, pad_voice(m + 12, d), t0, pan=rng.uniform(-0.5, 0.5), gain=pad_gain * 0.30)
        # bass: from bar 2 onward
        if n >= 2:
            bass_gain = 0.20 if t0 < T_B else 0.28
            if final:
                add(dry, sub_voice(ch["root"], d), t0, gain=bass_gain)
            else:
                add(dry, sub_voice(ch["root"], BEAT * 2.7), t0, gain=bass_gain)
                add(dry, sub_voice(ch["root"], BEAT * 1.0), t0 + BEAT * 3.0, gain=bass_gain * 0.8)
        # e-piano: sparse chords early, arpeggio in the app block and later
        if final:
            for i, m in enumerate(ch["arp"] + [ch["top"][1]]):
                add(bus, epiano(m, 2.0, 0.6), t0 + i * 0.06, pan=(-0.25 + 0.15 * i), gain=0.55)
            continue
        if n >= 3 and t0 < T_B - 6:
            for i, m in enumerate(ch["pad"]):
                add(bus, epiano(m, BEAT * 1.9, 0.55), t0 + (0.0 if i == 0 else 0.02 * i), pan=(-0.2 + 0.2 * i), gain=0.55)
            add(bus, epiano(ch["arp"][2], BEAT * 1.5, 0.45), t0 + BEAT * 2.5, pan=0.2, gain=0.5)
        elif n >= 3:
            pattern = [0, 1, 2, 3, 2, 1, 2, 3]
            if t0 >= T_D:
                pattern = [0, 2, 3, 2, 3, 2, 1, 2]
            for k, p in enumerate(pattern):
                vel = (0.75 if k % 2 == 0 else 0.55) * rng.uniform(0.9, 1.05)
                if k == 0:
                    vel = 0.9
                mm = ch["arp"][p]
                add(bus, epiano(mm, BEAT * 0.45, vel), t0 + k * BEAT / 2 + rng.uniform(-0.004, 0.004), pan=np.sin(k * 0.9) * 0.3, gain=0.55)
        # lift: top-line chime-like e-piano notes on beat 1 and 3 in the close
        if t0 >= T_D:
            for k, beat in enumerate((0.0, 2.0)):
                add(bus, epiano(ch["top"][k % 3], BEAT * 1.8, 0.6), t0 + beat * BEAT, pan=0.15 * (k * 2 - 1), gain=0.5)
        # hats and kick
        for k in range(8):
            th = t0 + k * BEAT / 2
            if th >= TOTAL - 1.5:
                continue
            if th >= T_B - 7.5 and th < T_B:
                if k % 2 == 0:
                    hit_hat.append((th, 0.35 + 0.1 * (th - (T_B - 7.5)) / 7.5))
            elif th >= T_B:
                if k % 2 == 1:
                    hit_hat.append((th, 0.9))          # off-beat ticks
                elif th >= T_B + 4 * BAR:
                    hit_hat.append((th, 0.45))
                if k == 7 and (n % 2 == 1):
                    hit_open.append((th, 0.5))
        if t0 >= T_B + 2 * BAR:
            for tk in (t0, t0 + 2 * BEAT):
                if tk < TOTAL - 1.5:
                    hit_kick.append((tk, 0.55))
    hit_kick = sorted(set(hit_kick))

    # hats: high-passed noise gated by decaying envelopes
    env = np.zeros(N)
    for (th, a) in hit_hat:
        i = int(th * SR)
        L = int(0.045 * SR)
        e = np.exp(-np.arange(L) / (0.011 * SR)) * a
        env[i:i + L][: max(0, min(L, N - i))] += e[: max(0, min(L, N - i))]
    for (th, a) in hit_open:
        i = int(th * SR)
        L = int(0.16 * SR)
        e = np.exp(-np.arange(L) / (0.045 * SR)) * a
        env[i:i + L][: max(0, min(L, N - i))] += e[: max(0, min(L, N - i))]
    noise = rng.standard_normal(N)
    spec = np.fft.rfft(noise)
    freqs = np.fft.rfftfreq(N, 1 / SR)
    mask = np.clip((freqs - 6500) / 1500, 0, 1) * np.clip((15000 - freqs) / 3000, 0, 1)
    hat_noise = np.fft.irfft(spec * mask, n=N)
    hat_noise /= np.max(np.abs(hat_noise))
    hats = hat_noise * env * 0.4
    dry[:, 0] += hats * 0.9
    dry[:, 1] += hats * 1.1
    # kick
    for (tk, a) in hit_kick:
        t = tarr(0.28)
        ph = 2 * np.pi * np.cumsum(46 + 70 * np.exp(-t / 0.035)) / SR
        k = np.sin(ph) * np.exp(-t / 0.11) * np.minimum(1, t / 0.003)
        add(dry, k, tk, gain=0.28 * a)

    wet = reverb(bus, rt60=2.2)
    music = bus * 0.72 + wet * 0.55 + dry
    # intensity curve and end fade
    tt = np.arange(N) / SR
    music *= intensity(tt)[:, None]
    fade_t = 0.9
    music *= np.clip((TOTAL - tt) / fade_t, 0, 1)[:, None]
    # gentle mono-safe highpass at ~30 Hz via FFT
    return music


# ------------------------------------------------------------------ SFX
def lerp_exp(a, b, x):
    return a * (b / a) ** x


def noise_sweep(dur, f0, f1, q_oct=0.6, stereo=True, seed=0):
    """Band-limited noise whose center frequency sweeps exponentially f0 -> f1 (STFT mask)."""
    r = np.random.default_rng(seed)
    n = int(dur * SR)
    out = np.zeros((n, 2))
    frame, hop = 2048, 512
    win = np.hanning(frame)
    fr = np.fft.rfftfreq(frame, 1 / SR)
    for ch in range(2):
        x = r.standard_normal(n + frame)
        y = np.zeros(n + frame)
        for i in range(0, n, hop):
            c = lerp_exp(f0, f1, min(1.0, i / max(1, n)))
            m = np.exp(-0.5 * (np.log2(np.maximum(fr, 1.0) / c) / q_oct) ** 2)
            seg = np.fft.irfft(np.fft.rfft(x[i:i + frame] * win) * m, n=frame)
            y[i:i + frame] += seg * win
        out[:, ch] = y[:n]
    out /= np.max(np.abs(out)) + 1e-9
    return out


def bell(f, dur, partials=((1, 1.0, 1.0), (2.0, 0.35, 0.6), (2.76, 0.25, 0.4), (4.07, 0.12, 0.25), (5.4, 0.06, 0.15))):
    t = tarr(dur)
    sig = np.zeros_like(t)
    for ratio, a, tau_scale in partials:
        sig += a * np.exp(-t / (0.45 * tau_scale + 0.02)) * np.sin(2 * np.pi * f * ratio * t)
    sig *= np.minimum(1.0, t / 0.003)
    return sig


def sfx_whoosh(seed):
    d = 0.95
    w = noise_sweep(d, 250, 5200, q_oct=0.75, seed=seed)
    t = np.arange(len(w)) / SR
    env = np.sin(np.pi * np.clip(t / d, 0, 1)) ** 2.2
    # skew: peak near 0.5 s
    env = np.where(t < 0.5, np.sin(0.5 * np.pi * t / 0.5) ** 2, np.cos(0.5 * np.pi * (t - 0.5) / (d - 0.5)) ** 2)
    return w * env[:, None] * 0.55, 0.5


def sfx_riser(dur, seed):
    w = noise_sweep(dur, 220, 7500, q_oct=0.9, seed=seed)
    t = np.arange(len(w)) / SR
    env = (t / dur) ** 2.0
    sine = 0.12 * np.sin(2 * np.pi * np.cumsum(lerp_exp(180, 900, t / dur)) / SR) * env
    out = w * env[:, None] * 0.55 + sine[:, None]
    out *= np.minimum(1.0, (dur - t) / 0.02)[:, None]
    return out


def mono2(x, w=0.0):
    return np.stack([x, x], axis=1)


def render_sfx():
    buf = np.zeros((N, 2))
    seed = 11
    for sc in TL["scenes"]:
        for s in sc["sfx"]:
            t = s["time"]
            ty = s["type"]
            seed += 1
            if ty == "whoosh":
                w, peak = sfx_whoosh(seed)
                add_st(buf, w, t - peak, gain=0.9)
            elif ty == "click":
                tt = tarr(0.09)
                x = 0.5 * np.sin(2 * np.pi * 2400 * tt) * np.exp(-tt / 0.006) + 0.6 * np.sin(2 * np.pi * 620 * tt) * np.exp(-tt / 0.022)
                x += 0.15 * rng.standard_normal(len(tt)) * np.exp(-tt / 0.002)
                add(buf, x, t, gain=0.55)
            elif ty == "tick":
                tt = tarr(0.12)
                x = np.sin(2 * np.pi * 1760 * tt) * np.exp(-tt / 0.02) + 0.3 * np.sin(2 * np.pi * 3520 * tt) * np.exp(-tt / 0.01)
                add(buf, x, t, gain=0.3)
            elif ty == "pop":
                tt = tarr(0.22)
                f = 480 + 380 * (1 - np.exp(-tt / 0.03))
                ph = 2 * np.pi * np.cumsum(f) / SR
                x = np.sin(ph) * np.exp(-tt / 0.07) * np.minimum(1, tt / 0.004)
                x += 0.25 * np.sin(2 * ph) * np.exp(-tt / 0.04)
                add(buf, x, t, gain=0.4)
            elif ty == "thud":
                tt = tarr(0.7)
                ph = 2 * np.pi * np.cumsum(42 + 60 * np.exp(-tt / 0.12)) / SR
                x = np.sin(ph) * np.exp(-tt / 0.22) * np.minimum(1, tt / 0.004)
                x += 0.25 * np.sin(2 * ph) * np.exp(-tt / 0.1)
                add(buf, x, t, gain=0.85)
                # low descending groan to say "stopped"
                tt = tarr(1.3)
                ph = 2 * np.pi * np.cumsum(lerp_exp(140, 50, np.clip(tt / 1.3, 0, 1))) / SR
                g = np.sin(ph) * np.sin(np.pi * np.clip(tt / 1.3, 0, 1)) ** 1.5 * 0.35
                add(buf, g, t + 0.08, gain=0.6)
            elif ty == "chime_healthy":
                n1 = bell(1046.5, 1.8)
                n2 = bell(1568.0, 1.8)
                n3 = bell(2093.0, 1.8)
                add(buf, n1, t, pan=-0.15, gain=0.30)
                add(buf, n2, t + 0.11, pan=0.1, gain=0.28)
                add(buf, n3, t + 0.22, pan=0.2, gain=0.20)
            elif ty == "alert_check":
                for k, (f, d0) in enumerate([(247.0, 0.0), (185.0, 0.30)]):
                    tt = tarr(0.55)
                    x = np.sin(2 * np.pi * f * tt) + 0.45 * np.sin(2 * np.pi * 2 * f * tt) + 0.2 * np.sin(2 * np.pi * 3 * f * tt)
                    x *= np.minimum(1, tt / 0.01) * np.exp(-tt / 0.22)
                    add(buf, x, t + d0, pan=0.0, gain=0.5)
            elif ty == "riser":
                dur = s.get("dur", 2.6)
                r = sfx_riser(dur, seed)
                add_st(buf, r, t - dur, gain=0.55)
            elif ty == "blip":
                idx = s.get("idx", 0)
                tt = tarr(0.16)
                f = 640 * 2 ** (idx * 3 / 12)
                x = np.sin(2 * np.pi * f * tt) * np.exp(-tt / 0.05) * np.minimum(1, tt / 0.003)
                x += 0.2 * np.sin(2 * np.pi * 2 * f * tt) * np.exp(-tt / 0.03)
                add(buf, x, t, pan=-0.5 + 0.33 * idx, gain=0.32)
            elif ty == "intro":
                w = noise_sweep(2.0, 300, 2200, q_oct=1.2, seed=seed)
                tt = np.arange(len(w)) / SR
                env = np.minimum(1, tt / 0.6) * np.exp(-np.maximum(0, tt - 0.6) / 0.5)
                add_st(buf, w * env[:, None] * 0.3, t, gain=0.5)
            elif ty == "lift":
                for k, m in enumerate([84, 88, 91, 96]):
                    add(buf, bell(mtof(m), 1.6), t + 0.07 * k, pan=-0.3 + 0.2 * k, gain=0.22)
            elif ty == "chime_close":
                for k, m in enumerate([72, 79, 84, 88]):
                    add(buf, bell(mtof(m), 2.4), t + 0.05 * k, pan=-0.2 + 0.13 * k, gain=0.22)
    return buf


# ------------------------------------------------------------------ voice
def decode_mp3(path):
    p = subprocess.run([FFMPEG, "-v", "error", "-i", path, "-f", "f32le", "-ar", str(SR), "-ac", "1", "-"],
                       capture_output=True)
    if p.returncode != 0:
        raise SystemExit(p.stderr.decode())
    return np.frombuffer(p.stdout, dtype=np.float32).astype(np.float64)


def render_vo():
    buf = np.zeros((N, 2))
    mono = np.zeros(N)
    for sc in TL["scenes"]:
        for ln in sc["narration"]["lines"]:
            x = decode_mp3(os.path.join(VIDEO, ln["file"]))
            # trim near-silence at both ends is NOT done: timings come from the mp3 as measured
            act = x[np.abs(x) > 0.02]
            rms = np.sqrt(np.mean(act ** 2)) if len(act) else 0.1
            x = x * (0.115 / rms)
            i0 = int(round(ln["start"] * SR))
            i1 = min(N, i0 + len(x))
            mono[i0:i1] += x[: i1 - i0]
    # gentle compression-ish: soft clip peaks
    mono = np.tanh(mono * 1.15) / 1.15
    buf[:, 0] = mono
    buf[:, 1] = mono
    return buf, mono


def duck_curve(mono, depth_db=10.0, attack=0.06, release=0.55, hold=0.18):
    hop = int(0.01 * SR)
    nf = len(mono) // hop
    fr = mono[: nf * hop].reshape(nf, hop)
    env = np.sqrt((fr ** 2).mean(axis=1))
    gate = (env > 0.006).astype(float)
    hk = int(hold / 0.01)
    gate = np.convolve(gate, np.ones(hk), mode="same")
    gate = np.clip(gate, 0, 1)
    sm = np.zeros(nf)
    a = 1 - np.exp(-0.01 / attack)
    r = 1 - np.exp(-0.01 / release)
    s = 0.0
    for i in range(nf):
        c = a if gate[i] > s else r
        s += c * (gate[i] - s)
        sm[i] = s
    g = 1 - (1 - db(-depth_db)) * sm
    t_f = (np.arange(nf) + 0.5) * hop / SR
    return np.interp(np.arange(len(mono)) / SR, t_f, g)


# ------------------------------------------------------------------ io, loudness
def write_wav(path, x):
    raw = x.astype(np.float32).tobytes()
    p = subprocess.run([FFMPEG, "-y", "-v", "error", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", "-",
                        "-c:a", "pcm_s24le", path], input=raw, capture_output=True)
    if p.returncode != 0:
        raise SystemExit(p.stderr.decode())


def lufs(path):
    p = subprocess.run([FFMPEG, "-nostats", "-i", path, "-af", "ebur128=peak=true", "-f", "null", "-"], capture_output=True, text=True)
    txt = p.stderr
    summary = txt[txt.rfind("Summary:"):]
    i = re.search(r"I:\s+(-?[\d.]+) LUFS", summary)
    pk = re.search(r"Peak:\s+(-?[\d.]+) dBFS", summary)
    return float(i.group(1)), (float(pk.group(1)) if pk else None)


def soft_limit(x, thr=0.89):
    a = np.abs(x)
    over = a > thr
    y = x.copy()
    y[over] = np.sign(x[over]) * (thr + (1 - thr) * np.tanh((a[over] - thr) / (1 - thr)))
    return y


def rms_db(x):
    return 20 * np.log10(np.sqrt(np.mean(x ** 2)) + 1e-12)


def main():
    print("rendering voice ...")
    vo, vo_mono = render_vo()
    print("rendering music ...")
    music = build_music()
    # music baseline level: bed about 10 dB under the voice (voice RMS measured on active samples)
    vo_act = vo_mono[np.abs(vo_mono) > 0.01]
    vo_rms = np.sqrt(np.mean(vo_act ** 2))
    m_rms = np.sqrt(np.mean(music ** 2))
    music *= (vo_rms * db(-10.5)) / m_rms
    gdk = duck_curve(vo_mono, depth_db=10.0)
    music_d = music * gdk[:, None]
    print("rendering sfx ...")
    sfx = render_sfx()
    sfx_peak = np.max(np.abs(sfx))
    # SFX level: peaks about 9 dB under voice peaks
    sfx *= (np.max(np.abs(vo)) * db(-8.0)) / sfx_peak if sfx_peak > 0 else 1

    mix = music_d + vo + sfx
    path = os.path.join(AUDIO, "mix.wav")
    write_wav(path, mix * 0.5)
    li, pk = lufs(path)
    # measured LUFS of (mix*0.5) is li; to reach -16 scale by 10^((-16 - li)/20) relative to mix*0.5
    scale = 0.5 * db(-16.0 - li)
    for it in range(3):
        out = soft_limit(mix * scale)
        write_wav(path, out)
        li2, pk2 = lufs(path)
        print(f"  pass {it}: {li2:.2f} LUFS, peak {pk2} dBFS, scale {scale:.4f}")
        if abs(li2 + 16.0) < 0.25:
            break
        scale *= db(-16.0 - li2)
    stems = {"music": music_d, "vo": vo, "sfx": sfx}
    for k, v in stems.items():
        write_wav(os.path.join(AUDIO, k + ".wav"), v * scale)
    print("music-under-voice vs voice (RMS dB):", round(rms_db(music_d[np.abs(vo_mono) > 0.01]) - rms_db(vo[np.abs(vo_mono) > 0.01]), 1))
    print("done:", path)


if __name__ == "__main__":
    main()
