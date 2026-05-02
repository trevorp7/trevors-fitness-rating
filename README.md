# Trevor's Fitness Rating

A frontend mockup for a fitness-rating app inspired by Andrew Hiller's CrossFit fitness-rating video. Log scores from popular movements and benchmarks, see how you stack up against the population by age and sex, and watch your overall rating come together.

No accounts. No backend. Everything saves to `localStorage`.

## Features

- **Landing-page experience** — scroll to see "What's your fitness ranking? Over 600,000 people have found theirs," pick male/female, and start logging.
- **The basics** — five inline inputs for the popular benchmarks (Back Squat, Deadlift, 1-mile run, 5k run, 1-min Echo Bike) with live percentile preview as you type.
- **CrossFit Open + Quarterfinals** — optional toggles to log seasonal scores.
- **Benchmark workouts** — quick-log cards for Fran, Cindy, Grace, Helen, and Murph.
- **Most logged this week** — community-popularity feed with medals and relative-volume bars.
- **Movements browser** — 22 movements as visual cards, search, filter by category, click any to open a detail modal with a population bell curve and a "You · 76th" marker showing where you fall.
- **Standards table** — percentile thresholds (25/50/75/90/95) for every movement, scaled to your age and sex bracket.
- **Profile** — settings, totals, member-since.
- **Six categories** — Top-End Strength, Muscular Endurance, Glycolytic, Aerobic Base, VO₂ Max, Body Composition. Movements can contribute to multiple categories (Fran is Glycolytic + Endurance, Cindy is Endurance + Aerobic, etc.).
- **Estimated rating** — when you don't have full coverage, the rating is prefixed with `~` and a confidence note explains the gap.

## Stack

- Next.js 15 (App Router)
- React 19
- Tailwind CSS v4
- TypeScript
- `next/font` for Inter + JetBrains Mono

Single-page client app — all state lives in `app/page.tsx`, persistence in `lib/storage.ts`.

## Run it

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

## Project layout

```
app/
  page.tsx           # All UI: HomeTab, MovementsTab, StandardsTab, ProfileTab + modal
  layout.tsx
  globals.css        # Tailwind v4 theme tokens, category colors, animations
lib/
  types.ts           # MovementDef, Entry, Profile, ModalityScore, RatingResult
  movements.ts       # 22 movement catalog + 6 category metadata
  scoring.ts         # Normal CDF/inverse, percentile math, rating aggregation
  storage.ts         # useProfile / useEntries hooks (localStorage)
```

## Scoring

Each movement has a sex-specific mean and standard deviation, scaled by an age multiplier. Percentile is the normal CDF of the z-score (or its complement for time-based movements where lower is better). Body fat has a floor below which the score plateaus.

Per-category percentile is the average across logged movements that contribute to it. The overall rating is the average of category percentiles (weighted equally). Marked "estimated" when a category is missing data.

## Design history

See [`CONVERSATION_NOTES.md`](./CONVERSATION_NOTES.md) for the full design journal — the inspiration, every iteration, and what each round of feedback changed.

## Origin

Inspired by Andrew Hiller's video on CrossFit fitness ratings (https://www.youtube.com/watch?v=X-RVm7mqD-s). Existing tools (Beyond the Whiteboard, PR Zilla) felt either paywalled or hard to use — this is a lightweight take that prioritizes a friendly, scrollable home page over an account-gated dashboard.

## Status

Mockup. Numeric baselines are loosely calibrated from public norms but should not be treated as authoritative.
