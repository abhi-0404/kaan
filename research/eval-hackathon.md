# HackOdisha 6.0: Hackathon Grandmaster evaluation

Evaluator role: Hackathon Grandmaster on the judging panel. Date: 2026-12-11.
Inputs: docs/hackathon-brief.md, docs/concepts.md (A Kaan, B ProofTrail, C AuditLens, D Bunakar).
Scale: 1-10, higher is better. "Win probability" is my overall call, not an average.

## Lens for this event
- 36-hour ONLINE event: judges watch a 2-3 minute video plus repo, they do not stand at your table.
  The "wow" has to survive a screen recording and look un-faked (single take, real signal on screen).
- Panel is founder-heavy (QuickCommerceMap, Renor, Robo OI) plus a railway SWE. They reward a
  sharp problem, a believable buyer and a working thing. They punish dev-tool navel gazing and
  "AI wrapper" pitches.
- Collision risk is real: AI assistants steer teams to the same handful of ideas. The test I apply:
  "would I see three of these in the same judging queue?"
- Sponsor prizes: Featherless (use their open-model API, any concept can qualify),
  Fueler/Livefolio/ResumeFit (portfolio and hiring products; Fueler "proof of work" prize is likely
  for publishing the project there, which any concept can do).

## Originality check (web search, Devfolio / Devpost / GitHub / others)

### A. Kaan (phone-recorded per-machine acoustic baseline, drift = fault)
| Prior work | Link | How close |
|---|---|---|
| Machine Sound Monitor (lablab.ai, user Kieru) | https://lablab.ai/u/@Kieru (page now returns 410) | Closest. Browser on phone/laptop learns a machine's own normal sound for about a minute, alerts on drift. Same core trick. No LLM explanation, no India/MSME angle, not on Devfolio. |
| CutHush (Devpost) | https://devpost.com/software/cuthush | Laptop mic listens to a phone playing a machine-sound proxy, detects narrowband instability. Test cell, not a product. |
| MachineEar (DigiKey contest) | https://forum.digikey.com/t/received-the-analog-devices-max32655fthr-evaluation-kit-machineear-learn-build-win-by-digikey/72943 | Dedicated MCU board, on-device baseline + anomaly, BLE to phone. Hardware, not phone-only. |
| Machine Medic (DFRobot UNIHIKER) | https://community.dfrobot.com/makelog-314667.html | MFCC sound signatures on a maker board. Hardware. |
| Vehicle Health Monitoring (Devfolio) | https://devfolio.co/projects/vehicle-health-monitoring-ea9a | Audio-based vehicle health, classifier style. Loosely related. |
| Predictive maintenance with sound (Hackster) | https://hackster.io/coderscafe/predictive-maintenance-with-sound-92e912 | Hardware ML classifier. |
| DCASE 2020 Task 2 (research) | https://arxiv.org/pdf/2006.05822 | The academic version of "train on normal only". Good for credibility, not a hackathon collision. |

Verdict: the concept exists in maker/research circles but I found nothing on the Indian Devfolio
circuit that does phone-only, zero-training-data, per-machine baselines with a vernacular explanation
for MSME owners. Low collision probability inside this event.

### B. ProofTrail (repo authorship timeline + code-grounded viva)
| Prior work | Link | How close |
|---|---|---|
| DevContext.AI (Devpost) | https://devpost.com/software/devcontext-ai | Very close: analyses a repo, generates project-specific interview questions, AI evaluates answers. |
| BoilerMake resume vs GitHub interviewer | https://abuynits.github.io/projects/interviewer | Cross-references resume with GitHub, generates questions. |
| NxtDevs (Devpost) | https://devpost.com/software/nxtdevs | Parses resume + GitHub, voice AI interviewer. |
| GitReady (lablab.ai) | https://lablab.ai/ai-hackathons/ibm-bob-hackathon/zayn/gitready | Whole repo to LLM, interview prep. |
| AI Interviewer for GitHub repos | https://github.com/BackendNeuron/ai-interviewer | Open-source repo-based interviewer. |
| Sigil Protocol (Devfolio) | https://devfolio.co/projects/sigil-protocol-1b28 | Proves a candidate made claimed contributions (hiring). |
| TrustMyGit (Devfolio, ETHIndiaVilla) | https://devfolio.co/projects/trustmygit-eb8e | GitHub reputation scoring with zkTLS. |
| HackVerify, devfoolio, ZkClaims | https://hackverify.vercel.app/ , https://devfolio.co/projects/devfoolio-8488 , https://devfolio.co/projects/zkclaims-290d | Repo authenticity / cheat checking for hackathons. |

Verdict: crowded. Both halves (authorship forensics, repo-grounded questions) are already built,
several times, on Devfolio and Devpost. High collision probability.

