# HackOdisha 6.0: Business Analyst evaluation of concepts A-D plus a wildcard

Date: 2026-12-11. Method: web search per concept, India first. Every number below carries a source URL.
Items marked (UNVERIFIED) come from vendor blogs or unofficial pages. Items marked (MY ESTIMATE) are my own arithmetic, not sourced.
Judges are founder-heavy (hackathon-brief.md), so "who pays and does it scale" is weighted in the commentary.

## Score table (10 = best; Market risk 10 = lowest risk)

| Concept | Market size | Pain evidence | Willingness to pay | Whitespace | Market risk | Scalability | Total /60 |
|---|---|---|---|---|---|---|---|
| A. Kaan (phone-audio machine health) | 6 | 7 | 4 | 6 | 5 | 7 | 35 |
| B. ProofTrail (verify authorship of projects) | 6 | 7 | 6 | 4 | 5 | 8 | 36 |
| C. AuditLens (recycled proof photos) | 5 | 8 | 3 | 6 | 3 | 6 | 31 |
| D. Bunakar (handloom authenticity) | 4 | 7 | 2 | 4 | 3 | 4 | 24 |
| W. Bidwatch (wildcard: tender collusion screening) | 6 | 7 | 5 | 7 | 4 | 6 | 35 |

Business-only ranking: B (36), A and W (35), C (31), D (24). Business score is not the whole decision: A has by far the best live demo; B is the most sellable but crowded.

---

## A. Kaan: smartphone-audio baseline drift for motors, pumps, mills

### 1. Market
- Who has the pain: small factories, flour mills, workshops, and farmers with irrigation pumps. They cannot justify Rs 15,000-50,000 per wireless sensor (Indian marketplace listings range Rs 1,799-35,000 per piece; Zbotic guide says commercial ones are Rs 15,000-50,000 and a DIY ADXL355 build is about Rs 1,500-2,000 per point). https://zbotic.in/?p=598194 and https://m.indiamart.com/impcat/wireless-vibration-sensor.html
- Reachable segment (SAM, rough):
  - Udyam registrations passed 8.7 crore by June 2026 (all sectors, includes micro units that have no motors). https://pib.gov.in/PressReleasePage.aspx?PRID=2278107
  - MSMEs produce about 35.4% of manufacturing output and about 31.1% of GDP. https://www.ibef.org/uploads/industry/Infrographics/large/MSME-Infographic-August-2026.pdf
  - Irrigation pumps: about 21 million electric and 9 million diesel (IEA 2022 via Frontiers); other sources say about 3 crore total or 16.8 million (parliamentary answer, year unconfirmed). https://www.frontiersin.org/journals/environmental-science/articles/10.3389/fenvs.2024.1398822/full and https://eparlib.nic.in/bitstream/123456789/640531/1/140196.pdf
  - Top-down market: India predictive maintenance is about USD 592-614 million (2025/26) per two research houses, with CAGR 16.6% vs 30.8%. They disagree by 2x, so treat as order of magnitude only. https://www.marketsandmarkets.com/Market-Reports/geography/operational-predictive-maintenance-market/India and https://www.psmarketresearch.com/market-analysis/india-predictive-maintenance-market-report
  - (MY ESTIMATE) Bottom-up: say 1 million motor-heavy small units and pump-dealer-served farms reachable, 3 machines each, at Rs 1,200 per machine per year = Rs 3,600 crore theoretical SAM at 100% penetration. A realistic first-5-year capture of 1-2% is Rs 36-72 crore. Real, but not huge.
- Pain evidence: CII reportedly finds unplanned downtime causes about 25% of productivity loss in Indian manufacturing (secondary source, UNVERIFIED). https://www.tribuneindia.com/news/business/ai-based-predictive-maintenance-can-unlock-1-gdp-opportunity-for-india-industry-leaders/amp/?utm=relatedarticles A single Telangana report puts a burnt pump motor repair at Rs 3,000-5,000, mostly due to low voltage and power cuts. https://www.deccanchronicle.com/amp/southern-states/telangana/burning-of-farm-pumps-as-additional-burden-on-farmers-in-karimnagar-1994228 An industry expert quoted in coverage says cost has been a barrier to condition monitoring for SMEs. https://tatatelebusiness.com/articles/predictive-maintenance-reducing-downtime-manufacturing/
- Caveat: no national burnout-rate or annual repair spend figure found. The pain is plausible and widely felt, but not quantified for the tiny-owner segment.

