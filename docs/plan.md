# Kaan: build plan

Concept locked 2026-12-11: **Kaan**, "record your machine once while it is healthy, and your phone
tells you when it starts sounding wrong." Evidence for the pick: docs/scorecard.md.

## 1. Pitch in one breath
Small factories, pump dealers, flour mills and workshops lose days to motor, bearing and belt
failures. Predictive maintenance today means a Rs 10k+ vibration sensor per machine and an IoT platform.
Kaan does it with the phone they already own: a 20-second healthy recording becomes that machine's
own acoustic fingerprint, and every later check is scored as drift from it. It needs no training data and
works on any machine from day one. Numbers come from signal processing; an open-weight LLM
(Featherless) only explains them in English, Hindi or Odia.

## 2. Timeline (IST)
Hacking: Sat 12 Dec 00:00 to **Sun 13 Dec 21:00 IST**. **Internal submission target: Sun 13 Dec 20:00.**

> Correction (Sun 13 Dec 16:10): the earlier end time of 12:00 (and internal 10:00) was a misread of the schedule. The real end is Sun 21:00 IST, target 20:00. Times in the table below are the original plan.

No product code before Sat 00:00. Planning, research and account setup are allowed now.

| Block | Time | Goal | Exit check |
|---|---|---|---|
| Pre | Fri, before 22:00 | Registration confirmed; Featherless account + key; demo fan and paper strip ready; deps checked on disk | Key works with `GET /v1/models` |
| H0-3 | Sat 00:00-03:00 | **Go/no-go spike**: raw capture page + Python scoring of 5 healthy / 5 faulted takes | Faulted score >= 2x worst healthy score |
| H3-10 | Sat 03:00-10:00 | Thin vertical slice: register machine, enrol baseline, run a check, see score, history in IndexedDB | End-to-end on the real phone |
| Sleep | Sat 10:00-14:00 | Rest (non-negotiable for a solo 36 h build) | |
| H14-20 | Sat 14:00-20:00 | Wow view: live spectrum overlay vs baseline, deviating bands lit; `/api/explain` with Featherless (EN/HI/OD) + cached fallback | Paper-strip demo flags live |
| H20-24 | Sat 20:00-24:00 | Test + audit pass 1, fix pass; deploy preview on HTTPS | tests/audit-log.md has no open P0 |
| H24-28 | Sun 00:00-04:00 | Benchmark slide (optional, see 5); trend line; contact mode + WAV upload fallback; PWA install | Fallback demo path works offline |
| Sleep | Sun 04:00-06:30 | Rest | |
| H30-34 | Sun 06:30-10:00 | Record demo video, write README + Devfolio description, deck, reviewer pass, submit | Submitted by 20:00 (corrected, was 10:00) |
| Buffer | Sun 10:00-21:00 (corrected, was 12:00) | Fix only what blocks submission; publish on Fueler | |

If the H3 gate fails: first try contact mode (phone resting on the fan base) and the accelerometer.
If that also fails by H5, switch to C AuditLens (plan B in docs/concepts.md).

## 3. Architecture
- **Client (all DSP on device):** Vite + React + TypeScript PWA.
  - Capture: `getUserMedia` with echoCancellation, noiseSuppression, autoGainControl all **off**
    (verify with `track.getSettings()`); AudioContext 48 kHz; Meyda analyzer, buffer 2048, hop 1024.
  - Per-frame features: 13 MFCC, RMS, spectral centroid/flatness/rolloff, 64-band log power spectrum.
  - Clip summary: averaged band spectrum (mean, std per band) and an **envelope modulation
    spectrum**. Correction to the technical review: phone mics roll off below ~100 Hz, so a fan's
    15-25 Hz rotation is not reliably visible as a spectral peak. Imbalance shows up instead as
    amplitude modulation of the higher bands at the rotation rate, which the envelope spectrum
    catches. This is also the answer to "isn't it just a loudness meter?".
  - Score: mean absolute z-score over bands (diagonal Mahalanobis) + modulation-peak change +
    loudness-normalised comparison (RMS divided out, so a louder room alone does not trigger).
  - Self-calibrating threshold: split the healthy take into halves, score one against the other,
    and use that as the machine's noise floor. Verdicts: Healthy / Watch / Check now.
  - Noise gate: before recording, measure the room for 2 s; refuse if the machine is not clearly above it.
  - Storage: IndexedDB (machines, baselines, check history).
