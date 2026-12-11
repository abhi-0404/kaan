# Go/no-go spike: test protocol

Runs Sat 12 Dec, 00:00-03:00 IST. Question it answers: does Kaan's score separate a faulted machine
from normal healthy-to-healthy variation by a clear margin, using a real phone in a real room?

## 1. Equipment
- Desk or table fan with at least 2 speeds (the demo fan; use the same one in the video)
- Demo phone (charged, in airplane mode except Wi-Fi, notifications off) and the laptop
- Paper strip about 2 cm x 6 cm, and tape (the imbalance fault)
- A second fault: a small piece of card that lightly touches the guard (rubbing), or a speed change
- Masking tape to mark the phone position on the table; a ruler
- Quiet room; close windows; switch off other fans/AC if possible, and note what stays on

## 2. Fixed setup (keep identical across takes unless the step says otherwise)
- Fan on speed 1 (the lowest setting), running for 60 s before any recording to settle
- Phone on the table, mic end facing the fan, 30 cm from the fan base, position marked with tape
- Browser constraints: echoCancellation, noiseSuppression and autoGainControl off. Record what
  `track.getSettings()` reports in the log; if any stays on, note it (that alone can fail the spike)
- Each take: 20 s of audio, plus 2 s of room noise before the fan is switched on for the noise-floor check
  (only for takes R1-R2, see below)

## 3. Takes to record (file names matter: the scoring script reads them)
| ID | Condition | Purpose |
|---|---|---|
| R1, R2 | Fan off, room only | Noise floor |
| H0 | Healthy, phone on its mark | **Baseline** (enrolment take) |
| H1 | Healthy, phone lifted and put back on the mark | Re-placement variation |
| H2 | Healthy, phone moved 5 cm left | Placement tolerance |
| H3 | Healthy, phone rotated 20 degrees | Orientation tolerance |
| H4 | Healthy, someone talks at normal volume 1 m away | False-alarm check (speech) |
| H5 | Healthy, recorded 10 min after H0 | Drift over time (motor warm-up) |
| F1 | Paper strip taped near the tip of one blade | Imbalance (the demo fault) |
| F2 | Paper strip taped halfway along the blade | Smaller imbalance (sensitivity) |
| F3 | Card lightly rubbing the guard | Rubbing/friction fault |
| F4 | Fan on speed 2, no fault | Changed operating condition (should score high but be labelled differently later) |
| F5 | F1 repeated with the phone moved 5 cm | Fault still detected under placement change |

Record with the app's **Test kit** (home screen footer): each button saves `<ID>.wav` (48 kHz, 16-bit mono).
Put them in `tests/spike-data/` and run:
`uv run --offline --no-project --with numpy==2.5.5 python -I tests/proxy/kaan_score.py spike tests/spike-data` Keep the raw files.
Do not commit them to git if they exceed a few MB in total.

## 4. Scoring (identical in the Python script and later in the app)
For every take, frames of 2048 samples with a hop of 1024:
1. 64-band log power spectrum per frame (mel-spaced, 100 Hz to 16 kHz).
2. **Loudness normalisation:** subtract each frame's mean log power across bands, so only spectral shape
   remains.
3. Baseline from H0: per-band mean `mu_b` and standard deviation `sigma_b` (floor `sigma_b` at 0.5 dB).
4. **Spectral score** of a take: the mean over frames and bands of `|x - mu_b| / sigma_b`.
5. **Modulation score:** envelope of the 1-4 kHz band (RMS of 10 ms Hann frames, 200 per second),
   its spectrum from 2-60 Hz (Welch, 512-point segments, 50% overlap, 3-bin smoothing); score = the
   largest dB increase of any bin vs H0. This is the imbalance signal.
6. Combined score S = spectral score + 0.1 x max(0, modulation dB increase - 7). Rises under 7 dB are
   noise (set on synthetic fans, tests/audit-log.md). Check the 0.1 weight and the 7 dB allowance once on
   this data and then freeze them; record the final values in the log.
7. Self-consistency floor: split H0 into first and second halves, and score the second half against a
   baseline built from the first. This should be close to the H1 score; if it is far lower, the in-app
   threshold method needs a different floor.

## 5. Pass / fail
Let `Hmax` = the highest S among H1-H5, and `Fmin` = the lowest S among F1, F2, F3, F5.
- **GO:** `Fmin >= 2 x Hmax`, and H4 (speech) is not the highest healthy score by a large margin.
- **SOFT GO:** F1 and F5 (the demo fault) are at least 2x `Hmax`, but F2 or F3 are not. Build anyway,
  demo only the imbalance fault, and describe sensitivity honestly.
- **NO-GO:** F1 < 2 x `Hmax`. Go to the fallbacks below.
Report every score in a table in `tests/audit-log.md`, plus F4/Hmax for reference.

## 6. Fallback ladder (stop at the first that passes; deadline 05:00)
1. **Contact mode:** phone lying flat on the fan base, screen up. Repeat H0-H3, F1, F5.
2. **Accelerometer:** same contact placement; record `DeviceMotionEvent` at ~60 Hz; score the 1x
   rotation peak (expected 15-25 Hz) vs baseline. Repeat the same takes.
3. **Combined:** audio score + accelerometer score.
4. If all fail by 05:00: switch to plan B (AuditLens) per docs/plan.md.

## 7. Log template (copy into tests/audit-log.md)
```
Spike run: <date time>
Phone / browser: <model> / <browser version>
getSettings: echoCancellation=? noiseSuppression=? autoGainControl=? sampleRate=?
Room: <what is running, approximate noise>
Modulation weight: <value>

| Take | S | spectral | modulation dB |
|------|---|----------|---------------|
| H0 half-split | | | |
| H1..H5 | | | |
| F1..F5 | | | |

Hmax = ..., Fmin = ..., ratio = ..., verdict = GO / SOFT GO / NO-GO
Notes:
```

## 8. Time box
| Time | Step |
|---|---|
| 00:00-00:30 | pnpm scaffold, install approved deps, capture page that saves WAV |
| 00:30-01:00 | Verify getSettings on the phone; record R1-R2, H0-H5 |
| 01:00-01:20 | Record F1-F5 |
| 01:20-02:30 | Python scoring script (numpy + stdlib wave), fill in the table |
| 02:30-03:00 | Verdict, log, decide build path |
