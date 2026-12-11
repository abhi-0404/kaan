# Kaan: machine health by ear

**Record a machine once while it is healthy. Your phone tells you when it starts sounding wrong.**

Small workshops, flour mills, pump dealers and farms lose days to motor, bearing and belt failures.
Predictive maintenance today means a vibration sensor per machine and an IoT platform. Kaan does it with
the phone that is already next to the machine: a 20 second healthy recording becomes that machine's own
sound fingerprint, and every later check is scored as drift from it. No sensor, no training data, works
on any machine from day one. Results are explained in English, Hindi and Odia.

Built for HackOdisha 6.0.

## How it works

1. **Enrol** (20 s, machine healthy). The app first measures the room for 2 s, so it can refuse a
   recording where the machine is not clearly louder than the room.
2. **Fingerprint.** For every 43 ms frame: a 64-band mel spectrum (100 Hz to 16 kHz), with each frame's
   overall loudness removed so only the *shape* of the sound remains. Per band, the app stores a mean
   and a spread. It also stores an **envelope modulation spectrum** of the 1-4 kHz band (2-60 Hz). A fan
   or motor with an imbalance makes the sound pulse at its rotation rate, and this spectrum catches that
   even when the phone mic cannot hear the low rotation frequency itself.
3. **Check** (10 s). Score = mean |z| over bands and frames + 0.1 x the largest rise (dB) in the
   modulation spectrum beyond a 7 dB noise allowance.
4. **Self-calibrated verdict.** The enrol take is split in half, and one half is scored against the
   other. That is the machine's own noise floor. The verdict compares each check with it: under 1.5x is
   **Healthy**, 1.5-2x is **Watch**, and 2x or more is **Check now**.
5. **Explain.** Only the numbers (never audio) go to `/api/explain`. A rule-based step picks the likely
   cause (imbalance, rubbing or bearing, looseness, speed or load change). An open-weight LLM on
   Featherless then words it for a non-engineer in the chosen language. If there is no key or no network,
   built-in text in all three languages is used. The app always says it is not a certified diagnosis.

All signal processing runs on the phone (Web Audio + a Web Worker). Machines and history stay on the
device (IndexedDB). It installs as a PWA and works offline except for the AI wording.

## Run it

Requirements: Node 22, pnpm.

```bash
cd src
pnpm install
pnpm dev          # http://localhost:5173
pnpm test         # DSP + API unit tests (includes parity with the Python reference)
pnpm build && pnpm preview
```

Optional `.env.local` (in `src/` or the repo root):

```
FEATHERLESS_API_KEY=...
FEATHERLESS_MODEL=Qwen/Qwen2.5-7B-Instruct
```

**Phone microphone needs HTTPS.** Use one of these:
- Deploy to Vercel (project root `src/`).
- Or, over USB: open `chrome://inspect/#devices` on the laptop, enable port forwarding `5173 -> localhost:5173`,
  and open `http://localhost:5173` in Chrome on the phone (localhost counts as secure).

## Repo layout

| Path | What |
|---|---|
| `src/src/dsp/` | FFT, mel bands, modulation spectrum, scoring, worker |
| `src/src/components/` | Machine screen, live overlay, charts, spike test kit |
| `src/src/lib/` | Mic capture, WAV, storage, diagnosis rules and texts |
| `src/server/`, `src/api/` | `/api/explain` (Vercel function + local dev middleware) |
| `tests/proxy/kaan_score.py` | Python reference of the scoring, DCASE benchmark, real-fan spike scoring |
| `tests/spike-protocol.md` | Go/no-go test protocol with a real fan |

## Honest limits

- It detects *change*, not a named fault. The cause shown is a likely reading of the pattern.
- The phone must sit in the same spot each time. The app checks that it has the same sample rate.
- On the public DCASE 2020 fan benchmark (factory-floor noise mixed in, subtle faults), this simple
  per-machine method is close to chance. See `tests/audit-log.md`. Kaan is designed for clear changes
  in a normal room (an imbalanced blade, a rubbing guard), not for subtle faults in a loud factory.
