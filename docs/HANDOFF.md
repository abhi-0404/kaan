# Handoff

Read first: **docs/morning-handoff.md** (status, how to run, what the user must do, open decisions).

> Correction (Sun 13 Dec 16:10): earlier notes said 12:00 as the end and 10:00 as target. That was a misread. Real end: Sun 13 Dec 21:00 IST, internal target 20:00.

Details: tests/audit-log.md. Plan: docs/plan.md. One-page summary: docs/build-brief.md.

## Done
- Fri 11 Dec (before the window): brief, concepts, 3-judge scorecard, concept A Kaan picked, build plan,
  spike protocol, DCASE fan dataset downloaded (data/dcase-fan/dev_data_fan.zip, kept zipped).
  User registered on Devfolio.
- Sat 12 Dec 00:02-01:15 (overnight build, local git only, 3 commits):
  - App in src/ (Vite 7.3.8, React 19.2.4, TS 5.9.3, idb-keyval 6.3.0): add machine, enrol with room
    check, check, live overlay (wow), diff chart, trend, history, EN/HI/OD explanations (instant built-in
    text, AI wording via Featherless when FEATHERLESS_API_KEY is set), share report, WAV upload, spike
    test kit, PWA.
  - /api/explain: Vercel function (src/api/explain.ts) + the same code as Vite dev/preview middleware.
  - tests/proxy/kaan_score.py: Python reference (parity with TS), DCASE benchmark, spike scoring.
    tests/proxy/make_demo_wavs.py: synthetic fan WAVs for trying the upload flow.
  - 35/35 tests, typecheck and build pass; two Opus review rounds, all findings fixed.
  - DCASE proxy is close to chance (AUC 0.48-0.65): not evidence either way for the real demo.

- Sun 13 Dec 16:10-19:00 (uncommitted until the user approves): deadline corrected to 21:00 IST; Opus audit;
  "Try with a sample fan (synthetic)" button (lib/demoAudio.ts + 2 tests); live wobble window 8 s;
  re-enrol confirm; live sample-rate guard; share status and synthetic label; AI-loading fix; judge README;
  docs/devfolio-submission.md; tsbuildinfo untracked. Opus review: no blockers, 4 fixes applied.
  37/37 tests, typecheck and build pass.

- Sun 13 Dec 19:00-19:40: pushed to https://github.com/abhi-0404/kaan (public), deployed to
  https://kaan-nine.vercel.app (Vercel project "kaan", root src, no FEATHERLESS_API_KEY yet, so built-in text).
  Fixed /api/explain crash on Vercel (Node ESM needs .js import extensions); verified 200 in en/hi/or.
  Devfolio application shows "MISSED" (final submit never clicked); user is emailing the organisers.

## Left
1. Real-fan spike (go/no-go) with the user and a phone: tests/spike-protocol.md (Test kit in the app).
2. Live-overlay dry run with the paper strip; tune/freeze scoring constants on the spike data.
3. Featherless key (optional), native proofreading of the Hindi/Odia text.
4. Needs approval: public GitHub repo + push, Vercel deploy.
5. Sunday: demo video, Devfolio text, deck, final review, submit by Sun 20:00 IST (hard close 21:00), Fueler.

## Approvals (given by the user on Fri 11 Dec 2026)
- Packages: vite@7.3.8, react@19.2.4, react-dom@19.2.4, typescript@5.9.3, @vitejs/plugin-react@4.7.0,
  vitest@4.1.12 (all on disk), meyda, idb-keyval (new downloads); Python via uv: numpy==2.5.5 (+ stdlib wave)
  - Used beyond the list (on disk, dev only, flagged): @types/react@19.2.13, @types/react-dom@19.2.3.
  - Allowed esbuild's install script (src/pnpm-workspace.yaml). meyda not used.
- Do NOT add the openai SDK: Featherless is called with plain fetch.
- Local commands: pnpm install/build/test, uv, local dev server on 5173 (stop when done).
- Local git repo with checkpoint commits; NO remote, NO push.
- Not approved: deploys, public repo, pushes, browser automation, paid services, files outside workspace.

## How to run
```powershell
cd d:\personal\hackathons\hackodisha-6.0\src
pnpm test
pnpm dev        # http://localhost:5173 (phone: chrome://inspect port forwarding 5173)
```
Python: `uv run --offline --no-project --with numpy==2.5.5 python -I tests/proxy/kaan_score.py <dcase|spike|parity> <path>`

## UI redesign (workshop gauge panel)
- New design system in `src/src/styles.css`; i18n in `lib/i18n.ts` (en/hi/or, header switch, persisted); verdict gauge,
  listening ring, placement diagram, machines dashboard, Listen (speechSynthesis), guided demo (`components/Demo.tsx`).
- URL switches: `?autodemo=1` (guided demo on load), `?lang=en|hi|or`, `?dev=1` (shows the Test kit link).
- Screenshots: build, `pnpm preview` (4173), then from `pitch/`: `node shots/capture.mjs` (PNGs in `pitch/shots/`).
- Hindi and Odia UI strings are drafts: a native speaker should proofread `lib/i18n.ts`.

## PAUSED Mon 14 Dec (user asked to stop the video work to free memory for another project)
Done and LIVE (commit f9acc26, pushed, Vercel auto-deploys from GitHub master):
- Redesigned app at https://kaan-nine.vercel.app (60/60 tests, build green, Opus review passed).
- Deck at https://kaan-nine.vercel.app/deck/ (PDF + PPTX + viewer). Source pitch/deck, build: `cd pitch; node deck/build.mjs`, then copy pitch/out/deck/* to src/public/deck/.
- Organisers (Webwiz, HO6 Team) replied: they will try to include Kaan; PPT link mandatory, demo video optional.
- Gmail reply DRAFT is saved in the thread "HackOdisha 6.0: request to accept my application and project" (links to /deck/ and /video/). NOT SENT. User authorised sending it after a full cross-check.
Left, when the user says resume:
1. Video: audio done (pitch/video/audio/mix.wav, storyboard.json, timeline.json). Change s08 narration to "Sixty unit tests pass" and on-screen 60, regenerate audio with pitch/video/tools/make_audio.py + build_timeline.py. Cards: pitch/video/render-cards.mjs. App scenes: start `pnpm preview --port 4173` in src, then `node video/record-app.mjs` from pitch/. Assemble: `node video/assemble.mjs` -> pitch/out/video/. Copy to src/public/video/, push.
   The stopped run was in the middle of `record-app.mjs --compose-only --jobs=3` (heavy: 3 ffmpeg at ~780 MB each). Use --jobs=1 to keep memory low.
2. If the video is not ready in time: remove the video line from the draft and send with the deck only.
3. Check every link in the draft returns 200, then send the draft.

## RESUMED Mon 14 Dec: video finished (2:18, 1080p) and published at https://kaan-nine.vercel.app/video/ . Rebuild: from pitch/, node video/render-cards.mjs --jobs=1, node video/record-app.mjs --jobs=1 (needs pnpm preview on 4173), node video/assemble.mjs, then copy pitch/out/video/* to src/public/video/.
