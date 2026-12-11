# Solution concepts (v2, uniqueness-first)

User requirement: competitors also use AI assistants, so the obvious ideas will be pitched by many teams.
Filter: drop any idea an assistant would give for "Odisha + real-world problem" (scheme navigator,
cyclone app, farmer/mandi advisor, health triage chatbot, fake-news detector, resume analyser,
hackathon plagiarism checker, which already exists as gitcheck, CodeLock, cheatcode and DevFoolU).

## A. Kaan: "record it healthy once, it tells you when it starts sounding wrong" (recommended)
- Problem: Indian MSMEs, farmers (irrigation pumps), flour mills and workshops lose days and money to
  motor/bearing/belt failures. Industrial predictive maintenance needs IoT vibration sensors
  (Rs 10k+ each, plus a platform). These owners already have a phone.
- Insight (the trick): no training data needed. The user records 20 s of the machine while healthy;
  Kaan builds an acoustic fingerprint (spectral bands, MFCC, harmonics of the running frequency).
  Later checks are scored as drift from that machine's own baseline. Per-machine unsupervised
  anomaly detection, which works on any machine on day one.
- Live demo (wow): a desk fan is enrolled as healthy. A strip of paper is taped to a blade (an
  imbalance), and Kaan flags it live, with the spectrum diff highlighted.
- LLM role (Featherless open model): turns the measured diff ("+11 dB at 2x running frequency, new
  peak at 3.1 kHz") into a plain-language likely cause and next step, in English/Hindi/Odia, with
  confidence and an explicit "not a certified diagnosis" note. Numbers come from DSP, not the LLM.
- Product: PWA, a machine registry per shop, weekly 20-second check-ins, a health trend line, a
  shareable report for the mechanic.
- Business: freemium for single owners; paid per machine for small factories, pump dealers and
  service centres (they sell AMC contracts). The cost per check is near zero (on-device DSP, one LLM call).
- Risks: noisy room (mitigation: noise-floor check before recording; fixed phone placement guide);
  the demo fan must be loud enough (bring a backup recording).
- Sponsor fit: Featherless bounty; resonates with robotics judge/sponsors (Robo OI, Cyberwave).

## B. ProofTrail: verify a candidate really built the project on their resume
- Problem (2026): AI-generated portfolios make project claims unverifiable; recruiters can't read repos.
- Flow: paste a candidate's GitHub repo, get an authorship timeline (commit cadence, bulk-paste
  commits, contributor share), then a 5-question viva generated from the actual code
  ("why does X in file Y retry 3 times?"), and a scored answer review.
- Differentiator vs plagiarism checkers: tests understanding, not similarity.
- Sponsor fit: Fueler (proof of work), ResumeFit, Livefolio, which are all hiring/portfolio products.
- Risks: GitHub API rate limits (needs a token); judges may see it as a "dev tool" category.

## C. AuditLens: catch recycled and fake proof photos in public works and CSR projects
- Problem: government schemes (MGNREGA, PMAY housing, Swachh toilets) and CSR programs pay against
  geotagged "proof" photos. Media and audits report the same photo reused across worksites, stock or
  edited images, and GPS that does not match. Auditors check thousands of photos by hand.
- Flow: upload a batch (or point at a public dashboard export) and get flags for perceptual-hash
  duplicates across sites, EXIF/GPS vs claimed location, timestamp anomalies, AI-generated or edited
  image signals, and a map. The LLM writes an auditor-ready summary per suspicious claim.
- Buyers: social audit units, CSR foundations, NGOs and infra contractors (B2G/B2B).
- Risks: B2G sales cycles; real data access; must avoid accusing anyone (flags, not verdicts).

## D. Bunakar: prove a Sambalpuri/ikat saree is really handloom
- Problem: powerloom and printed imitations undercut Odisha handloom weavers; buyers can't tell.
- Flow: weaver registers a saree (photos and a weave signature) and gets a QR provenance card; a buyer
  scans it and compares the photo signature. Includes a "printed vs woven" check from back-side photos.
- Risks: the CV authenticity signal is unproven and hard to make reliable in 36 hours; GI-tag/QR
  provenance products partly exist.

## Dropped
SchemeSaathi, CycloneReady, MandiMitra: predictable assistant suggestions, high collision risk.
