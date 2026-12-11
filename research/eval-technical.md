# Technical evaluation (Architect)

Date: 2026-12-11 (before build start). Inputs: docs/concepts.md, docs/hackathon-brief.md.
Constraints assumed: 36 hours, solo developer with Claude Code, Windows laptop, pnpm + uv,
LLM via Featherless (OpenAI-compatible, `https://api.featherless.ai/v1`), free hosting
(Vercel / Render / HF Spaces). No product code written here.

## 0. Shared facts verified on the web

| Item | Finding | Source |
|---|---|---|
| Featherless API | OpenAI-compatible: point any OpenAI client at `https://api.featherless.ai/v1`; `/v1/chat/completions`, `GET /v1/models`; HF-style model IDs (e.g. `meta-llama/Meta-Llama-3.1-8B-Instruct`) | [Featherless API reference](https://featherless.ai/docs/api-reference), [llms.txt](https://featherless.ai/llms.txt) |
| Featherless limits | No free tier listed. Basic $10/mo = 2 concurrency units, Premium $25/mo = 4 units; context up to 32K on Basic/Premium. Larger models use more units. Vision/JSON mode not documented on that page | [llms.txt](https://featherless.ai/llms.txt), [pricing/platform](https://featherless.ai/platform/serverless-inference-api) |
| Meyda | MIT JS audio feature library; real-time via Web Audio (`Meyda.createMeydaAnalyzer`) and offline (`Meyda.extract`); MFCC (configurable coefficient count), RMS, spectral centroid/flatness/rolloff etc. Latest 5.6.3 | [GitHub meyda](https://github.com/meyda/meyda), [npm](https://npmjs.com/package/meyda), [live MFCC tutorial](https://github.com/pulakk/Live-Audio-MFCC/blob/master/tutorial.md) |
| Raw mic capture | `getUserMedia({audio:{echoCancellation:false, noiseSuppression:false, autoGainControl:false}})` gives the least processed input; browser support varies (Safari historically unreliable), so test on the actual demo phone | [Mozilla WebRTC blog](https://blog.mozilla.org/webrtc/fiddle-of-the-week-audio-constraints/), [Chrome blog](https://developer.chrome.com/blog/disabling-hardware-noise-suppression/), [addpipe](https://blog.addpipe.com/getusermedia-audio-constraints.md) |
| MIMII dataset | Normal + abnormal sounds of fans, pumps, sliders, valves; fan faults include imbalance, clogging, voltage change; 10 s clips, 16 kHz, 8 mics; built for unsupervised (normal-only) anomaly detection, exactly Kaan's setting. Free on Zenodo | [arXiv 1909.09347](https://arxiv.org/pdf/1909.09347), [Zenodo](https://zenodo.org/record/3384387), [MIMII DUE](https://arxiv.org/pdf/2105.02702) |
| GitHub REST limits | 5,000 req/h per authenticated user (PAT); 60/h unauthenticated; secondary limit 900 points/min, 100 concurrent; `/rate_limit` is free | [GitHub docs](https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api) |
| exifr | Zero-dependency EXIF reader, browser and Node, JPEG/HEIC/PNG/TIFF, has a fast `gps()` call | [exifr GitHub](https://github.com/MikeKovarik/exifr) |
| Perceptual hash | Python `ImageHash`: aHash, pHash, dHash, wHash, colorhash, crop-resistant hash; Hamming distance via `-`. JS option: blockhash-js | [ImageHash GitHub](https://github.com/JohannesBuchner/imagehash), [PyPI](https://pypi.org/project/imagehash/), [blockhash-js](https://github.com/ziahamza/blockhash-js) |
| Handloom vs powerloom CV | Research exists but needed 17,484 labelled gamucha images (pretrained CNNs generalised poorly) and 25,166 Assam handloom images for 97.8% with metric learning. No Sambalpuri/ikat dataset found | [Sci Reports 2024](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC10994934/), [MDPI Information 2024](https://mdpi.com/2078-2489/15/8/465) |
| Odisha Schedule of Rates | Official SoR 2013/2014 PDFs on works.odisha.gov.in; 2022 edition only seen on third-party sites; InfraLens aggregates SoRs and has a BOQ builder but no audit feature found | [SoR 2013 PDF](https://works.odisha.gov.in/sites/default/files/2022-02/document2013-08-14_60%20%281%29.pdf), [SoR 2014 PDF](https://works.odisha.gov.in/sites/default/files/2024-05/No.12845%20dt.10.11.2014.pdf), [InfraLens](https://infralens.in/sor/od-occ) |

Cross-cutting rules for every concept:
- Keep the Featherless key server-side (one Vercel serverless route or a FastAPI endpoint).
- The LLM only explains numbers computed in code. Cache every LLM answer used in the demo and
  keep a template fallback string, so a Featherless outage never breaks the live demo.
- Pick the model on hour 1 by calling `GET /v1/models` and testing Odia/Hindi output quality;
  check that the chosen model fits the plan's concurrency units.

---

## A. Kaan (machine sound drift detector)

### Minimal architecture
- **Client (all DSP on device):** Vite + React + TypeScript PWA (pnpm), deployed on Vercel (HTTPS
  is required for `getUserMedia`).
  - Capture: `getUserMedia` with echo cancellation, noise suppression and AGC off; `AudioContext`
    at 48 kHz; Meyda analyzer (bufferSize 2048, hop 1024).
  - Features per frame: 13 MFCC, RMS, spectral centroid, flatness, rolloff, plus a 64-band log
    power spectrum (Meyda `powerSpectrum` binned on a log/mel scale).
  - Clip summary: Welch-averaged spectrum over 20 s; running-frequency estimate = strongest
    low-frequency peak (fan ~15-25 Hz rotation, blade-pass at blades x rotation); harmonic
    amplitudes at 1x, 2x, 3x.
  - Baseline: per-band mean and std across ~400 frames of the healthy take. Anomaly score =
    mean absolute z-score over bands (diagonal Mahalanobis) plus harmonic deltas in dB.
    Threshold auto-calibrated by splitting the healthy take in two halves and scoring one against
    the other (self-consistency noise floor), so it adapts per machine and per room.
  - Storage: IndexedDB (`idb-keyval`) for machines, baselines, check history.
  - UI: live spectrum vs baseline overlay with the diff bands highlighted (canvas), health gauge,
    trend line (a light chart lib or plain SVG).
- **Server:** one Vercel serverless route `/api/explain` that sends the numeric diff JSON to
  Featherless (temperature 0.2, JSON output via prompt) and returns cause, next step, confidence
  in English / Hindi / Odia with a fixed "not a certified diagnosis" note.
- **Offline validation (credibility):** a uv Python script with `librosa` + `numpy` that runs the
  same baseline-drift scoring on the MIMII fan subset and reports ROC AUC. One slide, one number.

### Riskiest technical unknown
Whether the score separates "healthy fan" from "paper on blade" with a clear margin over the
normal variation between two healthy takes (phone moved, room noise, laptop fan, browser audio
processing still active).

### De-risk in the first 3 hours
1. Hour 0-1: bare page that records 20 s raw audio and downloads a WAV plus Meyda features JSON.
   Confirm on the actual demo phone and laptop that the constraints are honoured
   (`track.getSettings()`).
2. Hour 1-2: record 5 healthy takes (move the phone between each) and 5 faulty takes (paper strip,
   then a speed change). Score them in a Python notebook.
3. Hour 2-3: go/no-go: the faulty score must be at least 2x the worst healthy score. Download
   MIMII fan id_00 (one machine) and check the same scoring gives AUC clearly above 0.5.

### Fallback if it fails
- Contact mode: place the phone on the fan base (structure-borne sound, far less room noise) with
  a printed placement guide.
- Second sensor: `DeviceMotionEvent` accelerometer (around 60 Hz sampling on most phones) catches
  the 1x rotation imbalance of a fan (about 15-25 Hz) when the phone rests on the machine.
- Demo safety: "upload a WAV" mode plus pre-recorded healthy/faulty clips of the same fan, so the
  live pitch never depends on the venue's noise.

### MVP plus one wow feature
- MVP: register machine, enrol healthy 20 s baseline, run a check, see score + diff chart + LLM
  explanation, history list.
- Wow: live split view where the baseline spectrum and the current spectrum are overlaid in real
  time and the deviating bands light up the moment the paper strip is added, with "2x running
  frequency +11 dB" annotated and the Odia explanation appearing below.

### Scores
| Criterion | Score | Justification |
|---|---|---|
| Buildability in 36h | 8 | Single-page app, DSP via a proven lib, one LLM route; the scoring math is small. |
| Demo reliability | 7 | Mic and room noise add variance, but contact mode and WAV upload give a safe path. |
| Data availability | 9 | Needs no training data; MIMII gives a free public benchmark for an AUC claim. |
| Dependency risk (10 = lowest) | 9 | Web Audio is native, Meyda is MIT and stable, only the LLM is remote and it is optional. |
| Technical depth | 8 | Real signal processing, per-machine unsupervised anomaly detection, a benchmark number. |

---

## B. ProofTrail (repo authorship and viva)

### Minimal architecture
- Next.js (App Router) on Vercel, Octokit with a server-side PAT.
- Data pulls: `GET /repos/{o}/{r}/commits` (paginate, cap at ~300 commits), `GET /commits/{sha}`
  for additions/deletions per commit (1 call per commit, so cap and cache), `/git/trees/{sha}?recursive=1`,
  `/contents` for selected files. Avoid `/stats/contributors` as the main path: it can return 202
  while GitHub computes it.
- Signals (code, not LLM): commit cadence histogram, lines-per-commit outliers (bulk paste),
  author share, first-commit-to-last span, files never touched after one large commit.
- Viva: rank files by the candidate's own churn, send 2-3 files (fits 32K context) to the LLM,
  generate 5 questions grounded in file + line ranges; grade answers against the code with a rubric.
- Cache per repo in a JSON file or Vercel KV-free alternative (in-memory + local JSON for demo).

### Riskiest technical unknown
Question and grading quality from the model size the Featherless plan allows: weak models produce
generic questions ("what does this function do?") that judges see through.

### De-risk in the first 3 hours
Run the viva prompt on 3 real repos (one own, one famous, one AI-generated template) with two
candidate models; require each question to cite a file and a line range that exists (validate in
code). Check commit-stats calls stay under ~400 per analysis.

### Fallback if it fails
Fixed question templates filled from static analysis (functions with retries, magic numbers,
config values, error handlers found by regex/tree-sitter), with the LLM only rephrasing.

### MVP plus one wow feature
- MVP: paste repo URL, authorship timeline, 5 grounded questions, typed answers graded.
- Wow: "suspicious moment" view: the commit where 2,000 lines landed in 3 minutes, side by side
  with the generated question about exactly that code.

### Scores
| Criterion | Score | Justification |
|---|---|---|
| Buildability in 36h | 8 | Standard web app over a well-documented API. |
| Demo reliability | 8 | Pre-cached repos make it deterministic; live LLM grading is the only variable. |
| Data availability | 9 | Public GitHub repos, 5,000 req/h with a token. |
| Dependency risk (10 = lowest) | 7 | Depends on both GitHub API and LLM quality for the core value. |
| Technical depth | 6 | Mostly API plumbing plus prompting; heuristics are simple. High collision with other teams' dev tools. |

---

## C. AuditLens (recycled and fake proof photos)

### Minimal architecture
- **Backend:** FastAPI (uv) on HF Spaces (Docker) or Render free tier. Pillow, `imagehash`
  (pHash + dHash + crop-resistant hash), Hamming-distance index (brute force is fine below ~5k
  images; BK-tree if larger), `piexif`/`exifread` or client-side exifr for GPS, time, camera
  model, software tag. Haversine distance from claimed site coordinates (CSV).
- **Checks:** near-duplicate across different sites; EXIF GPS vs claimed location (> X km);
  timestamp after claimed completion or before sanction; same camera serial across many
  contractors; software tag (editor names); missing EXIF ratio (with the caveat that WhatsApp
  strips EXIF, so "missing" is a weak signal, not a flag).
- **Frontend:** Vite + React, Leaflet + OpenStreetMap tiles for the map, a flag table.
- **LLM:** auditor-ready summary per flagged claim ("Photo used for Site 14 and Site 31, 42 km
  apart, hash distance 3/64"), worded as flags, never accusations.

### Riskiest technical unknown
Real recycled proof photos are often re-photographed, cropped, screenshotted or re-compressed;
pHash catches recompression and resize but weakens on crops and photo-of-screen. Second unknown:
obtaining realistic data (public geotagged asset photos exist on government portals but access and
reuse were not verified).

### De-risk in the first 3 hours
Build a 60-photo synthetic batch from own phone photos: plant 8 duplicates with recompression,
resize, 15% crop, brightness change, screenshot, and photo-of-screen. Measure recall per
transform for pHash, dHash and crop-resistant hash. Pick thresholds.

### Fallback if it fails
Two-stage matching: hashes for candidates, then OpenCV ORB keypoint matching (opencv-python-headless,
light enough for free tiers) to confirm crops and re-photos. Drop the "AI-generated" check entirely
rather than ship an unreliable detector (Error Level Analysis is not trustworthy enough to show).

### MVP plus one wow feature
- MVP: upload batch + sites CSV, get a flag table with reasons and a map.
- Wow: the map draws a red line between two worksites 40 km apart that submitted the same photo,
  with both images side by side and the hash overlay.

### Scores
| Criterion | Score | Justification |
|---|---|---|
| Buildability in 36h | 7 | All pieces are mature libs, but many checks plus map plus upload flow is a lot of UI. |
| Demo reliability | 9 | Fully deterministic on a curated batch; no mic, no live data. |
| Data availability | 5 | Real proof photos are hard to get legally; demo relies on a synthetic batch. |
| Dependency risk (10 = lowest) | 9 | Local libs only; LLM is cosmetic. |
| Technical depth | 7 | Perceptual hashing, EXIF forensics, geo checks; good but familiar to judges. |

---

## D. Bunakar (handloom authenticity)

### Minimal architecture
- Weaver registry + QR provenance card (Next.js + a hosted DB), buyer scan page.
- "Woven vs printed" check: back-side photo; printed fabric shows motif only on the face while
  ikat/woven motifs show through; candidate signals: front/back motif correlation, thread-level
  texture (FFT periodicity of the weave grid), irregular pick spacing (handloom) vs uniform
  (powerloom), as cited in the gamucha paper.
- Signature matching between registration photo and buyer photo: ORB/SIFT keypoints on a
  designated motif region.

### Riskiest technical unknown
Whether any phone-photo signal reliably separates handloom from powerloom. Published work needed
17k-25k labelled images, and pretrained CNNs generalised poorly. No Sambalpuri dataset exists and
you cannot collect one in 36 hours.

### De-risk in the first 3 hours
Photograph 2-3 sarees you can access (one handloom, one powerloom, one printed) front and back at
fixed distance; compute weave-grid FFT periodicity and front/back correlation; check for any
visible separation. Realistically this cannot be validated with n=3.

### Fallback if it fails
Drop authenticity CV; ship provenance only (QR card, weaver story, registration photo match).
This overlaps with existing GI-tag and Handloom Mark schemes, so originality collapses.

### MVP plus one wow feature
- MVP: weaver registers saree, QR card, buyer scan shows provenance.
- Wow (if CV works): live "printed vs woven" verdict from a back-side photo. High chance it does not.

### Scores
| Criterion | Score | Justification |
|---|---|---|
| Buildability in 36h | 3 | The core claim needs a CV model that cannot be trained or validated in time. |
| Demo reliability | 3 | A classifier on 3 samples will be wrong in front of judges with any new saree. |
| Data availability | 2 | No public Sambalpuri dataset; papers needed 17k+ images. |
| Dependency risk (10 = lowest) | 6 | Libs are fine (OpenCV), but value depends on an unproven signal. |
| Technical depth | 7 | Interesting texture analysis, if it worked; judges may doubt it. |

---

## E. Wildcard: DarCheck (works-estimate auditor for gram panchayats and social audits)

### Idea
Panchayat and block works (roads, drains, community halls) are sanctioned against estimates
priced from the state Schedule of Rates. Social audit teams and citizens can download estimates
(several district sites publish them as PDFs) but cannot check them. DarCheck reads an estimate
PDF and flags: line rates above SoR (plus allowed escalation), quantity x rate arithmetic errors,
unit mismatches (cum vs sqm), duplicated items, and totals that do not add up. Pairs with the
same buyers as AuditLens (social audit units, CSR, NGOs) but works on documents that are already
public, so data access is easier.

### Minimal architecture
- FastAPI (uv) on Render/HF Spaces: `pdfplumber` for table extraction; LLM (Featherless) only to
  normalise messy line items into JSON `{item, unit, qty, rate, amount}`; `rapidfuzz` to match each
  item to an SoR item; deterministic rules for every flag. Frontend: Vite + React table with
  red/amber flags and a one-page LLM-written audit note.
- SoR reference: parse the official Works Dept SoR PDF once (offline script), or hand-curate the
  ~150 most common items if parsing fails.

### Riskiest unknown and de-risk (first 3 hours)
SoR and estimate PDFs may be scanned or have broken tables. Run pdfplumber on the official SoR 2014
PDF and on 2 public district estimates; if tables do not extract, switch to the curated item list
and a hand-typed sample estimate. Also confirm the latest SoR edition in force (2022 appears only
on third-party sites).

### Fallback
Curated SoR subset + demo estimate with planted errors; arithmetic and unit checks alone are fully
deterministic and still meaningful.

### MVP plus one wow feature
- MVP: upload estimate, flagged line table, total "potential excess" in rupees.
- Wow: "Rs 3.4 lakh of this Rs 18 lakh road estimate is above SoR", each rupee traceable to an
  SoR item number, with a citizen-friendly Odia summary for a gram sabha.

### Scores
| Criterion | Score | Justification |
|---|---|---|
| Buildability in 36h | 7 | Simple app; PDF table extraction is the only fiddly part. |
| Demo reliability | 8 | Deterministic rules on a prepared PDF; LLM only normalises and summarises. |
| Data availability | 6 | Official SoR PDFs exist (older editions); real estimates exist but formats vary. |
| Dependency risk (10 = lowest) | 8 | Local libs; LLM extraction quality is the main external risk. |
| Technical depth | 6 | Mostly extraction and matching; less novel tech, strong civic story. |

---

## Summary table

| Concept | Build | Demo | Data | Dep risk | Depth | Total /50 |
|---|---|---|---|---|---|---|
| A Kaan | 8 | 7 | 9 | 9 | 8 | **41** |
| B ProofTrail | 8 | 8 | 9 | 7 | 6 | 38 |
| C AuditLens | 7 | 9 | 5 | 9 | 7 | 37 |
| D Bunakar | 3 | 3 | 2 | 6 | 7 | 21 |
| E DarCheck (wildcard) | 7 | 8 | 6 | 8 | 6 | 35 |

## Architect's pick: A Kaan

- Highest total, and its core value runs on device with no data, API or account dependency.
- The demo is physical and memorable (fan + paper strip), which suits a founder-heavy panel
  (Robo OI judge in particular).
- Depth is real and provable: a MIMII ROC AUC number backs the claim that per-machine baselines work.
- Main risk (mic variance) has a concrete 3-hour go/no-go test and two fallbacks (contact mode,
  accelerometer) plus a WAV-upload safety net.
- If the hour-3 go/no-go fails, switch to C AuditLens (most deterministic demo); keep B as the
  sponsor-aligned backup for the Fueler/ResumeFit/Livefolio bounties.

Hour 0-3 plan for Kaan: raw capture page, 10 test takes, Python scoring, go/no-go by hour 3;
then hours 3-12 core app, 12-20 diff UI + LLM route, 20-26 MIMII benchmark + PWA polish,
26-32 demo video, 32-34 buffer, submit by Sun 10:00 IST.
