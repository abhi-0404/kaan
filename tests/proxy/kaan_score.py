"""Kaan scoring, reference implementation (tests/spike-protocol.md section 4).

The browser app (src/src/dsp/) implements the same steps with the same constants;
tests/proxy/parity.json lets vitest check that both agree.

Modes:
  dcase  <zip>          proxy go/no-go on the DCASE 2020 Task 2 fan zip (read in place, never unzipped)
  spike  <folder>       real-fan spike: scores H0..H5, F1..F5 WAVs as named in the protocol
  parity <out.json>     writes a synthetic signal and its expected scores for the TS parity test

Run: uv run --offline --with numpy==2.5.5 python -I tests/proxy/kaan_score.py dcase data/dcase-fan/dev_data_fan.zip
"""

from __future__ import annotations

import io
import json
import sys
import wave
import zipfile
from pathlib import Path

import numpy as np

# Shared constants (keep in step with src/src/dsp/constants.ts)
FRAME = 2048
HOP = 1024
N_BANDS = 64
F_MIN = 100.0
F_MAX = 16000.0
SIGMA_FLOOR_DB = 0.5
ENV_LO, ENV_HI = 1000.0, 4000.0
ENV_RATE = 200.0
MOD_LO, MOD_HI = 2.0, 60.0
MOD_SEG = 512
MOD_SMOOTH = 3
MOD_ALLOW_DB = 7.0  # rises below this are treated as noise
MOD_WEIGHT = 0.1
EPS = 1e-12


def hz_to_mel(f):
    return 2595.0 * np.log10(1.0 + np.asarray(f, dtype=np.float64) / 700.0)


def mel_to_hz(m):
    return 700.0 * (10.0 ** (np.asarray(m, dtype=np.float64) / 2595.0) - 1.0)


def mel_filterbank(sr: int) -> np.ndarray:
    """Triangular mel filters, shape (N_BANDS, FRAME//2+1). Upper edge capped at 0.95 x Nyquist."""
    n_bins = FRAME // 2 + 1
    f_max = min(F_MAX, 0.95 * sr / 2.0)
    mels = np.linspace(hz_to_mel(F_MIN), hz_to_mel(f_max), N_BANDS + 2)
    edges = mel_to_hz(mels)
    freqs = np.arange(n_bins) * sr / FRAME
    fb = np.zeros((N_BANDS, n_bins))
    for b in range(N_BANDS):
        lo, mid, hi = edges[b], edges[b + 1], edges[b + 2]
        up = (freqs - lo) / max(mid - lo, EPS)
        down = (hi - freqs) / max(hi - mid, EPS)
        fb[b] = np.clip(np.minimum(up, down), 0.0, None)
        if fb[b].sum() == 0.0:  # band narrower than one bin: use the nearest bin
            fb[b, int(np.argmin(np.abs(freqs - mid)))] = 1.0
    return fb


def hann(n: int) -> np.ndarray:
    # periodic Hann, same as the TS version
    return 0.5 - 0.5 * np.cos(2.0 * np.pi * np.arange(n) / n)


def band_frames(x: np.ndarray, sr: int) -> np.ndarray:
    """Loudness-normalised log band power per frame, shape (frames, N_BANDS), in dB."""
    if len(x) < FRAME:
        x = np.pad(x, (0, FRAME - len(x)))
    n = 1 + (len(x) - FRAME) // HOP
    idx = np.arange(FRAME)[None, :] + HOP * np.arange(n)[:, None]
    frames = x[idx] * hann(FRAME)[None, :]
    power = np.abs(np.fft.rfft(frames, axis=1)) ** 2
    db = 10.0 * np.log10(power @ mel_filterbank(sr).T + EPS)
    return db - db.mean(axis=1, keepdims=True)  # step 2: remove overall loudness


