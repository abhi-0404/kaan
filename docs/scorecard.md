# Concept scorecard (3 independent judges, 2026-12-11)

Detail: research/eval-business.md, research/eval-hackathon.md, research/eval-technical.md

Each panel is normalised to 0-10 (average of its criteria). Weights: hackathon win 40%, business 30%,
technical 30% (winning is the goal; business and buildability decide whether we can win).

| Concept | Business (0-10) | Hackathon win (0-10) | Technical (0-10) | Weighted |
|---|---|---|---|---|
| A Kaan (machine sound health) | 5.8 | 7.8 | 8.2 | **7.3** |
| B ProofTrail (verify project authorship) | 6.0 | 5.3 | 7.6 | 6.2 |
| C AuditLens (fake proof photos) | 5.2 | 5.5 | 7.4 | 6.0 |
| D Bunakar (handloom authenticity) | 4.0 | 3.7 | 4.2 | 3.9 |

Wildcards (each scored by one judge only, so not ranked against the four above):
- Bidwatch (bid-rigging patterns in public tenders): business 5.8
- RailPulse (crowd phone accelerometers flag degrading rail track): hackathon originality 8, win 5
- DarCheck (panchayat works estimates vs Odisha Schedule of Rates): technical 7.0

## Key evidence
- Kaan: closest prior art is hardware builds (lablab Machine Sound Monitor, MachineEar, DFRobot);
  no phone-only MSME product found. Industrial rivals (Augury, Petasense) need sensors.
  ~95% gross margin, near-zero compute. Weak spot: willingness to pay (4/10), fixed by selling to pump
  dealers, motor rewinding shops and small factories that sell AMC contracts.
- ProofTrail: crowded (DevContext.AI, GitReady, TrustMyGit, HackVerify); incumbents could copy fast.
- AuditLens: a near-identical Devfolio idea exists; slow B2G sales.
- Bunakar: Dharohar (Cuttack student) already does QR handloom authenticity and won Rs 5 lakh from the
  Odisha government in Jan 2026; no fabric dataset. Eliminated.

## Kaan go/no-go gate (hours 0-3 of the build)
Record 5 healthy and 5 faulted takes; go only if the faulted score is at least 2x the worst healthy score.
Fallbacks: phone resting on the machine base; accelerometer for imbalance wobble; WAV upload with
pre-recorded clips. If the gate fails, switch to C AuditLens.
