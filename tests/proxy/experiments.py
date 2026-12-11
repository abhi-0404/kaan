"""Quick scoring variants on a DCASE fan subset (same features as kaan_score.py).

Run: uv run --offline --no-project --with numpy==2.5.5 python -I tests/proxy/experiments.py data/dcase-fan/dev_data_fan.zip
"""
import io
import sys
import zipfile

import numpy as np

sys.path.insert(0, "tests/proxy")
import kaan_score as k  # noqa: E402

N_NORM, N_ANOM = 40, 80


def raw_band_frames(x, sr):
    n = 1 + (len(x) - k.FRAME) // k.HOP
    idx = np.arange(k.FRAME)[None, :] + k.HOP * np.arange(n)[:, None]
    p = np.abs(np.fft.rfft(x[idx] * k.hann(k.FRAME)[None, :], axis=1)) ** 2
    return 10 * np.log10(p @ k.mel_filterbank(sr).T + k.EPS)


def variants(enrol, x, sr):
    out = {}
    for norm in (True, False):
        bE = raw_band_frames(enrol, sr)
        bX = raw_band_frames(x, sr)
        if norm:
            bE = bE - bE.mean(axis=1, keepdims=True)
            bX = bX - bX.mean(axis=1, keepdims=True)
        mu, sd = bE.mean(0), np.maximum(bE.std(0), k.SIGMA_FLOOR_DB)
        z_frames = np.abs(bX - mu) / sd
        tag = "norm" if norm else "raw"
        out[f"A_frame_meanz_{tag}"] = z_frames.mean()
        zc = np.abs(bX.mean(0) - mu) / sd  # clip-average spectrum vs baseline
        out[f"B_clipmean_{tag}"] = zc.mean()
        out[f"D_clip_top8_{tag}"] = np.sort(zc)[-8:].mean()
        # E: per-band std change (texture) + clip mean
        out[f"E_mean_plus_std_{tag}"] = zc.mean() + np.abs(np.log(np.maximum(bX.std(0), 0.5) / sd)).mean()
    return out


def main(zp):
    z = zipfile.ZipFile(zp)
    names = sorted(n for n in z.namelist() if n.endswith(".wav"))
    load = lambda n: k.read_wav(io.BytesIO(z.read(n)))
    for mid in ["00", "02", "04", "06"]:
        train = [n for n in names if f"/train/normal_id_{mid}_" in n]
        sr = 16000
        for enrol_clips in (2, 10):
            enrol = np.concatenate([load(n)[0] for n in train[:enrol_clips]])
            norm = [n for n in names if f"/test/normal_id_{mid}_" in n][:N_NORM]
            anom = [n for n in names if f"/test/anomaly_id_{mid}_" in n][::4][:N_ANOM]
            sc = {"n": [], "a": []}
            for lab, lst in (("n", norm), ("a", anom)):
                for n in lst:
                    sc[lab].append(variants(enrol, load(n)[0], sr))
            keys = sc["n"][0].keys()
            res = {kk: round(k.auc(np.array([d[kk] for d in sc["n"]]), np.array([d[kk] for d in sc["a"]])), 3) for kk in keys}
            print(mid, f"enrol={enrol_clips * 10}s", res, flush=True)


if __name__ == "__main__":
    main(sys.argv[1])
