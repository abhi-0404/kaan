// Shared with tests/proxy/kaan_score.py. Change both together.
export const FRAME = 2048;
export const HOP = 1024;
export const N_BANDS = 64;
export const F_MIN = 100;
export const F_MAX = 16000;
export const SIGMA_FLOOR_DB = 0.5;
export const ENV_LO = 1000;
export const ENV_HI = 4000;
export const ENV_RATE = 200;
export const MOD_LO = 2;
export const MOD_HI = 60;
export const MOD_SEG = 512;
export const MOD_SMOOTH = 3;
export const MOD_ALLOW_DB = 7; // rises below this are treated as noise
export const MOD_WEIGHT = 0.1;
/** A modulation rise this large is reported as a rhythmic wobble. */
export const MOD_NOTE_DB = 10;
export const EPS = 1e-12;
/** Bump when any scoring constant changes: older fingerprints must be re-enrolled. */
export const FP_VERSION = 2;

// Verdict thresholds, as multiples of the machine's own half-split noise floor.
// Set from the DCASE proxy (tests/audit-log.md) and the spike protocol's 2x rule.
export const WATCH_X = 1.5;
export const CHECK_X = 2.0;

export const ENROL_SECONDS = 20;
export const CHECK_SECONDS = 10;