### 2. Who pays, how much
- Farmers and single-shop owners: pay almost nothing. A Rs 3,000-5,000 repair is painful but a recurring app fee is not a habit for them.
- Better buyers: pump and motor dealers, service centres and rewinding shops (they sell AMC contracts and gain repeat visits), small factories with 10+ motors, and cold storage / rice and flour mills.
- Pricing model that fits: free for 1-2 machines; Rs 99-199 per machine per month for factories; Rs 2,000-5,000 per month for a dealer white-label with 50-200 machines. Benchmark: the cheapest published subscription I found is USD 84 per sensor per year on top of a USD 794 sensor (Australian marketplace, shows the model only). https://marketplace.safetyculture.com/au/product/industrial-vibration-sensor-plus-subscription
- Unit economics (MY ESTIMATE): DSP on device is free; one LLM call per check at roughly Rs 0.05-0.5; 52 checks per machine per year is under Rs 30 per machine per year. Revenue Rs 1,200 per machine per year gives about 95% gross margin before support. The real cost is support and onboarding, not compute.

### 3. Competition
- Augury (sensor plugs into a smartphone, US/Israel, enterprise): https://techcrunch.com/2017/01/29/the-sound-of-impending-failure/
- Asquared IoT, Bengaluru, sound analytics (Equilips device): https://archive.factordaily.com/asquared-iot-sound-analytics-ai/
- Petasense, Bengaluru/San Jose, vibration sensors: https://yourstory.com/2018/02/bengaluru-iotplayer-petasense
- ABB / Cochl machine listening: https://www.abb.com/global/en/company/innovation/news/ai-based-machine-listening
- Academic prototype, IIT Kanpur: smartphone recordings to separate healthy and faulty compressor states. https://manuscript.isc.ac/inventory/49/265162.htm
- Hardware-light Indian listings from sensor vendors: all need a physical sensor (links above).
- Gap: nobody I found sells a zero-hardware, per-machine-baseline app to micro-owners, in Hindi/Odia, through dealers. The gap is real but also means the segment is hard to monetize, and a funded player could copy the software quickly. Status of Asquared and Petasense in 2026 is unverified (articles are 2017-2019).

### 4. Market risk and scalability
- Adoption: owners must remember a weekly 20 s check. Dealer-led distribution mitigates this. Medium risk.
- Sales cycle: short for dealers and small factories (days to weeks), no tender process.
- Regulatory/legal: low. The "not a certified diagnosis" disclaimer is correct. Liability if a missed fault causes loss is a trust risk, not a licensing one.
- Trust risk: false alarms kill retention quickly; a phone mic is a weak sensor. One vendor (ABB) reports vibration-only approaches failed some customers, which is a reminder that single-modality claims get tested. https://www.abb.com/global/en/company/innovation/news/ai-based-machine-listening
- Technical scalability: on-device, offline-capable, cheap. Noise robustness and phone-to-phone microphone variance are the hard parts.
- Ops scalability: long-tail customer support and dealer onboarding.

Scores: Market 6 (large machine base, small ticket), Pain 7 (real, but unquantified for this segment), WTP 4 (end users pay little, dealers might), Whitespace 6 (zero-hardware micro-segment is open, tech is not defensible), Market risk 5 (accuracy and retention risk, no regulatory or tender risk), Scalability 7 (near-zero marginal cost, support is the limiter).

---

## B. ProofTrail: authorship timeline plus code-grounded viva for GitHub projects