- **Server:** one serverless route `/api/explain` (Vercel). Input: the numeric diff JSON. Output:
  likely cause, next step, confidence, and language, with the fixed note "not a certified diagnosis".
  The key stays server-side. Temperature 0.2. Every demo answer is cached; template text if the API fails.
- **Optional validation:** uv Python script (numpy, librosa, scikit-learn) that runs the same scoring
  on a public fan dataset (MIMII / DCASE 2020 Task 2 fan) and reports ROC AUC, giving one number for the deck.

## 4. MVP vs wow vs cut
- **MVP (must):** add machine, enrol 20 s baseline, run a check, score + verdict + diff chart, LLM
  explanation, history.
- **Wow (must for winning):** live split view, with the baseline and current spectra overlaid in real
  time; bands light up the moment the paper strip goes on, annotated "+11 dB modulation at rotation
  rate", and the Odia explanation appears below.
- **Should:** trend line per machine, shareable report card for the mechanic, WAV upload mode.
- **Cut unless ahead:** accounts/login, multi-device sync, a dealer dashboard (shown as a mock slide only),
  native app.

## 5. Demo script (2:30 video)
1. 0:00 Hook: "This pump dealer sells 400 motors a year. Each breakdown costs a farmer a week. The
   sensor to predict it costs more than the motor."
2. 0:20 Enrol: phone near a desk fan, 20 s, baseline saved.
3. 0:45 Healthy check: green. (Unverified claim, do not demo until tested on a real fan: talking loudly nearby stays green because loudness is normalised out.)
4. 1:05 Tape a paper strip to one blade, re-check: **Check now**, live overlay lights up.
5. 1:30 Explanation appears in Odia and English: "imbalance likely, check the blade or mounting".
6. 1:50 Business: buyers are pump/motor dealers and rewinding shops selling maintenance contracts;
   per-machine pricing; ~95% gross margin; benchmark AUC if available.
7. 2:15 Close: "Every machine already has a phone next to it."
Backup: pre-recorded clips through WAV upload if the live audio misbehaves.

## 6. Business lens (for the deck)
- Buyer: motor/pump dealers, rewinding shops and service centres selling AMCs; small factories
  (5-50 machines). Not farmers directly (low willingness to pay, 4/10 in the business review).
- Pricing: free for 1 machine; Rs 49-99 per machine per month for B2B; dealer white-label.
- Cost to serve: DSP on device, about one LLM call per check, so near zero. Scales without servers.
- Competition: Augury, Petasense (need hardware); hackathon hardware builds (MachineEar, lablab).
  Gap: phone-only, per-machine baseline, Indian languages.
- Risks: false alarms erode trust (mitigated by self-calibrated thresholds and the "Watch" state); it is
  not a certified diagnosis (said in the UI).

## 7. Team routing (agents)
| Workstream | Agent (model) | When |
|---|---|---|
| Go/no-go spike + scoring script | builder (Sonnet), architect review (Opus) | H0-3 |
| Client app + DSP | builder (Sonnet) | H3-20 |
| `/api/explain` + prompts + caching | builder (Sonnet), parallel with client | H14-20 |
| Benchmark script | researcher/builder (Sonnet) | H24-28, optional |
| Test + failure audit | tester (Sonnet), debugger (Opus) for root cause | H20-24, H28 |
| Code + product review | reviewer (Opus) | before each deploy and before submission |
| README, Devfolio text, deck | doc-writer (Haiku) drafts, lead edits | H30-34 |

## 8. Things that need your approval later
1. Dependencies. On disk already (pin these): vite@7.3.8, react@19.2.4, typescript@5.9.3,
   numpy==2.5.5, scikit-learn==1.9.1. New downloads: meyda, idb-keyval (both small, **approved 2026-12-11, install at H0**), librosa
   (optional; the benchmark could read WAVs with numpy and the standard-library wave module instead).
2. Featherless paid plan (no free tier; Basic about $10/month), unless the hackathon credits cover it.
3. Optional benchmark dataset download (DCASE/MIMII fan, at least 1 GB).
4. Creating a public GitHub repo and deploying to Vercel (both are public actions).

## 9. Still unknown (check on Discord before Sat 00:00)
- Official judging rubric and submission form fields
- Whether starter templates or boilerplate are allowed before the start
- Featherless and Fueler bounty requirements
