export type Sex = "male" | "female";

export type ModalityKey =
  | "strength"
  | "endurance"
  | "glycolytic"
  | "aerobic"
  | "vo2"
  | "body";

export type Unit = "kg" | "lb" | "reps" | "rounds" | "sec" | "cal" | "%";

export interface MovementDef {
  id: string;
  name: string;
  short: string;
  /** Primary domain. */
  modality: ModalityKey;
  /** Secondary domains the movement also contributes to. */
  tags?: ModalityKey[];
  unit: Unit;
  /** Higher score = better. False for time-based movements. */
  higherIsBetter: boolean;
  baseline: {
    male: { mean: number; sd: number };
    female: { mean: number; sd: number };
  };
  /** Optional one-line description. */
  blurb?: string;
  /** A mocked "community" sample size for this movement. */
  sampleSize?: number;
  /** Surface as a popular benchmark on the home grid. */
  popular?: boolean;
}

export interface Entry {
  id: string;
  movementId: string;
  value: number;
  /** ISO date YYYY-MM-DD. */
  date: string;
  createdAt: number;
}

export interface Profile {
  name?: string;
  age: number;
  sex: Sex;
  bodyweightKg?: number;
  units: "metric" | "imperial";
  startedAt?: number;
}

export interface ModalityScore {
  key: ModalityKey;
  label: string;
  percentile: number | null;
  covered: number;
  total: number;
  history: { date: string; pct: number }[];
}

export interface RatingResult {
  rating: number | null;
  coverage: number;
  estimated: boolean;
  confidence: "low" | "medium" | "high";
  modalities: ModalityScore[];
  totalEntries: number;
}