### 1. Market
- Who has the pain: tech recruiters, campus placement cells, bootcamps, freelance marketplaces, hackathon organizers and incubators screening portfolios.
- Evidence of pain (2026 content is mostly blogs, so treat counts as UNVERIFIED): reporters describe building a full GitHub portfolio with repos and commits without writing code; advice for recruiters has moved to "verify the work, not detect AI". https://analyticsindiamag.com/ai-features/are-developers-faking-it-on-github-using-ai-coding-tools and https://slategit.com/blog/ai-generated-github-projects-recruiters-suspicious-2026 and https://fueler.io/blog/how-to-tell-if-a-portfolio-was-made-with-ai
- One 2026 comparison cites 38.5% of candidates flagged for AI-assisted cheating, 48% in software engineering (Fabric, original not verified). https://resources.rework.com/de/tools/recruiting-ats/best-hackerrank-alternatives Indian campus recruiters are deploying AI proctoring against GenAI cheating and proxy candidates. https://www.newsbytesapp.com/news/business/firms-deploy-ai-proctoring-in-india-to-curb-campus-cheating/tldr
- Size: an unofficial competitor analysis puts developer assessment at USD 2-3 billion globally, HackerRank about 40% and CodeSignal 15-20% share (UNVERIFIED). https://deepaksood619.github.io/education/competitors/technical-hiring-assessment-market The same page puts HackerEarth at 40-50% of India. A wedge of "project-claim verification" is a small slice of that, perhaps 5-10% (MY ESTIMATE), so USD 100-300 million global.

### 2. Who pays, how much
- Buyers: mid-size tech employers and IT services firms with high-volume fresher hiring, staffing agencies, campus placement cells, bootcamps, hackathon organizers (which tie to the current event).
- Price anchors: HackerRank/CodeSignal about USD 100-300 per seat per year or USD 50-100 per assessment (UNVERIFIED); CodeSignal entry plan USD 79/month; HackerEarth India enterprise Rs 2-10 lakh per year (UNVERIFIED). https://deepaksood619.github.io/ideas/competitors/hackerearth-analysis and https://www.capterra.in/software/143549/hackerrank
- Workable pricing: Rs 150-400 per verified candidate, or Rs 25,000-1,00,000 per month for staffing agencies (MY ESTIMATE).
- Unit economics (MY ESTIMATE): GitHub API (free with token) plus 6-8 LLM calls for questions and scoring is about Rs 2-10 per candidate. Revenue per candidate Rs 150+ gives 90%+ gross margin.

### 3. Competition
- HackerRank, CodeSignal, HackerEarth (assessments and proctoring): https://www.hackerearth.com/blog/10-best-technical-screening-services-to-evaluate-developer-skills-in-2026
- Interview-integrity and live coding tools (Karat and a long tail of AI interviewer startups; not individually verified in my search).
- GitHub-authenticity content and tooling: Slategit (blog and signals on vibe-coded repos): https://slategit.com/blog/vibe-coding-era-github-authenticity-signals
- Portfolio and proof-of-work platforms: Fueler (a hackathon sponsor, so a sponsor-fit upside and a "they may think they own this" risk): https://fueler.io/blog/how-to-tell-if-a-portfolio-was-made-with-ai
- Gap: assessments test generic skill, not "did this person build the repo they put on the resume". The code-grounded viva is a clear wedge. But it is a feature, not a company: incumbents can add it in a quarter, and GitHub itself could.

### 4. Market risk and scalability
- Adoption: recruiters already use a fixed toolchain (ATS plus assessment vendor); a standalone tool has to plug in. Medium.
- Sales cycle: self-serve per-candidate pricing makes it short. Enterprise is 2-6 months.
- Regulatory: India's DPDP Rules apply obligations to data fiduciaries on an 18-month phase (about May 2027 per one source; sources disagree). Recruiters must keep to notice, purpose and minimization; whether public GitHub data is exempt is unresolved in the sources I found. https://pib.gov.in/PressReleasePage.aspx?PRID=2190655 and https://www.cyrilshroff.com/wp-content/uploads/2025/04/India-Employment-DataGuidance-Note.pdf Get candidate consent in-flow to be safe.
- Trust/legal risk: false accusation of a candidate (defamation, hiring bias). Must output evidence and questions, never a "fake" verdict. Also gameable: a candidate can use an LLM to answer the viva, so proctoring or live mode is needed to be credible.
- Technical scalability: easy (stateless, cheap). GitHub rate limits solved with a token or OAuth.