def mod_spectrum(x: np.ndarray, sr: int) -> tuple[np.ndarray, np.ndarray]:
    """Envelope modulation spectrum of the 1-4 kHz band, in dB, for MOD_LO..MOD_HI Hz."""
    # Envelope at ENV_RATE: RMS of the 1-4 kHz band in short Hann frames (one frame per step).
    step = int(round(sr / ENV_RATE))
    m = len(x) // step
    L = 2 * step
    nfft = 1 << int(np.ceil(np.log2(L)))
    xp = np.concatenate([x, np.zeros(L)])
    idx = np.arange(L)[None, :] + step * np.arange(m)[:, None]
    p = np.abs(np.fft.rfft(xp[idx] * hann(L)[None, :], nfft, axis=1)) ** 2
    f = np.fft.rfftfreq(nfft, 1.0 / sr)
    env = np.sqrt(p[:, (f >= ENV_LO) & (f <= ENV_HI)].sum(axis=1))
    env = env / (env.mean() + EPS) - 1.0  # modulation depth, loudness-free
    rate = sr / step
    seg = MOD_SEG  # fixed, so a baseline and a check always compare the same frequency bins
    if m < seg:
        raise ValueError(f"clip too short for the modulation spectrum: need {seg * step / sr:.2f} s")
    w = hann(seg)
    starts = range(0, m - seg + 1, seg // 2)
    psd = np.mean([np.abs(np.fft.rfft(env[s : s + seg] * w)) ** 2 for s in starts], axis=0)
    mf = np.fft.rfftfreq(seg, 1.0 / rate)
    keep = (mf >= MOD_LO) & (mf <= MOD_HI)
    db = 10.0 * np.log10(psd[keep] + EPS)
    db = np.convolve(db, np.ones(MOD_SMOOTH) / MOD_SMOOTH, mode="same")  # smoothing so one noisy bin is not a "peak"
    return mf[keep], db


class Baseline:
    def __init__(self, x: np.ndarray, sr: int):
        b = band_frames(x, sr)
        self.sr = sr
        self.mu = b.mean(axis=0)
        self.sigma = np.maximum(b.std(axis=0), SIGMA_FLOOR_DB)
        self.mod_f, self.mod_db = mod_spectrum(x, sr)

    def score(self, x: np.ndarray) -> dict:
        b = band_frames(x, self.sr)
        z = np.abs(b - self.mu) / self.sigma
        spectral = float(z.mean())
        _, mdb = mod_spectrum(x, self.sr)
        k = min(len(mdb), len(self.mod_db))
        mod_up = float(np.max(mdb[:k] - self.mod_db[:k]))
        return {
            "S": spectral + MOD_WEIGHT * max(0.0, mod_up - MOD_ALLOW_DB),
            "spectral": spectral,
            "mod_db": mod_up,
            "band_z": z.mean(axis=0),
        }


def half_split_floor(x: np.ndarray, sr: int) -> float:
    h = len(x) // 2
    return Baseline(x[:h], sr).score(x[h:])["S"]


def read_wav(fobj) -> tuple[np.ndarray, int]:
    with wave.open(fobj) as w:
        sr, ch, sw, n = w.getframerate(), w.getnchannels(), w.getsampwidth(), w.getnframes()
        raw = w.readframes(n)
    if sw == 2:
        a = np.frombuffer(raw, dtype="<i2").astype(np.float64) / 32768.0
    elif sw == 4:
        a = np.frombuffer(raw, dtype="<i4").astype(np.float64) / 2147483648.0
    else:
        raise ValueError(f"unsupported sample width {sw}")
    if ch > 1:
        a = a.reshape(-1, ch).mean(axis=1)
    return a, sr


def auc(neg: list[float], pos: list[float]) -> float:
    """ROC AUC via the Mann-Whitney U statistic (ties count half)."""
    allv = np.concatenate([neg, pos])
    order = allv.argsort(kind="mergesort")
    ranks = np.empty(len(allv))
    sv = allv[order]
    i = 0
    while i < len(sv):
        j = i
        while j + 1 < len(sv) and sv[j + 1] == sv[i]:
            j += 1
        ranks[order[i : j + 1]] = (i + j) / 2.0 + 1.0
        i = j + 1
    rp = ranks[len(neg) :].sum()
    return float((rp - len(pos) * (len(pos) + 1) / 2.0) / (len(pos) * len(neg)))


def run_dcase(zip_path: str) -> None:
    z = zipfile.ZipFile(zip_path)
    names = sorted(n for n in z.namelist() if n.endswith(".wav"))

    def load(n):
        return read_wav(io.BytesIO(z.read(n)))

    out = {"enrol_seconds": 20, "mod_weight": MOD_WEIGHT, "ids": {}}
    for mid in ["00", "02", "04", "06"]:
        train = [n for n in names if f"/train/normal_id_{mid}_" in n]
        # Enrolment like the app: 20 s of healthy sound (2 x 10 s clips joined)
        parts = [load(n) for n in train[:2]]
        sr = parts[0][1]
        enrol = np.concatenate([p[0] for p in parts])
        base = Baseline(enrol, sr)
        floor = half_split_floor(enrol, sr)
        # A longer enrolment (10 clips, 100 s) to show what more baseline buys
        long_enrol = np.concatenate([load(n)[0] for n in train[:10]])
        base_long = Baseline(long_enrol, sr)
        res = {"normal": [], "anomaly": [], "normal_long": [], "anomaly_long": [],
               "normal_spec": [], "anomaly_spec": [], "normal_mod": [], "anomaly_mod": []}
        for n in names:
            if f"/test/" not in n or f"_id_{mid}_" not in n:
                continue
            kind = "anomaly" if "/test/anomaly_" in n else "normal"
            x, _ = load(n)
            s = base.score(x)
            res[kind].append(s["S"])
            res[kind + "_spec"].append(s["spectral"])
            res[kind + "_mod"].append(s["mod_db"])
            res[kind + "_long"].append(base_long.score(x)["S"])
        nrm, anm = np.array(res["normal"]), np.array(res["anomaly"])
        out["ids"][mid] = {
            "n_normal": len(nrm), "n_anomaly": len(anm), "sample_rate": sr,
            "floor_half_split": floor,
            "auc_S": auc(nrm, anm),
            "auc_spectral_only": auc(np.array(res["normal_spec"]), np.array(res["anomaly_spec"])),
            "auc_mod_only": auc(np.array(res["normal_mod"]), np.array(res["anomaly_mod"])),
            "auc_S_100s_enrol": auc(np.array(res["normal_long"]), np.array(res["anomaly_long"])),
            "median_normal": float(np.median(nrm)), "max_normal": float(nrm.max()),
            "p95_normal": float(np.percentile(nrm, 95)),
            "median_anomaly": float(np.median(anm)), "min_anomaly": float(anm.min()),
            "ratio_median": float(np.median(anm) / np.median(nrm)),
            "share_anomaly_above_max_normal": float((anm > nrm.max()).mean()),
            "share_anomaly_above_2x_median_normal": float((anm > 2 * np.median(nrm)).mean()),
            "share_normal_above_2x_floor": float((nrm > 2 * floor).mean()),
            "share_anomaly_above_2x_floor": float((anm > 2 * floor).mean()),
        }
        print(mid, json.dumps({k: (round(v, 3) if isinstance(v, float) else v)
                               for k, v in out["ids"][mid].items()}), flush=True)
    Path("tests/proxy/dcase-results.json").write_text(json.dumps(out, indent=2))


def run_spike(folder: str) -> None:
    d = Path(folder)
    x0, sr = read_wav(open(d / "H0.wav", "rb"))
    base = Baseline(x0, sr)
    rows = [("H0 half-split", {"S": half_split_floor(x0, sr), "spectral": float("nan"), "mod_db": float("nan")})]
    for tid in ["H1", "H2", "H3", "H4", "H5", "F1", "F2", "F3", "F4", "F5"]:
        p = d / f"{tid}.wav"
        if p.exists():
            x, sr2 = read_wav(open(p, "rb"))
            assert sr2 == sr, f"{tid}: sample rate {sr2} != {sr}"
            rows.append((tid, base.score(x)))
    print("| Take | S | spectral | modulation dB |\n|------|---|----------|---------------|")
    for tid, s in rows:
        print(f"| {tid} | {s['S']:.3f} | {s['spectral']:.3f} | {s['mod_db']:.2f} |")
    sc = dict((t, s["S"]) for t, s in rows)
    h = [sc[t] for t in ["H1", "H2", "H3", "H4", "H5"] if t in sc]
    f = [sc[t] for t in ["F1", "F2", "F3", "F5"] if t in sc]
    if h and f:
        hmax, fmin = max(h), min(f)
        f1 = sc.get("F1", 0.0)
        verdict = "GO" if fmin >= 2 * hmax else ("SOFT GO" if f1 >= 2 * hmax and sc.get("F5", f1) >= 2 * hmax else "NO-GO")
        print(f"\nHmax = {hmax:.3f}, Fmin = {fmin:.3f}, ratio = {fmin / hmax:.2f}, verdict = {verdict}")


def lcg_noise(n: int, seed: int = 12345) -> np.ndarray:
    """Uniform noise in [-1, 1) from a 32-bit LCG, reproduced exactly in the TS test."""
    out = np.empty(n)
    s = seed
    for i in range(n):
        s = (1664525 * s + 1013904223) % 4294967296
        out[i] = s / 2147483648.0 - 1.0
    return out


def synth(kind: str, sr: int = 16000, seconds: float = 12.0) -> np.ndarray:
    """Deterministic test machine: healthy hum, or the same with a 12 Hz wobble and a new 3.1 kHz tone."""
    t = np.arange(int(sr * seconds)) / sr
    noise = 0.05 * lcg_noise(len(t), 12345 if kind == "healthy" else 999)
    if kind == "healthy":
        x = 0.3 * np.sin(2 * np.pi * 220 * t) + 0.2 * np.sin(2 * np.pi * 1800 * t) + noise
    else:
        x = (0.3 * np.sin(2 * np.pi * 220 * t)
             + 0.2 * (1 + 0.6 * np.sin(2 * np.pi * 12 * t)) * np.sin(2 * np.pi * 1800 * t)
             + 0.08 * np.sin(2 * np.pi * 3100 * t) + noise)
    return x.astype(np.float32).astype(np.float64)


def run_parity(out_path: str) -> None:
    """Expected numbers for the TS parity test (src/src/dsp/parity.test.ts)."""
    strip = lambda d: {k: v for k, v in d.items() if k != "band_z"}
    cases = []
    for sr in (16000, 44100, 48000):  # 16k like DCASE; 44.1k/48k like phones (F_MAX cap active)
        healthy, faulty = synth("healthy", sr), synth("faulty", sr)
        base = Baseline(healthy, sr)
        cases.append({
            "sr": sr, "seconds": 12.0,
            "mu": base.mu.tolist(), "sigma": base.sigma.tolist(),
            "mod_db_head": base.mod_db[:10].tolist(), "mod_len": len(base.mod_db),
            "self": strip(base.score(healthy)),
            "fault": strip(base.score(faulty)),
            "floor": half_split_floor(healthy, sr),
        })
        print("parity", sr, {k: round(v, 4) for k, v in cases[-1]["fault"].items()})
    Path(out_path).write_text(json.dumps({"cases": cases}, indent=1))


if __name__ == "__main__":
    mode, arg = sys.argv[1], sys.argv[2]
    {"dcase": run_dcase, "spike": run_spike, "parity": run_parity}[mode](arg)