### C. AuditLens (recycled / fake proof photos in public works and CSR)
| Prior work | Link | How close |
|---|---|---|
| Ankita Charan (Devfolio profile) | https://devfolio.co/@Ankita_Charan | Close in problem: AI verification for Indian welfare programs, image reuse, geo-spoofing, deepfake detection, blockchain forensics. |
| IndiaAI Face Authentication Challenge | https://currentaffairs.adda247.com/indiaai-launches-face-authentication-challenge-for-exams | Government photo verification + de-duplication challenge (faces, not worksites). |
| Many Devfolio deepfake/image-forensics entries | https://devfolio.co/projects/fakeshield-7d2a , https://devfolio.co/projects/deeptrace-88d0 , https://devfolio.co/projects/deepscan-a7d8 | "Is this image fake" is a saturated category; judges have seen it. |
| Wikimedia Hackathon 2024 pHash dedup | https://meta.wikimedia.org/wiki/User:Zache/Wikimedia_Hackathon_2024 | Same technique, different domain. |

Verdict: the specific "cross-site reuse of worksite proof photos" framing is fairly fresh, but it will
be visually lumped with deepfake detectors, of which there are dozens. Medium collision probability.

### D. Bunakar (handloom provenance QR + printed vs woven check)
| Prior work | Link | How close |
|---|---|---|
| Dharohar (Ravenshaw University, Cuttack, Odisha) | https://www.etvbharat.com/en/offbeat/odisha-students-innovation-dharohar-aims-to-curb-handloom-saree-fraud-ensure-fair-pay-for-weavers-enn26012201255 | Direct hit: Odisha student, handloom saree QR authenticity, Rs 5 lakh Odisha government award (Jan 2026). An Odisha judge or organiser may know it. |
| NHDC IoT + blockchain + QR pilot | https://nhdc.org.in/en/Outreach-and-Transformation | Government already runs QR provenance. |
| Kosha loom device (Bengaluru startup) | https://www.deccanherald.com/india/karnataka/bengaluru/bengaluru-startup-launches-handloom-certification-device-1037743.html | Hardware handloom certification with stitched QR. |
| Handloom vs powerloom deep learning (Sci. Reports 2024, MDPI 2024) | https://www.nature.com/articles/s41598-024-58750-z.pdf , https://mdpi.com/2078-2489/15/8/465 | Research-grade CV with 17k labelled images; shows the CV part needs data a team will not have in 36 h. |
| Handloom Hackathon, IIT Delhi (Ministry of Textiles) | https://www.pib.gov.in/PressReleasePage.aspx?PRID=2152309 | Authenticity verification was an official theme. |
| AI idea generators listing it | https://hederaprompts.lovable.app/ideas/fashion-weave-witness-8 | Proof that AI idea lists already suggest "weave witness" provenance. |

Verdict: most collided of the four, and in the organisers' own state.

## Scores

| Criterion | A Kaan | B ProofTrail | C AuditLens | D Bunakar | W RailPulse (wildcard) |
|---|---|---|---|---|---|
| Originality vs other entries | 7 | 3 | 6 | 2 | 8 |
| Demo wow (2-3 min) | 9 | 6 | 6 | 4 | 5 |
| Judge resonance (this panel) | 8 | 5 | 5 | 4 | 7 |
| Sponsor-prize stacking | 6 | 8 | 4 | 3 | 5 |
| Storytelling / pitch clarity | 9 | 6 | 7 | 7 | 7 |
| **Win probability overall** | **8** | **4** | **5** | **2** | **5** |

### A. Kaan: justifications
- Originality 7: the trick exists (lablab Machine Sound Monitor, MachineEar, DCASE) but not as a phone-only MSME product with vernacular explanations; unlikely to collide in this queue.
- Demo wow 9: paper strip on a fan blade, red flag and a spectrum diff in seconds, is cause and effect any judge understands without narration.
- Judge resonance 8: Robo OI (robotics) and the railway engineer live with condition monitoring; founders like "replaces a Rs 10k sensor with the phone you own".
- Sponsor stacking 6: clean Featherless fit (LLM explains DSP numbers in Odia/Hindi); Fueler proof-of-work by publishing; no hiring-product fit.
- Storytelling 9: one sentence ("record it healthy once, it tells you when it starts sounding wrong") plus one visual.
- Win 8: best combination of novelty-in-room, visible proof and founder-friendly business.
- **Biggest way to lose:** the video looks staged or trivial ("you just detected a louder fan"). Judges must see that it catches a change at the same loudness: show a level-matched check, the 1x/2x running-frequency harmonics, a second machine (mixer, pump, bike engine idle) and a false-alarm test (talking in the room does not trigger it). Without that it reads as a volume meter.

### B. ProofTrail: justifications
- Originality 3: DevContext.AI, NxtDevs, GitReady, Sigil, TrustMyGit, HackVerify all cover it.
- Demo wow 6: a commit timeline and a generated viva are clear but static; nothing physical happens.
- Judge resonance 5: founders hire, so they get it, but it lands as a dev tool, and a hackathon panel may hear "tool to catch people like you".
- Sponsor stacking 8: strongest fit for Fueler, Livefolio, ResumeFit plus Featherless.
- Storytelling 6: clear problem, but the "why now" (AI-generated portfolios) is a story every hiring-AI team tells.
- Win 4: sponsor prizes possible, top 3 unlikely.
- **Biggest way to lose:** a judge has seen DevContext.AI-style projects and files it as "another AI interview generator".