Scores: Market 6 (assessment market is large, this is a wedge), Pain 7 (widely discussed in 2026, hard stats missing), WTP 6 (clear per-seat and per-assessment pricing precedent), Whitespace 4 (crowded category and incumbents can copy), Market risk 5 (consent, false-accusation and gaming risks, but short sales cycle), Scalability 8 (cheap, stateless).

---

## C. AuditLens: recycled or fake proof photos in public works and CSR

### 1. Market
- Who has the pain: social audit units, rural development departments, CAG-style auditors, CSR teams, NGOs, and infra contractors verifying sub-contractor proof.
- Evidence the pain is real and current: the Rural Development Ministry itself flagged unrelated photos, pre-captured images instead of live ones, identical worker photos across several muster rolls, and attendance marked outside the 50 m geo-fence for MGNREGS NMMS. A July 2025 Centre directive ordered four levels of physical verification. https://www.downtoearth.org.in/governance/rural-ministry-backtracks-on-digital-first-attendance-system-for-mgnregs-workers-after-misuse-and-manipulation-instances and https://www.business-standard.com/politics/first-announce-second-think-congress-slams-govt-over-problems-in-nmms-app-125071700199_1.html and https://thewire.in/labour/nmms-didnt-end-corruption-in-mgnrega-it-changed-its-shape-and-locked-workers-out
- A government audit found fake or inactive job cards, poor-quality and incomplete assets. https://saiindia.gov.in/uploads/media/Data-led-Hybrid-Audit-on-the-execution-of-works-under-Mahatma-Gandhi-National-Rural-Employment-Guarantee-Scheme-MGNREGS-Inspection-Report-06a829769b620a6-26643306.pdf
- Size: CSR spend is Rs 40,794 crore in FY25 (Sattva), with 1,521 NSE-listed companies spending (98%). https://theprint.in/ani-press-releases/indias-csr-spending-reaches-rs-40794-crore-in-fy25-funding-remains-unevenly-distributed-against-need-sattva-consulting-report/3081507/ and https://indiacsr.in/nse-listed-companies-csr-spending-surges-2024-25/ Impact assessment spend is a small percentage of that (MY ESTIMATE under 1%, so under Rs 400 crore) and mostly goes to consulting firms that visit sites.
- Related, bigger, adjacent market: image forensics for insurance claims is funded (Veridox raised USD 6.5M seed). https://thenextweb.com/news/veridox-6-5m-seed-ai-insurance-fraud This suggests the tech has paying buyers, just not the B2G buyer.

### 2. Who pays, how much
- Social audit units are chronically underfunded: eight states received under half the funds due in 2020-21 and nine in 2021-22; Jharkhand, Nagaland, Tamil Nadu, Telangana and Karnataka had to borrow from their own state governments. https://www.inkl.com/news/inordinate-delays-in-disbursal-of-mandated-central-funds-for-mgnrega-social-audits Misappropriation flagged in 2023-24 was Rs 27.5 crore, with low recovery. https://www.inkl.com/news/abysmally-low-recovery-rates-in-mgnrega-corruption-cases-flagged-by-auditors
- Realistic payers: CSR foundations and implementing partners (pay per project verification, say Rs 500-2,000 per audited project or Rs 50,000-3,00,000 per year per foundation, MY ESTIMATE), large infra contractors, and insurers (different product). Government will pilot for free and pay in 12-24 months, if at all.
- Unit economics (MY ESTIMATE): perceptual hashing and EXIF checks cost almost nothing; AI-generated image detection and LLM summaries are about Rs 1-5 per flagged claim. Margin is high; the issue is revenue, not cost.

