# Audit log (overnight build, Sat 12 Dec 2026)

## 00:02 Start
- IST 00:02 Sat 12 Dec confirmed; hacking window open.
- Disk D: 6.15 GB free (was 3.4 GB on Fri). Dataset kept zipped (1.78 GB unzipped); read in place.
- No `.env.local`: /api/explain runs on the built-in template adapter (EN/HI/OD).

## Decisions and deviations from the approval list
| Item | Decision | Why |
|---|---|---|
| meyda | **Not installed** | Own FFT/mel code matches the Python reference exactly (parity tests). One less download. |
| @types/react 19.2.13, @types/react-dom 19.2.3 | Pinned (already on disk, dev only, no download) | Needed to compile the approved React + TypeScript stack. Not on the list by name: flag for the user. |
| esbuild install script | Allowed via `pnpm approve-builds esbuild` (src/pnpm-workspace.yaml) | It is vite's own bundler; pnpm 12 blocks build scripts by default. |
| idb-keyval | 6.3.0 (approved new download) | Storage. |
| Preview server on port 4173 | Used for smoke tests, stopped after each run | `vite preview` default port; local only. |

## Proxy go/no-go on DCASE 2020 Task 2 fan (tests/proxy/kaan_score.py, final scoring)
Enrol = first 2 training clips (20 s) of each machine id; all test clips scored.

| Fan id | Normal / anomaly clips | AUC (combined) | AUC spectral only | AUC modulation only | AUC with 100 s enrol |
|---|---|---|---|---|---|
| 00 | 100 / 407 | 0.48 | 0.47 | 0.49 | 0.49 |
| 02 | 100 / 359 | 0.65 | 0.69 | 0.51 | 0.63 |
| 04 | 100 / 348 | 0.56 | 0.59 | 0.47 | 0.48 |
| 06 | 100 / 361 | 0.49 | 0.56 | 0.45 | 0.51 |

Median anomaly / median normal score ratio: 0.96-1.12. No anomaly clip reached 2x the half-split floor.
(Raw numbers: tests/proxy/dcase-results.json. Note: these rows were produced before the final modulation
settings in the next section; the spectral term, which carries the DCASE result, is unchanged.)

**Verdict on the proxy: NO-GO as evidence.** The method does not separate DCASE fan anomalies.
For reference, the official DCASE 2020 autoencoder baseline reaches only about 0.54-0.73 AUC on these fans.
DCASE clips have factory noise mixed in and subtle faults (voltage change, clogging, bearing); Kaan targets
clear changes in a normal room. Scoring variants tried on a subset (tests/proxy/experiments.py: clip-mean,
top-8 bands, raw vs normalised loudness, 100 s enrolment) ranged 0.42-0.85 with no consistent winner, so
nothing was tuned to DCASE (that would be overfitting a mismatched proxy).
**Consequence:** the real-fan spike (tests/spike-protocol.md) is still the gate. Do not quote a DCASE
accuracy number in the pitch as proof; quote it honestly as a limit if asked.

## Synthetic fan check (tests/proxy/make_demo_wavs.py, 48 kHz)
Healthy hum + airflow; faults = loudness pulsing at the 20 Hz rotation rate (imbalance) or a 6.5 kHz scrape.

Problem found: with the first modulation settings a 35% imbalance gave only 1.96x (Watch), and healthy
re-checks showed an 8.6 dB "rise" that was pure noise (max over ~300 noisy bins from 2 Welch segments).
Fix (both languages): MOD_SEG 1024 -> 512, smoothing 3 bins, rises under 7 dB ignored (MOD_ALLOW_DB).

| Setting (seg / smooth / allow dB) | healthy max mod dB | 35% imbalance | 15% imbalance | 8% imbalance |
|---|---|---|---|---|
| 1024 / 3 / 6 (old) | 8.6 | 2.48x | 1.93x | 1.28x |
| **512 / 3 / 7 (chosen)** | **4.5** | **2.96x check** | **check** | ~1.4x |
| 512 / 5 / 6 | 3.1 | 2.02x | 1.37x | 1.00x |
| 512 / 1 / 8 | 6.5 | 3.48x | 2.61x | 1.76x |

The synthetic "rubbing" clip was not detected (1.12x), but the synthetic scrape is weak and arbitrary;
the real F3 take decides. Weights must be checked once on the real spike data and then frozen.

## Tests and build
- `pnpm test`: 35/35 pass. FFT vs direct DFT, Python parity at 16 / 44.1 / 48 kHz (band stats, modulation
  spectrum, scores, floor), loudness invariance, synthetic fault flagged with the right wobble rate,
  diagnosis rules, all three language templates, API validation, LLM success/junk/error/timeout fallback,
  cache, rate limit.
- `pnpm typecheck` clean, `pnpm build` OK (about 233 kB JS, 75 kB gzipped).
- Performance at 48 kHz after warm-up: enrol (20 s) about 0.6 s, check (10 s) about 0.25 s, in a worker.
  The first version took 5-20 s (full-length FFT envelope); replaced with a short-frame band envelope.
- Smoke test on `vite preview`: page, PWA files, assets 200; /api/explain returns EN/HI/OD templates;
  GET 405, bad JSON 400, 20 KB body 413; no key strings in the bundle.

## Review passes (Opus reviewer)
Round 1: 15 findings, all fixed in commit 905a9fd. Main ones: stale service worker, worker failure hanging
"Analysing", half-failed mic open, suspended AudioContext and silent-mic hangs, double-start timers,
untrimmed uploads, first-second zeros scored as a fault, canvas realloc per frame, WAV header parsing,
parity only at 16 kHz, missing rate limit, mic left on, no wake lock.
Round 2 (verification): all 15 confirmed fixed; 7 new P1/P2 items, all fixed:
fingerprint version (old fingerprints must re-enrol instead of being scored on a different bin grid),
atomic recorder close and cancel of in-flight open, resume() timeout, LLM timeout 20 s server / 25 s client
(and instant template text while waiting), rate limit counts only real model calls (60/min),
wake lock re-acquired after the page is hidden, service worker navigation timeout 3 s and asset precache.

## Not verified overnight (needs the user)
- Real phone capture (no browser automation approved): Android Chrome, mic permission, getSettings flags.
- Real fan spike (tests/spike-protocol.md).
- Featherless LLM output quality per language (no key).
- Vercel deploy (not approved).