### C. AuditLens: justifications
- Originality 6: the worksite-photo-reuse framing is fresh, the category (image fraud/deepfake) is saturated.
- Demo wow 6: a map with the same photo pinned at three villages is strong, but it runs on staged data.
- Judge resonance 5: founders are wary of B2G sales cycles and of a demo that cannot touch real data.
- Sponsor stacking 4: Featherless only (auditor summary).
- Storytelling 7: "the same toilet photo paid for three toilets" is a sharp hook.
- Win 5: good runner-up material if executed cleanly.
- **Biggest way to lose:** synthetic dataset; judges ask "has this ever touched a real MGNREGA export?" and the answer is no, so it looks like a deepfake detector with a map.

### D. Bunakar: justifications
- Originality 2: Dharohar (Odisha, government-awarded), NHDC QR pilot, Kosha, and AI idea lists.
- Demo wow 4: QR scan is mundane; the printed vs woven CV check will not be reliable in 36 h.
- Judge resonance 4: none of these judges is in textiles or retail provenance.
- Sponsor stacking 3: weak Featherless angle only.
- Storytelling 7: emotional, local, easy to tell.
- Win 2.
- **Biggest way to lose:** a judge or organiser points out Dharohar already won Odisha government money for the same thing.

## Wildcard: RailPulse, every passenger's phone is a track inspector
- Problem: Indian Railways inspects track with periodic recording cars and manual patrols; between
  runs, developing track irregularities (dips, loose joints, lateral kicks) go unseen. Passengers
  already feel them, and every passenger carries an accelerometer and GPS.
- Insight: research (TU Delft, Birmingham "RideComfort") shows the standard deviation of a phone's
  vertical acceleration on an in-service train correlates with a track quality index. Nobody needs
  a calibrated phone if you aggregate many rides per track segment and look for a segment whose ride
  gets worse over time (the same "drift from its own baseline" idea, at network scale).
- Flow: PWA logs accelerometer + GPS during a journey (no account), snaps to the rail line, computes
  per-100 m ride-roughness and jolt events, uploads summaries. A map shows segments trending worse,
  with a confidence count of independent rides. LLM (Featherless) writes a per-section bulletin for a
  permanent-way engineer: "km 312.4-312.9, 14 rides, jolt rate up 3x in 10 days, lateral".
- Demo: replay a real recorded trip (record one on a local train or a bus before hacking, data
  collection is allowed pre-event) plus a live bit: phone on a trolley/office chair rolled over a
  cable on the floor, the "track" segment lights red.
- Business: B2G (zonal railways) is slow, but metro operators, private freight sidings, and
  ride-quality reporting for premium trains (Vande Bharat) are buyers; consumer side is free.
- Originality check: academic work exists (https://repository.tudelft.nl/record/uuid:a2e7521e-c853-455e-b607-3230bee7e10e , https://dx.doi.org/10.3389/fbuil.2017.00003); I found no Devfolio/Devpost/GitHub hackathon entry.

Scores and justifications:
- Originality 8: research-only so far; no AI assistant lists this for "Odisha + real-world problem".
- Demo wow 5: the live part is a simulation; the real proof is a recorded trip on a map, which is less visceral than Kaan's fan.
- Judge resonance 7: the BNSF railway engineer will engage deeply; founders may question the B2G buyer.
- Sponsor stacking 5: Featherless bulletin; Fueler publish.
- Storytelling 7: strong hook in Odisha (rail-safety is front of mind since Balasore 2023), but must not imply it would have prevented a signalling failure.
- Win 5.
- **Biggest way to lose:** no real train data in the video, so judges see a map of fake red lines.

## Pick: A. Kaan
Reasons:
1. Highest "different from the queue" score that still has a fully working demo in 36 h; the closest
   prior art is off-platform (lablab, maker boards), not on Devfolio.
2. Its wow is physical and survives a screen recording, which matters in an online event.
3. Founder lens is clean: phone replaces a Rs 10k sensor, near-zero marginal cost per check (on-device
   DSP, one LLM call), sellers already exist (pump dealers and service centres selling AMCs).
4. Featherless fits naturally and honestly (numbers from DSP, words from the open model).

How to make it win (not just place):
- Video structure: 10 s hook (a burnt pump motor photo plus repair bill), 60 s single-take demo
  (enroll fan, tape paper, flag, spectrum diff, Odia explanation), 20 s second machine, 20 s
  false-alarm test, 30 s business and per-check cost, 10 s close.
- Prove it is not a loudness meter: normalise loudness on screen and say so.
- Ground the science in one slide citing DCASE "normal-only training" so the AI-researcher judge
  sees you know the field.
- Stack Fueler: publish the build log as a proof-of-work on Fueler regardless of concept.
- Keep ProofTrail out; do not split the team across two concepts.