### 3. Competition
- Insurance and enterprise image forensics: Veridox (https://thenextweb.com/news/veridox-6-5m-seed-ai-insurance-fraud), Attestiv (https://insurity.com/attestiv), OpenOrigins (https://finance.yahoo.com/sectors/technology/articles/openorigins-powers-image-provenance-checks-085713218.html), Verisk (https://www.verisk.com/blog/how-data-sharing-and-digital-media-forensics-are-reshaping-fraud-detection/), Indian players Artivatic and Consint.AI (https://inc42.com/?p=567394).
- In-house: the government already has NMMS plus geotagging and is adding manual verification layers (links above). A state NIC or CAG team could build duplicate-photo detection internally.
- Gap: I found no product aimed at public-works and CSR proof photo audits for NGOs and social auditors. The whitespace is real because the buyer is hard, not because it is undiscovered.

### 4. Market risk and scalability
- Adoption: auditors have workflow and political constraints; flags can embarrass officials. High.
- Sales cycle: B2G is long and often tender-based; CSR is easier but fragmented.
- Regulatory/legal: defamation exposure if "fake" is implied; data access to real photos is gated (NMMS images are not freely downloadable to my knowledge, UNVERIFIED). Output must be "flags for human review" only.
- Trust: the false-positive burden on poor workers (a photo reused because only one camera phone exists in a village) is a real ethical risk.
- Technical: pHash and EXIF are trivial and reliable; AI-generated detection is unreliable and will be questioned. Scale to millions of photos is cheap.

Scores: Market 5 (large public spend, tiny audit budgets), Pain 8 (the government has publicly admitted the problem), WTP 3 (underfunded SAUs, slow B2G), Whitespace 6 (open for public works, crowded for insurance), Market risk 3 (B2G cycle, data access, defamation), Scalability 6 (tech scales, sales and data access do not).

---

## D. Bunakar: handloom vs powerloom authenticity with QR provenance

### 1. Market
- Who has the pain: handloom weavers and cooperatives, state handloom corporations, GI-tag holders, and premium buyers (diaspora, gifting, boutiques).
- Size: 31.45 lakh handloom households and 35.22 lakh weavers and allied workers nationally (4th Census 2019-20); Odisha has over 68,000 households and 1.25 lakh weavers; Odisha handloom sales were about Rs 1,544 crore over 5 years (Rs 205 crore in 2021-22 to Rs 393 crore in 2024-25); national handloom exports about Rs 1,330-1,359 crore in FY26. https://static.pib.gov.in/WriteReadData/specificdocs/documents/2026/aug/doc202686945201.pdf and https://rsdebate.nic.in/bitstream/123456789/751711/1/PQ_266_06122024_S130_p71_p74.pdf and https://ommcomnews.com/odisha-news/rs-1544-crore-handloom-sales-in-odisha-in-last-5-years-minister/
- (MY ESTIMATE) Realistic revenue pool for a verification layer is 1-2% of Odisha's annual handloom sales, i.e. about Rs 4-8 crore per year. A tiny market for a venture business.
- Pain evidence: Tata Trusts says handloom has a trust deficit from power-loom knockoffs sold as handmade, with a 50-100% price gap between genuine and fake. https://horizons.tatatrusts.org/2026/august/tata-trusts-horizons-advantage-artisans.html Weavers in Bagalkot say most Ilkal sarees in the market are no longer handloom. https://thebetterindia.com/69817/handlooms-and-handicrafts-in-india/ Al Jazeera (Oct 2026) reports on AI-enabled mass production and traditional textile ownership. https://aljazeera.com/features/2026/10/21/who-owns-indias-textile-traditions-in-age-of-ai-enabled-mass-production Advocacy groups allege screen-printed ikat imitations of Sambalpuri (UNVERIFIED).

### 2. Who pays, how much
- Weavers are the least able to pay. Buyers are one-off and have no repeat relationship with the tool.
- Plausible payers: state handloom boards and cooperatives (Odisha Handloom, Sambalpuri cooperatives) as a grant or tender, Tata Trusts or CSR foundations as sponsors, and marketplaces (Okhai, Jaypore-type sellers, boutiques) at Rs 10-50 per tag.
- Unit economics (MY ESTIMATE): QR tag printing plus hosting about Rs 2-5 per saree; verification calls are cheap; field onboarding of weavers is the real cost (Rs 200-500 per weaver). At Rs 10-20 per saree and 20-50 sarees per weaver per year the revenue per weaver is Rs 200-1,000 per year, so payback is slow without grant money.

### 3. Competition
- Antaran (Tata Trusts-backed, IoT-based QR loom tracking pilot). https://horizons.tatatrusts.org/2026/august/tata-trusts-horizons-advantage-artisans.html
- Government plan to register weavers, fit looms with sensors that convert weave patterns to digital data and issue QR tags (per Al Jazeera, above).
- GI tags and Handloom Mark, which are often weakly enforced. https://www.teriin.org/opinion/restore-glory-banarasi-sari and https://www.outlooktraveller.com/experiences/heritage/national-handloom-day-2026-the-weaves-india-is-losing
- Gap: a buyer-side "printed vs woven" photo check exists nowhere that I found, but the supply-side provenance is being built by better-funded and better-connected actors.

### 4. Market risk and scalability
- Adoption: weaver onboarding and digital literacy; buyers rarely scan.
- Regulatory/legal: certifying authenticity is a claim with liability; GI and Handloom Mark are legal marks. A false "verified" can sink the brand and harm weavers.
- Technical risk: an unproven CV authenticity signal. A photo-based woven vs printed classifier will need a labelled dataset and will degrade on phone photos; it is the central weakness for a 36-hour build.
- Scalability: field ops, per-region customization; low technical leverage.

Scores: Market 4 (about Rs 400 crore per year in Odisha, tiny verification pool), Pain 7 (documented trust deficit and price gap), WTP 2 (weavers poor, buyers one-off, grant-dependent), Whitespace 4 (Antaran, government sensors, GI and Handloom Mark already in motion), Market risk 3 (liability, unproven CV, institutional competitors), Scalability 4 (field-ops heavy, thin revenue per weaver).

---

## W. Wildcard: Bidwatch, screening public tenders for collusion

### Idea
Take public tender and award data (railways, state PWDs, GeM bids) and flag bid-rigging patterns that CCI and the OECD define: cover bids, rotation of winners, near-identical bid prices, shared addresses, directors or phone numbers across "competing" bidders, suspicious gaps between winning and second bid. Output is a case-file-style evidence pack for a human, not a verdict.

Why this is not an AI-assistant default: it is a competition-law screening tool for procurement, a niche most hackathon pitches never touch, and the buyers are law firms, vigilance units and corporate procurement, not citizens.

### 1. Market
- Public procurement is about 15-22% of GDP (estimates vary: PIB about 20-22%, ICAI 15-20%). https://static.pib.gov.in/WriteReadData/specificdocs/documents/2023/apr/doc2023427188401.pdf and https://cajournal.icai.org/article-details/gem-and-msmes-catalysing-indias-growth-engine-through-digital-public-procurement
- GeM alone has Rs 18.4 lakh crore (USD 197.72 billion) cumulative GMV, with Rs 5 lakh crore in FY26. https://www.angelone.in/news/economy/gem-achieves-18-4-lakh-crore-gmv-crosses-5-lakh-crore-in-fy26-driven-by-mse-growth and https://www.ibef.org/news/government-e-marketplace-gem-achieves-rs-18-4-lakh-crore-us-197-72-billion-gmv-emerges-as-key-digital-public-procurement-platform
- Evidence of current pain: CCI is actively prosecuting. Examples: HP India and 16 resellers over Delhi GeM tenders 2017-2020; Rs 205.73 crore penalty on seven cement companies for a Haryana tender; repeated railways cases. https://www.azbpartners.com/bank/cci-finds-hp-india-and-16-resellers-guilty-of-bid-rigging-in-government-tenders-for-supplies-products/ and https://pymnts.com/cpi-posts/india-cci-imposes-penalties-on-seven-cement-companies-for-bid-rigging and https://www.lkslaw.com/insights/articles/bid-rigging-in-public-procurement-an-indian-perspective
- Global precedent: Chile's ChileCompra computed red flags for roughly 1.2 million tenders since 2014; the UK CMA published a free screening tool. https://www.open-contracting.org/2019/06/06/red-flags-in-chile/ and https://competitionandmarkets.blog.gov.uk/2017/12/18/worried-about-bid-rigging-in-the-public-sector-help-is-at-hand/
- SAM (MY ESTIMATE): even a 0.1% leakage on one year of GeM-scale spend is about Rs 500 crore, so a screening tool priced at a tiny fraction of that is viable. Direct revenue pool: state vigilance bureaus, about 30 state procurement bodies, large PSUs, top 200 corporate procurement teams, competition-law firms, and contractors alleging they were shut out.

### 2. Who pays, how much
- Competition-law firms and corporate compliance teams: Rs 2-10 lakh per year per seat or per matter; PSUs and state vigilance: Rs 10-50 lakh per year under a tender (slow). Contractors who lost bids: Rs 25,000-1,00,000 per evidence pack.
- Cost to serve (MY ESTIMATE): mostly data ingestion and analytics, with LLM summaries at about Rs 5-20 per flagged tender. Per-customer revenue is high, so margin is good, but the number of customers is small.

### 3. Competition
- Open-source: Cardinal (Open Contracting Partnership) computes 10 red-flag indicators from OCDS-format data, including identical bid prices and unusual winner gaps. https://www.open-contracting.org/2024/06/12/cardinal-an-open-source-library-to-calculate-public-procurement-red-flags/ Limitation: needs OCDS data, which Indian portals do not publish to my knowledge (UNVERIFIED), so the data-extraction layer is the moat.
- UK CMA screening tool (UK data only). Link above.
- India: my searches found no Indian commercial product doing bid-collusion screening on public tender data (negative result, UNVERIFIED; a deeper Tracxn search would confirm). CCI itself runs in-house analysis.

### 4. Market risk and scalability
- Adoption: law firms and corporate compliance are sophisticated buyers; PSUs are slow.
- Regulatory/legal: patterns are not proof. A 2026 ruling notes suspicious bidding patterns or higher prices without evidence of an agreement are insufficient. https://future.indiankanoon.org/doc/192673309/ Output must be framed as screening for investigation. Also defamation risk when naming firms.
- Data access: tender portals are inconsistent (captchas, PDFs, per-state formats). This is the largest technical and ops risk, and it limits what can be built in 36 hours (use CCI order text and a handful of public award pages or synthetic data for the demo).
- Scalability: analytics scale well; the per-state data pipelines do not.

Scores: Market 6 (huge spend, narrow paying buyer set), Pain 7 (active CCI enforcement and big penalties), WTP 5 (law firms and corporates plausible, government slow), Whitespace 7 (no Indian product found, global open-source analogs exist), Market risk 4 (data access, evidentiary standard, defamation), Scalability 6 (analytics cheap, per-state scraping costly).

---

## Top insights for the decision

1. Willingness to pay separates the concepts more than pain does. Pain is documented for A, C, D and B, but only B (per-assessment, per-seat precedent) and W (law firms and corporates) have a payer who already buys similar software at a known price. C and D rely on grants and slow public buyers.
2. A is the best demo and cleanest unit economics (about 95% gross margin, near-zero compute), but its pitch must name a payer. Lead with pump and motor dealers and rewinding shops selling AMCs, not farmers. A founder-heavy panel will ask "who pays", and "farmers" is the weak answer.
3. B has the strongest revenue story but the weakest defensibility; incumbents (HackerRank, HackerEarth, CodeSignal) and Fueler could add it. C and D are the riskiest as businesses: C is gated by B2G sales cycles and data access, D by a tiny revenue pool (about Rs 4-8 crore per year at best in Odisha) and by Antaran and government programs already moving in. The wildcard Bidwatch has the best whitespace but its data pipeline is the hardest to build in 36 hours.

## Caveats
- Several figures are from vendor blogs or unofficial pages and are flagged UNVERIFIED. Market-size reports disagree by about 2x.
- All "MY ESTIMATE" figures are unvalidated arithmetic for ranking only. Check them before putting them on a slide.
- I did not verify current status of Asquared or Petasense, or Truepic and Sensity pricing.
- Search results carried some mismatched publication dates, so check original articles before citing in a pitch.
