# Kaan: machine health by ear

**Your phone hears when a machine starts sounding wrong. No sensor, no training.**

Built for HackOdisha 6.0.

| | |
|---|---|
| Live app | https://kaan-nine.vercel.app |
| 2:30 demo video | https://kaan-nine.vercel.app/video/ |
| Pitch deck | https://kaan-nine.vercel.app/deck/ |

## Judge it in 60 seconds

1. Open https://kaan-nine.vercel.app on a laptop or in Android Chrome. Pick English, Hindi or Odia in the header.
2. Tap **Try in 30 seconds (sample fan)**. It runs by itself with step captions and needs no microphone:
   it adds a synthetic fan, learns its healthy sound, runs a **Healthy** check, then an **imbalance** check
   that shows **Check now** with the plain-words explanation, then opens the **live view** where the changed
   bands turn red. Everything on screen is labelled "Sample (synthetic) fan".
3. On the result, tap **Listen** to hear the verdict and explanation read aloud in the chosen language.
4. On a real fan: add a machine, enrol its healthy sound, open **Live view**, tape a paper strip on one blade
   and watch the changed bands turn red.

Shortcuts: `?autodemo=1` starts the guided demo on load, `?lang=or` (or `hi`, `en`) picks the language,
`?dev=1` shows the developer test-kit link.

## The problem

Small workshops, flour mills, pump dealers and farms lose days to motor, bearing and belt failures.
Predictive maintenance today means a vibration sensor per machine plus an IoT platform. That costs more
than most of these machines are worth. Every one of them already has a phone next to it.

## How it works

1. **Enrol (20 s, machine healthy).** A 2 s room check first: the machine must be at least 6 dB louder
   than the room, otherwise the app refuses the take.
2. **Fingerprint.** 64 mel bands (100 Hz to 16 kHz) with each frame's loudness removed, so only the
   *shape* of the sound is kept (a louder room alone does not trigger). Plus a **rotation wobble
   spectrum**: the envelope modulation (2-60 Hz) of the 1-4 kHz band. An imbalanced blade makes the
   sound pulse at its rotation rate, and this catches it even though a phone mic cannot hear that
   low frequency directly.
3. **Check (10 s).** The score is drift from the fingerprint, measured against **the machine's own noise
   floor** (the enrol take is split in half and one half is scored against the other).
4. **Verdict.** Under 1.5x the floor is **Healthy**, 1.5-2x is **Watch**, 2x or more is **Check now**.

### The live overlay

Live view draws the healthy fingerprint and the live sound together in real time. Bands that deviate
turn red, a score chip updates, and a note says "wobble at X Hz, +Y dB".

### English, Hindi and Odia

Built-in explanations appear instantly in all three languages. If a Featherless key is set, an
open-weight model (Qwen2.5-7B-Instruct) re-words them for a non-engineer. **The numbers and the likely
cause come from signal processing and rules, never from the AI.** Every result says it is not a
certified diagnosis.

### Privacy

Audio never leaves the phone. All DSP runs on the device (Web Audio + a Web Worker). Only a few numbers
(band differences, score) go to `/api/explain`, and only for the AI wording. Machines and history are
stored locally in IndexedDB. It installs as a PWA and works offline.

## Architecture

```mermaid
flowchart LR
  Mic[Phone mic<br/>AudioWorklet] --> W[Web Worker DSP<br/>FFT, 64 mel bands,<br/>wobble spectrum]
  W --> S[Score vs own<br/>noise floor]
  S --> UI[React UI<br/>verdict, diff chart,<br/>live overlay]
  S <--> DB[(IndexedDB<br/>machines, history)]
  S -- numbers only --> API[Vercel function<br/>/api/explain]
  API --> LLM[Featherless<br/>Qwen2.5-7B]
  API -. no key or offline .-> T[Built-in EN/HI/OD text]
```

**Stack:** React 19, TypeScript, Vite 7, Web Audio API, Web Worker with own FFT and mel filterbank,
idb-keyval, PWA service worker, Vercel serverless function, Featherless (plain `fetch`), Vitest,
Python + numpy reference.

## Run locally

Requirements: Node 22, pnpm.

```powershell
cd src
pnpm install
pnpm dev                   # http://localhost:5173
pnpm test                  # 35+ tests
pnpm build; pnpm preview   # http://localhost:4173
```

Optional `src/.env.local`: `FEATHERLESS_API_KEY=...` and `FEATHERLESS_MODEL=Qwen/Qwen2.5-7B-Instruct`.
Without a key, built-in text is used.

The phone mic needs HTTPS or localhost. Deploy to Vercel (project root `src/`), or over USB open
`chrome://inspect/#devices`, forward `5173 -> localhost:5173`, and open `http://localhost:5173` on the phone.

## Tests

- **35+ unit tests** (Vitest): FFT vs direct DFT, loudness invariance, synthetic faults flagged with the
  right wobble rate, diagnosis rules, all three language texts, API validation, LLM fallback, rate limit.
- **Python reference** (`tests/proxy/kaan_score.py`) with **parity tests** against the TypeScript at
  16, 44.1 and 48 kHz.
- Two review rounds with 22 findings, all fixed. Full record: `tests/audit-log.md`.

## Honest limits

- It detects **change**, not a named fault. The cause shown is a likely reading of the pattern.
- On the public **DCASE 2020 fan benchmark** this method is close to chance (AUC 0.48-0.65; the official
  baseline gets about 0.54-0.73). Those clips have factory noise mixed in and subtle faults. Kaan targets
  clear changes in a normal room (an imbalanced blade, a rubbing guard). We do not quote a DCASE accuracy.
- The phone must sit in the **same spot** each time, at the same sample rate.
- Android Chrome is the target. iPhone Safari is untested.
- Hindi and Odia texts are drafts pending native-speaker proofreading.
- Real-fan test result: TODO (add here once run, see `tests/spike-protocol.md`).

## Business angle

- **Buyers:** pump and motor dealers, motor rewinding shops, small workshops (5-50 machines) that sell
  or buy maintenance contracts. Not farmers directly.
- **Price:** free for 1 machine, Rs 49-99 per machine per month.
- **Cost to serve:** near zero, because the DSP runs on the device. At most one small LLM call per check.
- **Gap:** competitors (Augury, Petasense) need hardware. Kaan is phone-only, per-machine, in Indian languages.

## What is next

Real-fan validation and frozen thresholds, a dealer dashboard for many machines, a trend alert when
a score keeps creeping up, more languages, iPhone support.

## Screenshots

| Home | Check now | Odia result | Live view |
|---|---|---|---|
| ![Home](docs/screenshots/home.png) | ![Check now](docs/screenshots/result-check-now.png) | ![Result in Odia](docs/screenshots/result-odia.png) | ![Live view](docs/screenshots/live-view.png) |

## Repo layout

| Path | What |
|---|---|
| `src/src/dsp/` | FFT, mel bands, modulation spectrum, scoring, worker |
| `src/src/lib/` | Mic capture, storage, diagnosis rules and texts, explain client |
| `src/src/components/` | Machine screen, live overlay, charts, test kit |
| `src/api/`, `src/server/` | `/api/explain` (Vercel function and dev middleware) |
| `tests/proxy/` | Python reference, DCASE benchmark, demo WAV generator |
