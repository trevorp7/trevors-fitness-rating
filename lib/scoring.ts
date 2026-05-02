import {
  MODALITIES,
  MOVEMENTS,
  movementById,
  modalitiesOf,
} from "./movements";
import type {
  Entry,
  ModalityScore,
  MovementDef,
  Profile,
  RatingResult,
  Sex,
} from "./types";

/**
 * Abramowitz–Stegun approximation of the standard-normal upper-tail Q(|z|),
 * converted to the CDF P(Z <= z). Accurate to ~7e-8.
 */
export function normalCdf(z: number): number {
  const az = Math.abs(z);
  const t = 1 / (1 + 0.2316419 * az);
  const d = 0.3989423 * Math.exp((-az * az) / 2);
  const q =
    d *
    t *
    (0.3193815 +
      t *
        (-0.3565638 +
          t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return z >= 0 ? 1 - q : q;
}

/**
 * Beasley–Springer–Moro inverse CDF approximation. Returns z such that
 * P(Z <= z) = p, for 0 < p < 1. Accurate enough for plotting.
 */
export function inverseNormal(p: number): number {
  const a = [-3.969683028665376e1, 2.209460984245205e2, -2.759285104469687e2, 1.38357751867269e2, -3.066479806614716e1, 2.506628277459239];
  const b = [-5.447609879822406e1, 1.615858368580409e2, -1.556989798598866e2, 6.680131188771972e1, -1.328068155288572e1];
  const c = [-7.784894002430293e-3, -3.223964580411365e-1, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
  const d = [7.784695709041462e-3, 3.224671290700398e-1, 2.445134137142996, 3.754408661907416];
  const pLow = 0.02425, pHigh = 1 - pLow;
  let q: number, r: number;
  if (p < pLow) {
    q = Math.sqrt(-2 * Math.log(p));
    return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
      ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  } else if (p <= pHigh) {
    q = p - 0.5; r = q * q;
    return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q /
      (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
  } else {
    q = Math.sqrt(-2 * Math.log(1 - p));
    return -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
      ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  }
}

function ageScalar(age: number): number {
  if (age <= 24) return 1.04;
  if (age <= 29) return 1.02;
  if (age <= 34) return 1.0;
  if (age <= 39) return 0.97;
  if (age <= 44) return 0.93;
  if (age <= 49) return 0.88;
  if (age <= 54) return 0.82;
  if (age <= 59) return 0.76;
  if (age <= 64) return 0.69;
  if (age <= 69) return 0.62;
  return 0.55;
}

/** Population mean & sd for a movement under the given profile. */
export function meanSd(movement: MovementDef, profile: Profile): { mean: number; sd: number } {
  const sexKey: Sex = profile.sex;
  const base = movement.baseline[sexKey];
  const k = ageScalar(profile.age);
  const mean = movement.higherIsBetter ? base.mean * k : base.mean / k;
  return { mean, sd: base.sd };
}

/** z-score for a given value. */
export function computeZ(movement: MovementDef, value: number, profile: Profile): number {
  const { mean, sd } = meanSd(movement, profile);
  return (value - mean) / sd;
}

export function valueToPercentile(movement: MovementDef, value: number, profile: Profile): number {
  const z = computeZ(movement, value, profile);
  let pct = movement.higherIsBetter ? normalCdf(z) * 100 : (1 - normalCdf(z)) * 100;

  if (movement.id === "body-fat-pct") {
    const floor = profile.sex === "male" ? 8 : 16;
    if (value < floor) {
      const overshoot = floor - value;
      pct = Math.max(50, pct - overshoot * 5);
    }
  }
  return clamp(pct, 0.5, 99.5);
}

/** Inverse: the value that corresponds to a given percentile. */
export function percentileToValue(movement: MovementDef, percentile: number, profile: Profile): number {
  const p = clamp(percentile / 100, 0.005, 0.995);
  const { mean, sd } = meanSd(movement, profile);
  // For higher-better, p% percentile → z = inv(p)
  // For lower-better (time), p% better → z = inv(1 - p) (smaller value, larger z direction reversed)
  const z = movement.higherIsBetter ? inverseNormal(p) : inverseNormal(1 - p);
  return mean + z * sd;
}

function clamp(x: number, lo: number, hi: number) {
  return Math.min(hi, Math.max(lo, x));
}

function mostRecent(entries: Entry[]): Map<string, Entry> {
  const m = new Map<string, Entry>();
  for (const e of entries) {
    const cur = m.get(e.movementId);
    if (!cur || cur.date < e.date || (cur.date === e.date && cur.createdAt < e.createdAt)) {
      m.set(e.movementId, e);
    }
  }
  return m;
}

export function computeRating(entries: Entry[], profile: Profile): RatingResult {
  const recent = mostRecent(entries);

  const modalities: ModalityScore[] = MODALITIES.map((mod) => {
    // Movements that contribute to this modality (primary OR tag)
    const moves = MOVEMENTS.filter((m) => modalitiesOf(m).includes(mod.key));
    const covered = moves.filter((m) => recent.has(m.id));
    const pcts = covered.map((m) =>
      valueToPercentile(m, recent.get(m.id)!.value, profile),
    );
    const avg = pcts.length ? pcts.reduce((a, b) => a + b, 0) / pcts.length : null;

    const history = entries
      .filter((e) => {
        const def = movementById(e.movementId);
        return def && modalitiesOf(def).includes(mod.key);
      })
      .sort((a, b) => (a.date < b.date ? -1 : 1))
      .slice(-12)
      .map((e) => {
        const def = movementById(e.movementId)!;
        return { date: e.date, pct: valueToPercentile(def, e.value, profile) };
      });

    return {
      key: mod.key,
      label: mod.label,
      percentile: avg,
      covered: covered.length,
      total: moves.length,
      history,
    };
  });

  const present = modalities.filter((m) => m.percentile !== null);
  const coverage = present.length / modalities.length;
  const totalEntries = entries.length;

  const estimated = present.length < MODALITIES.length || totalEntries < 6;
  const confidence: RatingResult["confidence"] =
    present.length === MODALITIES.length && totalEntries >= 8
      ? "high"
      : present.length >= 4
      ? "medium"
      : "low";

  let rating: number | null = null;
  if (present.length > 0) {
    rating = present.reduce((a, m) => a + (m.percentile ?? 0), 0) / present.length;
  }

  return { rating, coverage, estimated, confidence, modalities, totalEntries };
}

export function formatValue(unit: MovementDef["unit"], value: number): string {
  if (unit === "sec") {
    if (value >= 60) {
      const m = Math.floor(value / 60);
      const s = Math.round(value - m * 60);
      return `${m}:${s.toString().padStart(2, "0")}`;
    }
    return `${value.toFixed(1)}s`;
  }
  if (unit === "kg") return `${value.toFixed(0)} kg`;
  if (unit === "lb") return `${value.toFixed(0)} lb`;
  if (unit === "reps") return `${value} reps`;
  if (unit === "rounds") return `${value} rds`;
  if (unit === "cal") return `${value} cal`;
  if (unit === "%") return `${value.toFixed(1)}%`;
  return String(value);
}

export function parseValue(unit: MovementDef["unit"], input: string): number | null {
  const s = input.trim();
  if (!s) return null;
  if (unit === "sec") {
    if (s.includes(":")) {
      const [m, sec] = s.split(":").map((p) => parseFloat(p));
      if (Number.isFinite(m) && Number.isFinite(sec)) return m * 60 + sec;
      return null;
    }
  }
  const n = parseFloat(s);
  return Number.isFinite(n) ? n : null;
}

export function grade(rating: number): string {
  if (rating >= 95) return "Elite";
  if (rating >= 85) return "Exceptional";
  if (rating >= 75) return "Strong";
  if (rating >= 60) return "Capable";
  if (rating >= 45) return "Average";
  if (rating >= 30) return "Developing";
  return "Novice";
}
