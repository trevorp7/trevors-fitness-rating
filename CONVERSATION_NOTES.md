# Design Journal

A chronological record of how Trevor's Fitness Rating was designed and built, kept verbatim because the back-and-forth is the actual product brief.

---

## Origin

Trevor watched [an Andrew Hiller video on CrossFit fitness ratings](https://www.youtube.com/watch?v=X-RVm7mqD-s). Hiller mentions a PDF where you punch in your scores on certain movements and it tells you how fit you are relative to a population.

Trevor wanted his own version. The existing options felt off:
- **Beyond the Whiteboard (BTWB)** — paid, and the UI was hard to follow.
- **PR Zilla** — similar idea, didn't quite click.

The brief: a lightweight frontend mockup. No accounts. localStorage persistence. Inputs for "fitness stuff." Show an overall rating plus a breakdown across six modalities:

- Top-end strength
- Muscular endurance
- Glycolytic system
- Aerobic base
- VO₂ max
- Body composition

Each entry should be dated, like a data point. Compare against population norms scoped by age and sex.

He linked to a third-party "UI UX Pro Max" Claude skill (`ui-ux-pro-max-skill.nextlevelbuilder.io`) and asked for that taste level. The site turned out to be a SPA without a downloadable skill artifact, so the built-in `frontend-design` skill was used in its place — same job: avoid generic AI aesthetics, commit to a clear point of view.

---

## v0.1 — "Standard Crucible"

First swing was bold and editorial: a typeset training-almanac aesthetic. The thinking was that "fitness rating" already exists in spreadsheets and gym apps, so going magazine-y would be memorable.

- **Typography**: Fraunces italic (opsz 144) for the giant rating number, Bricolage Grotesque condensed for labels, JetBrains Mono for data.
- **Palette**: bone paper background, iron ink, oxide-rust accent.
- **Layout**: hero with "Fitness / Rating" set huge in italic serif, §-numbered sections (§02 Modality Matrix, §03 Inscribe a Score, §04 The Ledger), hairline rules, paper-grain texture.
- **Persistence**: `localStorage`. No accounts.
- **Scoring**: Abramowitz–Stegun normal CDF, age-scaled means and constant SDs, body-fat floor with diminishing returns below it.
- **Estimated rating**: prefix with `≈` and explain coverage in italic copy when fewer than 4 modalities are filled.

### One bug, one rule tweak

Verification caught that the `normalCdf` function returned the survival function `Q(z)` instead of the cumulative `P(Z ≤ z)`, which inverted every percentile. Fixed.

The "estimated" rule started as `< 4 modalities OR < 6 entries`. Trevor wanted the rating clearly flagged whenever any domain was empty, so it was tightened to `< 6 modalities OR < 6 entries`.

---

## v0.2 — Strip the editorial

Trevor's feedback:

> "I think that the styling of the font should be way more straightforward and simple because it's kind of a weird app. I don't know, like much exists like it, so everything about the website and the UI and everything needs to be very clear and straightforward so it's not confusing for the user. I want to be able to do what I want to do, put more scores, and just use it more."

Right call — when the app concept is novel, the UI should fade. The whole editorial layer came off:

- Typography: Inter for everything, JetBrains Mono only for numbers.
- Layout: white background, rounded cards, soft borders, `~920px` max width (was 1240).
- Language: plain.
  - "Standard Crucible — A Fitness Almanac" → **Fitness Rating**
  - "Inscribe a Score" → **Add a score**
  - "The Ledger" → **History**
  - "Modality Matrix / § 02" → **Categories**
  - "Inscribe ↵" → **Save** (briefly flashes "Added ✓" on success)
  - "≈" with footnote → simple `~71` and "This is an estimate based on 5 of 6 categories."
- Form structure unchanged — same dropdown, value, date, save flow.
- Page height dropped from ~2700px → ~1500px empty.

---

## v0.3 — Community, browse, bell curves

Next request:

> "I want to add a community aspect to it and see standards section and then also my profile. The 'add a score' should be more of an experience where stuff is displayed to you and it's fun to poke around. I don't want it to be like a dropdown. And there should be a search for a specific movement that tells you the fitness bell curve for it."

This was a structural shift, not a tweak. Outcome: four tabs in a sticky top nav.

### Rating tab
The previous home, refined: hero with the score, six category cards, "Log a score next" suggestions for empty categories, recent activity that's clickable.

### Movements tab (new)
- 22 movements as cards in a 3-column grid.
- Search bar at the top.
- Category filter chips (`All · ★ Popular · Top-End Strength · …`).
- Each card: name, blurb, your latest percentile, the population median, sample size (`n = 4,280`).
- ★ for popular benchmarks (Back Squat, Deadlift, Fran, Cindy, Murph, Mile, 2k Row, etc).

### Movement detail (new modal)
- Population **bell curve** as an SVG path. Density evaluated at 161 points from `z = -3.5` to `+3.5`.
- User marker labeled `You · 76th` placed on the curve.
- Shaded "better-than" region in the category color (left tail for higher-better, right tail for lower-better).
- X-axis tick values at 10/25/50/75/90 percentiles, e.g. `95 kg, 116 kg, 140 kg, 164 kg, 185 kg` for a 30M Back Squat.
- Four mini-stats (mean, median, sample size, your bracket).
- "Your latest" callout, inline log-a-score form, full per-movement history with percentile bars.

### Standards tab (new)
- Table of percentile thresholds (25/50/75/90/95) for every movement.
- Filterable by category. Scales live with profile age + sex.

### Profile tab (new)
- Big stat tiles: Rating, Entries, Categories, Since.
- Settings: name, age, sex, units, bodyweight.
- "Clear data" reset.

### Multi-domain tagging
Movements now contribute to multiple categories. Cindy → Endurance + Aerobic. Fran → Glycolytic + Endurance. Murph → Aerobic + Endurance + VO₂. One Cindy log raises both endurance and aerobic, which makes "all six covered" actually reachable.

### Math additions
- `inverseNormal()` (Beasley–Springer–Moro) for percentile-to-value lookups.
- `percentileToValue()` to label bell-curve ticks and standards-table cells.
- `meanSd()` exposed so the bell curve can render the population shape.

---

## v0.4 — Color and vibes

Trevor:

> "Make it a little better and more fun and not so black and text-heavy. A little more colors maybe, and don't be afraid to add some pictures in here, and just fun it up. Make so many experiences in the app."

The black-on-white skin was clean but flat. So:

### Category color system
Each of the six modalities got its own palette (solid + soft tint + soft-soft tint), used everywhere — card backgrounds, gradient hero, chips, bell-curve fills, big stats:

| Category | Color |
|---|---|
| Top-End Strength | Red `#ef4444` |
| Muscular Endurance | Orange `#f97316` |
| Glycolytic System | Pink `#ec4899` |
| Aerobic Base | Blue `#3b82f6` |
| VO₂ Max | Violet `#8b5cf6` |
| Body Composition | Green `#22c55e` |

### Movement emoji icons
Every movement got a specific emoji shown on a tile in cards/headers:

🏋️ Squat · 🏋️‍♂️ Deadlift · 🆙 Bench · 🚀 Clean & Jerk · ✨ Snatch · 🪢 Pull-Ups · 💥 Push-Ups · 🔁 Cindy · 🤸 HSPU · 🔥 Fran · 💎 Grace · 🚣 Row 500m · 🏃 400m · 🏃‍♀️ 5K · 🚣‍♂️ 10K Row · 🚴 30min Bike · 🚣‍♀️ 2K Row · 👟 Mile · 🚴‍♂️ 1min Bike · 🌪️ Helen · 🎖️ Murph · 🥗 Body Fat

### Hero with circular gauge
Big SVG gauge, 3/4-arc, animated draw-in. Rating number sits in the middle. Background gradient picks up the color of your strongest category.

### Movement cards as visual tiles
Each card got a tinted gradient header band, a big emoji icon tile, multi-domain badges in their own colors, and a percentile pill in the corner.

### Movement detail modal
Colored gradient header tinted to the primary modality, big icon, title in the category accent color. Bell curve fill switched to a colored gradient + solid shaded "better-than" region. Pop animation on the percentile readout when a new score is saved.

### Microcopy + chrome
Emojis on each nav tab (📊 🏋️ 📐 👤). "Save 🚀" buttons. Soft dot-grid texture on the page background. Subtle SVG grain on hero gradients. `card-hover` lift on hover. "Built for fun 💙" footer.

---

## v0.5 — Landing-page experience

The big one. Trevor:

> "The landing page should be like 'What's your fitness ranking? Over 600,000 people have found theirs.' It should do 'Tell me your fitness rating first, the basics basically.' All on the homepage. Scroll down. Toggle for male/female — no age yet. Some really popular lifts: back squat, lift max, 1-mile run, 5K run, 1-min echo bike. Then 'Did you do the CrossFit Open in 2026?' with widgets for scores, plus quarterfinals. And a section for most popular exercises and logged scores. Plus CrossFit benchmark workouts. The experience: I just want to log on, put some scores in, get a rough estimate of my fitness."

The home tab became the actual app. Tabs stayed for power-user access to Movements / Standards / Profile, but the primary flow lives on Home now.

### Hero
- Big H1: "What's your fitness ranking?"
- Subhead with social proof: "Over 600,000 people have found theirs. Five questions, sixty seconds."
- Just a male/female toggle (age moved to Profile, defaults to 30).
- Decorative floating emojis (🏋️ 🏃 ⚡), gradient background tinted to your top category.
- "Get started ↓" anchor scrolls to Basics.

### The basics — five inline rows
Each row: emoji, name, blurb, an inline input with the right unit, **live percentile preview** as you type, **Save** button (or Enter to commit). After save, the row flips to "76th · logged" in the category color.

The five:
- 🏋️ Back Squat (kg)
- 🏋️‍♂️ Deadlift (kg)
- 👟 1-Mile Run (mm:ss)
- 🏃‍♀️ 5K Run (mm:ss)
- 🚴‍♂️ Echo Bike — 1-min calories (cal)

### Rating reveal
Gauge + grade right after Basics. Empty state: "Log a score above ↑". With data: "Capable 🎯 / Strong 💪 / Average 🎯". Six-chip mini strip showing each category's percentile.

### CrossFit Open 2026
Card with "Did you do the 2026 CrossFit Open?" + Yes/No toggle. On Yes, three inline rows for **Open 26.1, 26.2, 26.3** — same input pattern. New movements added to the catalog with believable mocked baselines and 280k+ sample sizes.

### Quarterfinals
A second card shown when Open is Yes: "Made it to Quarterfinals?" + Yes/No. On Yes, four rows for QF1–QF4.

### Benchmark workouts
Five-card grid for the classics: 🔥 Fran · 🔁 Cindy · 💎 Grace · 🌪️ Helen · 🎖️ Murph. Each card has its emoji on a colored gradient header, percentile pill if logged, click → detail modal.

### Most logged this week
Community-popularity feed. Eight movements ranked, gold/silver/bronze on the top 3, mini-bar of relative volume, log counts (12,847 / 11,920 / 9,408 …). Open 26.1 sits at #2 because it's seasonal, which makes the feed feel alive. Click any row → detail modal.

### Your categories + Recent
Show only when you have data. Six tinted category cards. Four most-recent entries with one-tap to detail.

### Save-button switch
Auto-save on blur worked but didn't survive synthetic-event verification (focus/blur events from headless tools don't fire React's synthetic handlers cleanly). Added an explicit small **Save** button that appears when the value differs from what's stored. Enter still saves. onBlur still saves. The button is the dependable affordance.

---

## Recurring themes

A few things showed up across every revision:

- **Verification over screenshots.** The preview tool's screenshot endpoint kept timing out. Verification happened by inspecting the live DOM with `preview_eval` — pulling computed styles, checking section headings, simulating clicks, reading state from `localStorage`. Reliable, just text-based.
- **Estimated rating, always.** From v0.1 onward, when coverage is incomplete the rating is marked. Symbols changed (`≈` → `~`) and the threshold loosened (4-of-6 → 6-of-6), but the principle stayed.
- **Multi-domain tagging matters.** Without it, "all six categories covered" requires 15+ entries. With it, six well-chosen entries (one cardio, one strength, one met-con, body fat) covers everything.
- **Don't over-design the chrome.** Every visual layer added in v0.1 had to come off in v0.2. Color and emoji landed in v0.4, but they're applied as a system (`CAT_THEME` map, `MOVEMENT_EMOJI` map) so they stay consistent.

---

## What didn't ship

Things considered but not built:

- Real photographs/illustrations for movements (no licensed source; emojis filled the visual gap).
- Confetti / celebration animation when a personal best lands.
- Sticky compact rating chip in the header once you have data.
- Shareable rating image / "compare with friend" code generator.
- Backend / accounts / sync across devices.

Possible next steps if it ever moves past mockup.

---

*Built in a single conversation in April 2026.*
