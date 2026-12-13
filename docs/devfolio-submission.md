# Devfolio submission (ready to paste)

## Project name
Kaan: machine health by ear

## Tagline (under 100 characters)
Your phone hears when a machine starts sounding wrong. No sensor, no training.

## The problem it solves
Small workshops, flour mills, pump dealers and farms lose days to motor, bearing and belt failures.
Predictive maintenance today means a vibration sensor on every machine plus an IoT platform, which costs
more than most of these machines are worth. Every one of them already has a phone next to it.

Kaan turns that phone into a machine-health monitor. You record the machine for 20 seconds while it is
healthy, and the app builds that machine's own sound fingerprint: 64 loudness-free frequency bands plus a
rotation "wobble" spectrum that catches imbalance. Every later 10 second check is scored as drift from
the fingerprint, against that machine's own noise floor, and gives a plain verdict: Healthy, Watch or
Check now. A live view overlays the healthy sound and the live sound, and the bands that changed turn red.
Results are explained in English, Hindi and Odia, so a mechanic can act on them.

There is no sensor to buy and no training data to collect, so it works on any machine from day one. The
audio never leaves the phone. The likely buyers are pump and motor dealers, motor rewinding shops and small
workshops that sell or buy maintenance contracts, at Rs 49-99 per machine per month. Serving cost is near
zero because the signal processing runs on the device.

## Challenges I ran into
- **A phone mic cannot hear a fan's 15-25 Hz rotation.** Imbalance showed up only as amplitude pulsing of
  the higher bands at the rotation rate, so I built an envelope modulation spectrum (Welch) of the 1-4 kHz
  band instead of looking for a low-frequency peak.
- **Healthy recordings showed a fake wobble.** The maximum over about 300 noisy bins gave an 8.6 dB "rise"
  on a healthy fan. Shorter segments, smoothing and a 7 dB noise allowance brought it to 4.5 dB.
- **Louder room must not mean a fault.** Per-frame loudness is removed so only the shape of the sound is
  compared, and a room check refuses a take where the machine is not clearly above the background.
- **No fixed threshold works for every machine.** The enrol take is split in half and one half is scored
  against the other, which gives each machine its own noise floor.
- **An honest benchmark.** On the public DCASE 2020 fan data (factory noise, subtle faults) the method is
  close to chance. I kept that result in the repo and the README rather than hide it: Kaan targets clear
  changes in a normal room.
- **Keeping the AI honest.** Scores and likely causes come from DSP and rules. The LLM (Featherless) only
  re-words them in the chosen language, and built-in text covers every language if the API is down.
- **Real-time DSP on a phone.** Moving the work to a Web Worker with my own FFT cut a check from 5-20 s to
  about 0.25 s, and a Python reference with parity tests keeps the TypeScript honest.

## Technologies used
- React 19, TypeScript, Vite 7
- Web Audio API with AudioWorklet (mic capture, echo cancellation and auto gain off)
- Web Worker DSP with own FFT
- Mel filterbank (64 bands)
- Welch modulation spectrum
- IndexedDB via idb-keyval
- PWA service worker (installable, offline)
- Vercel serverless function (`/api/explain`)
- Featherless, Qwen2.5-7B-Instruct
- Vitest (37 unit tests)
- Python numpy reference (parity tests, DCASE benchmark)

## Links checklist
- [x] GitHub repo (public): https://github.com/abhi-0404/kaan
- [x] Live URL (HTTPS, Vercel): https://kaan-nine.vercel.app
- [ ] Demo video (2:30): TODO (also paste into README `VIDEO_URL`)
- [ ] Fueler proof-of-work post: TODO
- [ ] Screenshots in `docs/screenshots/` (home, live view, Odia result): TODO
- [ ] Real-fan test result filled into README "Honest limits": TODO

## Demo video shot list (2:30)
| Time | Shot | Say |
|---|---|---|
| 0:00-0:15 | Hook: a desk fan or pump, phone beside it | "Every machine already has a phone next to it. Sensors to predict failures cost more than the machine." |
| 0:15-0:35 | Add the fan, tap Enrol, 20 s recording, fingerprint saved | "Record it once while it is healthy. That is its own fingerprint." |
| 0:35-0:55 | Healthy check, green Healthy | "A later check is scored against the machine's own noise floor. A louder room does not trigger it." |
| 0:55-1:30 | Live view, tape a paper strip on one blade, bands turn red, chip passes 2x, wobble note | "Watch the changed bands light up, and the wobble at the rotation rate." |
| 1:30-1:50 | Check now result, diff chart, switch to Odia then Hindi | "Likely imbalance. Explained in the mechanic's language. Numbers from DSP, wording from AI." |
| 1:50-2:05 | Share report, history, then airplane mode to show offline | "History stays on the phone. It works offline. Audio never leaves the device." |
| 2:05-2:25 | Business slide, then limits | "Pump dealers and rewinding shops, Rs 49-99 per machine per month, near-zero serving cost. It detects change, not a named fault, and I show a near-chance DCASE result openly." |
| 2:25-2:30 | Close, live URL on screen | "Kaan. Open the link and try it." |

Backup if the live audio misbehaves: tap **Try with a sample fan (synthetic)**. Say clearly on camera and
in an on-screen label that it is a synthetic sample, not a real recording.

Real-fan test result: TODO (do not claim it passed until `tests/spike-protocol.md` has been run and the
table is pasted into `tests/audit-log.md`).
