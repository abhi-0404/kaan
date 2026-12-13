# Kaan: what we build in HackOdisha 6.0 (one page)

Full detail: docs/plan.md. Test gate: tests/spike-protocol.md.

## The product
**Kaan**: record a machine once while it is healthy, and the phone tells you when it starts sounding wrong.
- Who pays: pump/motor dealers, rewinding shops, small factories (5-50 machines) selling or buying AMCs.
- Why it wins: no sensor hardware, no training data, works on any machine from day one,
  explanations in English, Hindi and Odia.

## What gets built (Sat 12 Dec 00:00 to Sun 13 Dec 21:00 IST; target 20:00)

Note: the earlier 12:00 end was a misread, corrected Sun 13 Dec 16:10.
| Part | What it does | Priority |
|---|---|---|
| Capture | Phone mic via getUserMedia, echo/noise/gain processing OFF, 48 kHz, Meyda features | MVP |
| Enrol | 20 s healthy recording becomes the machine's fingerprint (64-band spectrum mean/std + envelope modulation) | MVP |
| Check | New recording scored as drift from the fingerprint: loudness-normalised z-score + modulation change | MVP |
| Verdict | Self-calibrated threshold (healthy half vs half): Healthy / Watch / Check now | MVP |
| History | Machines, baselines and checks stored on the phone (IndexedDB) | MVP |
| Explain | /api/explain sends only the numbers to Featherless (open LLM), gets cause + next step in EN/HI/OD; cached and template fallback | MVP |
| Live overlay | Baseline vs live spectrum in real time, deviating bands light up when the paper strip goes on | Wow |
| Extras | Trend line, WAV upload fallback, shareable report card, PWA install | Should |
| Benchmark | Same scoring on the DCASE 2020 fan dataset, one AUC number for the deck | Optional |
| Cut | Login, sync, dealer dashboard (mock slide only), native app | Cut |

## Stack
Vite + React + TypeScript PWA, Meyda, idb-keyval, one serverless route, Python (numpy + wave) for scoring.
All signal processing runs on the phone; server cost is about one LLM call per check.

## Gate (hours 0-3)
Faulted fan (paper strip on a blade) must score at least 2x the worst healthy take.
Fails: contact mode, then accelerometer, then switch to plan B (AuditLens) by 05:00.
Overnight the build checks this on the DCASE fan data; the real-fan test needs the user and a phone.

## Deliverables (submit by Sun 13 Dec 20:00 IST target, hard close 21:00; earlier 10:00 and 12:00 were a misread, corrected Sun 16:10)
Working app, public GitHub repo, 2:30 demo video (script in plan.md section 5), README,
Devfolio description, short deck with the business case. Publish on Fueler for the bounty.

## Needs from the user
- Before Fri 22:00: Devfolio registration (every team member).
- Featherless API key in .env.local (otherwise the mock explainer is used).
- Morning: desk fan, paper strip, tape, phone for the real-fan test and the demo video.
- Later approval: public GitHub repo, Vercel deploy.
