# Handoff

## Done (2026-12-11)
- Phase 1: fetched Devfolio overview/prizes/schedule, wrote docs/hackathon-brief.md
- Created research/, docs/, src/, tests/, demo/
- Dropped the predictable concepts; 4 original concepts in docs/concepts.md
- 3-judge panel (business, hackathon, technical) -> docs/scorecard.md; leader: A Kaan (7.3/10)
- User picked A Kaan; build plan in docs/plan.md
- User approved installing meyda and idb-keyval at the build start (Sat 12 Dec 00:00 IST)
- Spike test protocol written: tests/spike-protocol.md. Spike is ON HOLD until Sat 12 Dec 00:00 IST
  (no product code before the hacking window opens)

## Approvals (given by the user on Fri 11 Dec 2026)
- Overnight autonomous build auto-starts Sat 12 Dec 00:02 IST (scheduled in this Claude session)
  - Fri 11 Dec 11:27: VS Code restarted and the in-memory schedule was lost. It was re-created at
    11:40 in the takeover chat (now job e604ee7c). Keep THAT chat window open; the schedule
    is session-only and dies if VS Code or that chat closes.
- Readiness checked Fri 11 Dec 11:45: node 22.23.5, pnpm 12.6.0, uv 0.13.1, Python 3.12.10, git 2.55,
  git identity via D:/.gitconfig-personal. D: has only 3.4 GB free, so the dataset stays zipped
  (1.78 GB unzipped); the scoring script reads WAVs from the zip. One-page summary: docs/build-brief.md
- Packages: vite@7.3.8, react@19.2.4, react-dom@19.2.4, typescript@5.9.3, @vitejs/plugin-react@4.7.0,
  vitest@4.1.12 (all on disk), meyda, idb-keyval (new downloads); Python via uv: numpy==2.5.5 (+ stdlib wave)
- Do NOT add the openai SDK (not on disk, not approved): call Featherless with plain fetch
- Dataset downloaded and verified: data/dcase-fan/dev_data_fan.zip (1.35 GB, 5,553 entries)
- Local commands: pnpm install/build/test, uv, local Vite dev server on port 5173 (stop when done)
- Download of DCASE 2020 Task 2 fan dataset (1.35 GB) into data/dcase-fan (not committed)
- Local git repo with checkpoint commits; NO remote, NO push
- Not approved: deploys, public repo, pushes, browser automation, paid services, files outside workspace

## Left
- DONE: user registered on Devfolio (confirmed Fri 11 Dec). Any other team members must register too.
- Confirm concept, get Featherless API key
- Phase 2: research/findings.md, docs/plan.md
- Build starts Sat 12 Dec 00:00 IST (no product code before that)

## How to run
Nothing to run yet.
