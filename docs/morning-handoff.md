# Morning handoff: Sat 12 Dec 2026

Status at 01:15 IST: **the MVP and the wow feature are built, tested and reviewed twice.** They have not
been tried on a real phone or a real fan yet, because that needs you. Deadline: submit by Sun 13 Dec
20:00 IST (hard close 21:00).

> Correction (Sun 13 Dec 16:10): this note originally said 10:00 target and 12:00 hard close. That was a misread of the schedule. The real end is Sun 13 Dec 21:00 IST, internal target 20:00.

## 1. What is built and verified
| Feature | State | Verified by |
|---|---|---|
| Add machine (name + type), stored on the phone | Done | build, review |
| Enrol: 2 s room check, then 20 s healthy recording, loudness gate (machine at least 6 dB above room) | Done | review |
| Fingerprint: 64-band loudness-free spectrum + rotation "wobble" (envelope modulation) spectrum | Done | 35 unit tests, Python parity at 16 / 44.1 / 48 kHz |
| Check (10 s): score vs the machine's own noise floor -> Healthy / Watch / Check now | Done | unit tests, synthetic fans |
| **Live view (wow)**: healthy fingerprint vs live sound, changed bands turn red, live score chip, "wobble at X Hz, +Y dB" note | Done | code review only (needs a phone) |
| Diff chart, trend line, history | Done | build |
| Explanation in English / Hindi / Odia: built-in text instantly, then AI wording if a key is set | Done | unit tests, smoke test (template path) |
| Share report (phone share sheet or clipboard), save last recording as WAV | Done | build |
| Upload a recording instead of the mic (backup demo path) | Done | review |
| Test kit: records the spike takes H0-F5 as named WAVs | Done | build |
| PWA: installable, works offline (except the AI wording) | Done | smoke test of files only |
| Python reference + DCASE benchmark + spike scoring + synthetic demo WAVs | Done | runs |

Commits (local only, no remote): `8ca415f` MVP, `905a9fd` review round 1 fixes, `53da599` review round 2 fixes.

## 2. Test and audit results (full detail: tests/audit-log.md)
- `pnpm test`: **35/35 pass**. `pnpm typecheck` clean. `pnpm build` OK (75 kB gzipped).
- Speed at 48 kHz: enrol about 0.6 s, check about 0.25 s, in a background worker.
- Two Opus review rounds: 15 + 7 findings, **all fixed** (mic hangs, stale service worker, worker crash
  hang, double-tap timers, rate limit, wake lock, and others).
- **DCASE fan benchmark: close to chance (AUC 0.48-0.65).** This is honest bad news for the proxy, not
  necessarily for the demo. DCASE has factory noise mixed in and subtle faults. Kaan targets clear changes
  in a normal room. Even DCASE's own baseline only gets about 0.54-0.73 there. **Do not put a DCASE
  accuracy number in the pitch.** The real-fan spike below is the real go/no-go.
- Synthetic fans: healthy re-check 1.0x (Healthy). A 15-35% imbalance at the rotation rate is flagged
  **Check now**. A weak synthetic "rubbing" sound was *not* detected, so test a real rubbing take (F3).
- One scoring fix overnight: healthy recordings showed a fake 8.6 dB wobble. That is now down to 4.5 dB
  with a 7 dB noise allowance.

## 3. Run and demo commands
```powershell
cd d:\personal\hackathons\hackodisha-6.0\src
pnpm install          # already done; only needed on a fresh checkout
pnpm test             # 35 tests
pnpm dev              # http://localhost:5173 on this laptop
pnpm build; pnpm preview   # production build on http://localhost:4173
```
**On the phone:** the mic needs HTTPS or localhost. Without deploying:
1. Connect the phone by USB, with USB debugging on.
2. On the laptop, open `chrome://inspect/#devices`, then Port forwarding: `5173` -> `localhost:5173`.
3. In Chrome on the phone, open `http://localhost:5173`.

Try the full flow without a fan (laptop is fine). Run this once to create the WAVs:
`uv run --offline --no-project --with numpy==2.5.5 python -I tests/proxy/make_demo_wavs.py`
Then in the app:
1. Add machine "Demo fan", then "Upload a recording instead" with `demo/audio/fan-healthy-enrol.wav`.
2. Upload `fan-healthy-check.wav`: expect **Healthy**.
3. Upload `fan-imbalance-check.wav`: expect **Check now**, "Likely imbalance", wobble at about 20 Hz.

## 4. What you need to do this morning (in order)
1. **Real-fan spike (about 1 hour, the go/no-go):**
   - Follow `tests/spike-protocol.md`. Use the app's **Test kit** (link at the bottom of the home screen)
     to record R1, H0-H5 and F1-F5 on the phone.
   - Copy the WAVs to `tests/spike-data/`, then run:
     `uv run --offline --no-project --with numpy==2.5.5 python -I tests/proxy/kaan_score.py spike tests/spike-data`
   - **GO** = every fault take scores at least 2x the worst healthy take. Paste the table into `tests/audit-log.md`.
   - If it fails: try contact mode (phone resting on the fan base), then plan B, per `docs/plan.md`.
2. **Then the live demo check:** enrol the fan in the app, run Live view, tape the paper strip on.
   The bands should turn red, the chip should go past 2x, and a wobble at the rotation rate should appear.
3. **Featherless key (optional):** put `FEATHERLESS_API_KEY=...` in `src/.env.local`, restart `pnpm dev`,
   and run one "Check now" per language. The text should say "(AI-written from the numbers above)".
   Without a key the built-in text is used, and that is fine for the demo.
4. **Ask a native speaker to proofread** the Hindi and Odia texts in `src/src/lib/diagnose.ts`.

## 5. Decisions waiting for you
| # | Decision | My recommendation |
|---|---|---|
| 1 | Create a **public GitHub repo** and push (Devfolio needs a repo link) | Yes, before Sun 19:00. I have not pushed anything. |
| 2 | **Deploy to Vercel** (project root `src/`, env `FEATHERLESS_API_KEY`) so judges can open it on HTTPS | Yes, after the spike passes. Not done: needs your approval and login. |
| 3 | Keep `@types/react` 19.2.13 and `@types/react-dom` 19.2.3 (already on disk, dev only) | Yes. Needed to compile; not on your list by name. |
| 4 | meyda was approved but **not used** (own DSP matches the Python reference exactly) | Leave it out. |
| 5 | Featherless paid plan, unless hackathon credits cover it | Only if you want AI wording live. Templates work without it. |
| 6 | Scoring constants (wobble weight 0.1, 7 dB allowance, Watch 1.5x, Check 2x) | Check them once against the spike data, then freeze. |

## 6. Known limits (say these honestly if asked)
- It detects that the sound has changed. The named cause is a likely reading, not a diagnosis.
- The phone must sit in the same spot each time. Fingerprints are tied to the sample rate.
- It is not proven on noisy factory recordings (DCASE). It is built for clear changes in normal rooms.
- Not yet tried: iPhone Safari. Android Chrome is the target.

## 7. Still to do today and Sunday (from docs/plan.md)
Today: run the spike, do a live-overlay dry run with the paper strip, then deploy.
Sunday (by 20:00): record the 2:30 demo video (script in plan.md section 5), the Devfolio description
and a short deck, do a final reviewer pass, submit, then publish on Fueler.
