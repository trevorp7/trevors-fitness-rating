"use client";

import { useEffect, useMemo, useState } from "react";
import {
  MODALITIES,
  MOVEMENTS,
  modalitiesOf,
  modalityLabel,
  movementById,
} from "@/lib/movements";
import {
  computeRating,
  computeZ,
  formatValue,
  grade,
  meanSd,
  parseValue,
  percentileToValue,
  valueToPercentile,
} from "@/lib/scoring";
import { useEntries, useProfile } from "@/lib/storage";
import type { Entry, ModalityKey, MovementDef, Profile } from "@/lib/types";

type Tab = "rating" | "movements" | "standards" | "profile";

// ─────────────────────────────────────────────────────────────────────────────
//  Theme — colors + emoji per category, emoji per movement
// ─────────────────────────────────────────────────────────────────────────────

const CAT_THEME: Record<
  ModalityKey,
  {
    solid: string;
    soft: string;
    tint: string;
    text: string;
    border: string;
    chip: string;
    grad: string;
    emoji: string;
  }
> = {
  strength: {
    solid: "var(--color-strength)",
    soft: "var(--color-strength-soft)",
    tint: "var(--color-strength-tint)",
    text: "#9f1239",
    border: "#fecdd3",
    chip: "bg-rose-50 text-rose-700 border-rose-200",
    grad: "linear-gradient(135deg,#fff1f2 0%,#ffe4e6 60%,#fecdd3 100%)",
    emoji: "🏋️",
  },
  endurance: {
    solid: "var(--color-endurance)",
    soft: "var(--color-endurance-soft)",
    tint: "var(--color-endurance-tint)",
    text: "#9a3412",
    border: "#fed7aa",
    chip: "bg-orange-50 text-orange-700 border-orange-200",
    grad: "linear-gradient(135deg,#fff7ed 0%,#ffedd5 60%,#fed7aa 100%)",
    emoji: "💪",
  },
  glycolytic: {
    solid: "var(--color-glyco)",
    soft: "var(--color-glyco-soft)",
    tint: "var(--color-glyco-tint)",
    text: "#9d174d",
    border: "#fbcfe8",
    chip: "bg-pink-50 text-pink-700 border-pink-200",
    grad: "linear-gradient(135deg,#fdf2f8 0%,#fce7f3 60%,#fbcfe8 100%)",
    emoji: "⚡",
  },
  aerobic: {
    solid: "var(--color-aerobic)",
    soft: "var(--color-aerobic-soft)",
    tint: "var(--color-aerobic-tint)",
    text: "#1e40af",
    border: "#bfdbfe",
    chip: "bg-blue-50 text-blue-700 border-blue-200",
    grad: "linear-gradient(135deg,#eff6ff 0%,#dbeafe 60%,#bfdbfe 100%)",
    emoji: "🏃",
  },
  vo2: {
    solid: "var(--color-vo2)",
    soft: "var(--color-vo2-soft)",
    tint: "var(--color-vo2-tint)",
    text: "#5b21b6",
    border: "#ddd6fe",
    chip: "bg-violet-50 text-violet-700 border-violet-200",
    grad: "linear-gradient(135deg,#f5f3ff 0%,#ede9fe 60%,#ddd6fe 100%)",
    emoji: "🫁",
  },
  body: {
    solid: "var(--color-body)",
    soft: "var(--color-body-soft)",
    tint: "var(--color-body-tint)",
    text: "#166534",
    border: "#bbf7d0",
    chip: "bg-emerald-50 text-emerald-700 border-emerald-200",
    grad: "linear-gradient(135deg,#f0fdf4 0%,#dcfce7 60%,#bbf7d0 100%)",
    emoji: "🥗",
  },
};

const MOVEMENT_EMOJI: Record<string, string> = {
  "back-squat-1rm": "🏋️",
  "deadlift-1rm": "🏋️‍♂️",
  "bench-press-1rm": "🆙",
  "clean-jerk-1rm": "🚀",
  "snatch-1rm": "✨",
  "max-strict-pullups": "🪢",
  "max-pushups": "💥",
  "cindy-rounds": "🔁",
  "max-strict-hspu": "🤸",
  "fran-time": "🔥",
  "grace-time": "💎",
  "row-500m": "🚣",
  "run-400m": "🏃",
  "run-5k": "🏃‍♀️",
  "row-10k": "🚣‍♂️",
  "bike-30min-cal": "🚴",
  "row-2k": "🚣‍♀️",
  "run-mile": "👟",
  "bike-1min-cal": "🚴‍♂️",
  "helen-time": "🌪️",
  "murph-time": "🎖️",
  "body-fat-pct": "🥗",
  "open-26-1": "🟦",
  "open-26-2": "🟧",
  "open-26-3": "🟥",
  "qf-1": "🏅",
  "qf-2": "🏅",
  "qf-3": "🏅",
  "qf-4": "🏅",
};

const BASIC_MOVEMENT_IDS = [
  "back-squat-1rm",
  "deadlift-1rm",
  "run-mile",
  "run-5k",
  "bike-1min-cal",
];

const OPEN_2026_IDS = ["open-26-1", "open-26-2", "open-26-3"];
const QUARTERFINAL_IDS = ["qf-1", "qf-2", "qf-3", "qf-4"];
const BENCHMARK_IDS = [
  "fran-time",
  "cindy-rounds",
  "grace-time",
  "helen-time",
  "murph-time",
];

const COMMUNITY_POPULAR: { id: string; logsThisWeek: number }[] = [
  { id: "back-squat-1rm", logsThisWeek: 12847 },
  { id: "open-26-1", logsThisWeek: 11920 },
  { id: "max-pushups", logsThisWeek: 9408 },
  { id: "fran-time", logsThisWeek: 8492 },
  { id: "run-mile", logsThisWeek: 7610 },
  { id: "row-2k", logsThisWeek: 6940 },
  { id: "deadlift-1rm", logsThisWeek: 6802 },
  { id: "cindy-rounds", logsThisWeek: 5114 },
];

function emojiFor(m: MovementDef) {
  return MOVEMENT_EMOJI[m.id] ?? CAT_THEME[m.modality].emoji;
}

// ─────────────────────────────────────────────────────────────────────────────
//  Page
// ─────────────────────────────────────────────────────────────────────────────

export default function Page() {
  const [profile, setProfile] = useProfile();
  const { entries, add, remove, clear } = useEntries();
  const [tab, setTab] = useState<Tab>("rating");
  const [openMovement, setOpenMovement] = useState<string | null>(null);

  const result = useMemo(
    () => computeRating(entries, profile),
    [entries, profile],
  );

  useEffect(() => {
    if (!openMovement) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenMovement(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [openMovement]);

  return (
    <div className="min-h-screen flex flex-col">
      <TopNav tab={tab} onTab={setTab} profile={profile} />

      <main className="mx-auto w-full max-w-[980px] px-5 md:px-8 pb-20 flex-1">
        {tab === "rating" && (
          <HomeTab
            result={result}
            entries={entries}
            profile={profile}
            setProfile={setProfile}
            onAdd={add}
            onOpenMovement={setOpenMovement}
            onJumpMovements={() => setTab("movements")}
          />
        )}
        {tab === "movements" && (
          <MovementsTab
            entries={entries}
            profile={profile}
            onOpenMovement={setOpenMovement}
          />
        )}
        {tab === "standards" && <StandardsTab profile={profile} />}
        {tab === "profile" && (
          <ProfileTab
            profile={profile}
            setProfile={setProfile}
            entries={entries}
            result={result}
            onClear={clear}
          />
        )}
      </main>

      <Footer />

      {openMovement && (
        <MovementDetail
          movement={movementById(openMovement)!}
          entries={entries.filter((e) => e.movementId === openMovement)}
          profile={profile}
          onClose={() => setOpenMovement(null)}
          onAdd={add}
          onRemove={remove}
        />
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
//  Nav
// ─────────────────────────────────────────────────────────────────────────────

function TopNav({
  tab,
  onTab,
  profile,
}: {
  tab: Tab;
  onTab: (t: Tab) => void;
  profile: Profile;
}) {
  const tabs: { key: Tab; label: string; emoji: string }[] = [
    { key: "rating", label: "Home", emoji: "🏠" },
    { key: "movements", label: "Movements", emoji: "🏋️" },
    { key: "standards", label: "Standards", emoji: "📐" },
    { key: "profile", label: "Profile", emoji: "👤" },
  ];
  return (
    <header className="border-b border-border bg-bg/80 backdrop-blur-md sticky top-0 z-20">
      <div className="mx-auto w-full max-w-[980px] px-5 md:px-8 h-14 flex items-center justify-between gap-4">
        <button
          onClick={() => onTab("rating")}
          className="flex items-center gap-2 font-semibold tracking-tight"
        >
          <span aria-hidden className="text-lg">🔥</span>
          <span>
            Fitness <span className="text-text-2 font-normal">Rating</span>
          </span>
        </button>

        <nav className="flex items-center gap-1 text-sm" role="tablist">
          {tabs.map((t) => {
            const active = t.key === tab;
            return (
              <button
                key={t.key}
                role="tab"
                aria-selected={active}
                onClick={() => onTab(t.key)}
                className={`px-3 py-1.5 rounded-full transition-colors flex items-center gap-1.5 ${
                  active
                    ? "bg-text text-bg"
                    : "text-text-2 hover:bg-surface-2"
                }`}
              >
                <span aria-hidden className="text-[13px]">{t.emoji}</span>
                <span className="hidden sm:inline">{t.label}</span>
              </button>
            );
          })}
        </nav>

        <button
          onClick={() => onTab("profile")}
          className="hidden md:flex items-center gap-2 text-sm text-text-2 hover:text-text"
          aria-label="Open profile"
        >
          <span className="mono tnum">{profile.age}</span>
          <span className="text-text-3">·</span>
          <span>{profile.sex === "male" ? "M" : "F"}</span>
        </button>
      </div>
    </header>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
//  Home tab — landing-page experience
// ─────────────────────────────────────────────────────────────────────────────

function HomeTab({
  result,
  entries,
  profile,
  setProfile,
  onAdd,
  onOpenMovement,
  onJumpMovements,
}: {
  result: ReturnType<typeof computeRating>;
  entries: Entry[];
  profile: Profile;
  setProfile: (p: Profile) => void;
  onAdd: (e: Omit<Entry, "id" | "createdAt">) => void;
  onOpenMovement: (id: string) => void;
  onJumpMovements: () => void;
}) {
  const display = result.rating === null ? null : Math.round(result.rating);
  const hasData = entries.length > 0;
  const recent = [...entries]
    .sort((a, b) =>
      a.date === b.date ? b.createdAt - a.createdAt : a.date < b.date ? 1 : -1,
    )
    .slice(0, 4);

  // Latest entry per movement, used by inline rows.
  const latestByMovement = useMemo(() => {
    const m = new Map<string, Entry>();
    for (const e of entries) {
      const cur = m.get(e.movementId);
      if (
        !cur ||
        cur.date < e.date ||
        (cur.date === e.date && cur.createdAt < e.createdAt)
      )
        m.set(e.movementId, e);
    }
    return m;
  }, [entries]);

  const [showOpen, setShowOpen] = useState<boolean>(
    OPEN_2026_IDS.some((id) => latestByMovement.has(id)),
  );
  const [showQF, setShowQF] = useState<boolean>(
    QUARTERFINAL_IDS.some((id) => latestByMovement.has(id)),
  );

  // Hero gradient: aerobic blue by default for friendly landing feel,
  // shifts to top-scoring category once you have data.
  const topCat =
    [...result.modalities]
      .filter((m) => m.percentile !== null)
      .sort((a, b) => (b.percentile ?? 0) - (a.percentile ?? 0))[0]?.key ??
    "aerobic";
  const heroBg = CAT_THEME[topCat].grad;

  return (
    <div className="pt-6 fade-in">
      {/* ─── Hero ─────────────────────────────────────────────────────── */}
      <section
        className="relative overflow-hidden rounded-3xl border border-border px-6 py-10 md:px-12 md:py-16 grain"
        style={{ background: heroBg }}
      >
        {/* Decorative floating emojis */}
        <span aria-hidden className="absolute top-6 right-6 text-3xl opacity-50 select-none">
          🏋️
        </span>
        <span aria-hidden className="absolute bottom-8 left-6 text-3xl opacity-50 select-none">
          🏃
        </span>
        <span aria-hidden className="absolute top-1/2 right-12 text-2xl opacity-40 select-none">
          ⚡
        </span>

        <div className="relative max-w-2xl">
          <div className="text-xs uppercase tracking-[0.18em] text-text-2 mb-3 flex items-center gap-1.5">
            <span aria-hidden>🔥</span> Fitness Rating
          </div>
          <h1 className="text-4xl md:text-6xl font-bold tracking-tight leading-[1.05]">
            What&apos;s your fitness ranking?
          </h1>
          <p className="text-text-2 text-base md:text-lg mt-4 max-w-xl">
            Over <span className="font-semibold text-text mono tnum">600,000</span> people have
            found theirs. Five questions, sixty seconds.{" "}
            {hasData && display !== null && (
              <>
                Yours is currently{" "}
                <span className="font-semibold text-text mono tnum">{display}</span>.
              </>
            )}
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <span className="text-sm text-text-2">I am</span>
            <SexToggle
              value={profile.sex}
              onChange={(v) => setProfile({ ...profile, sex: v })}
            />
            <a
              href="#basics"
              className="bg-text text-bg px-5 py-2.5 rounded-full text-sm font-semibold hover:bg-text-2 transition-colors flex items-center gap-1.5"
            >
              {hasData ? "Add a score" : "Get started"} <span aria-hidden>↓</span>
            </a>
          </div>
        </div>
      </section>

      {/* ─── The Basics ───────────────────────────────────────────────── */}
      <section id="basics" className="mt-12 scroll-mt-20">
        <div className="flex items-baseline justify-between mb-3 flex-wrap gap-2">
          <div>
            <h2 className="text-2xl md:text-3xl font-bold tracking-tight flex items-center gap-2">
              <span aria-hidden>📋</span> The basics
            </h2>
            <p className="text-text-2 text-[15px] mt-1">
              Five popular benchmarks. Worth most of your rating.
            </p>
          </div>
          <span className="text-xs text-text-3 mono tnum">
            {BASIC_MOVEMENT_IDS.filter((id) => latestByMovement.has(id)).length}/{BASIC_MOVEMENT_IDS.length} done
          </span>
        </div>

        <div className="space-y-2">
          {BASIC_MOVEMENT_IDS.map((id) => (
            <InlineRow
              key={id}
              movementId={id}
              latest={latestByMovement.get(id)}
              profile={profile}
              onAdd={onAdd}
              onOpen={() => onOpenMovement(id)}
            />
          ))}
        </div>
      </section>

      {/* ─── Rating reveal ────────────────────────────────────────────── */}
      <section className="mt-10">
        <div
          className="rounded-3xl border border-border p-6 md:p-8 grain relative overflow-hidden"
          style={{ background: hasData ? heroBg : "var(--color-surface)" }}
        >
          <div className="flex flex-col md:flex-row md:items-center gap-6 md:gap-10">
            <div className="relative shrink-0 self-center">
              <Gauge value={display ?? 0} dim={display === null} />
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                {display === null ? (
                  <span className="text-text-3 text-4xl">—</span>
                ) : (
                  <>
                    <div className="mono tnum text-5xl md:text-6xl font-semibold leading-none">
                      {result.estimated && (
                        <span className="text-text-3 mr-0.5">~</span>
                      )}
                      {display}
                    </div>
                    <div className="text-[11px] uppercase tracking-wider text-text-2 mt-1.5">
                      out of 100
                    </div>
                  </>
                )}
              </div>
            </div>

            <div className="flex-1 min-w-0">
              <div className="text-xs uppercase tracking-wider text-text-2 mb-1.5 flex items-center gap-1.5">
                <span aria-hidden>📊</span> Your rating so far
              </div>
              <h3 className="text-3xl md:text-4xl font-bold tracking-tight">
                {display === null
                  ? "Log a score above ↑"
                  : `${grade(result.rating as number)} 🎯`}
              </h3>
              {display !== null ? (
                <p className="text-text-2 mt-2 max-w-md">
                  {result.estimated ? (
                    <>
                      Rough estimate from{" "}
                      <span className="font-medium text-text mono tnum">
                        {result.totalEntries}
                      </span>{" "}
                      {result.totalEntries === 1 ? "entry" : "entries"}. Add more
                      to firm it up.
                    </>
                  ) : (
                    <>
                      Ahead of{" "}
                      <span className="font-medium text-text mono tnum">
                        {display}%
                      </span>{" "}
                      of {profile.sex === "male" ? "men" : "women"} your age.
                    </>
                  )}
                </p>
              ) : (
                <p className="text-text-2 mt-2 max-w-md">
                  Fill in even one of the basics above and a rough fitness rating
                  will appear here.
                </p>
              )}

              {/* Tiny category strip */}
              <div className="mt-4 flex flex-wrap gap-1.5">
                {result.modalities.map((m) => {
                  const t = CAT_THEME[m.key];
                  return (
                    <span
                      key={m.key}
                      className="text-[11px] px-2.5 py-1 rounded-full border flex items-center gap-1.5"
                      style={{
                        background:
                          m.percentile !== null
                            ? "rgba(255,255,255,0.7)"
                            : "transparent",
                        borderColor:
                          m.percentile !== null ? t.border : "var(--color-border-2)",
                        color: m.percentile !== null ? t.text : "var(--color-text-3)",
                      }}
                    >
                      <span aria-hidden>{t.emoji}</span>
                      {m.label}
                      {m.percentile !== null && (
                        <span className="mono tnum font-semibold">
                          {Math.round(m.percentile)}
                        </span>
                      )}
                    </span>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ─── CrossFit Open ────────────────────────────────────────────── */}
      <section className="mt-12">
        <div className="rounded-3xl border border-border p-6 md:p-8 bg-surface">
          <div className="flex items-start gap-4 flex-wrap">
            <span aria-hidden className="text-3xl">🏟️</span>
            <div className="flex-1 min-w-[240px]">
              <h2 className="text-xl md:text-2xl font-bold tracking-tight">
                Did you do the 2026 CrossFit Open?
              </h2>
              <p className="text-text-2 text-[15px] mt-1">
                Drop your scores from 26.1, 26.2, and 26.3. We&apos;ll fold them
                into your rating.
              </p>
            </div>
            <SegToggleYesNo
              value={showOpen ? "yes" : "no"}
              onChange={(v) => setShowOpen(v === "yes")}
            />
          </div>

          {showOpen && (
            <div className="mt-5 space-y-2 fade-in">
              {OPEN_2026_IDS.map((id) => (
                <InlineRow
                  key={id}
                  movementId={id}
                  latest={latestByMovement.get(id)}
                  profile={profile}
                  onAdd={onAdd}
                  onOpen={() => onOpenMovement(id)}
                  variant="open"
                />
              ))}
            </div>
          )}
        </div>

        {/* Quarterfinals sub-card */}
        {showOpen && (
          <div className="mt-4 rounded-3xl border border-border p-6 md:p-8 bg-surface">
            <div className="flex items-start gap-4 flex-wrap">
              <span aria-hidden className="text-3xl">🏅</span>
              <div className="flex-1 min-w-[240px]">
                <h2 className="text-xl md:text-2xl font-bold tracking-tight">
                  Made it to Quarterfinals?
                </h2>
                <p className="text-text-2 text-[15px] mt-1">
                  Optional. Add your four test scores.
                </p>
              </div>
              <SegToggleYesNo
                value={showQF ? "yes" : "no"}
                onChange={(v) => setShowQF(v === "yes")}
              />
            </div>

            {showQF && (
              <div className="mt-5 space-y-2 fade-in">
                {QUARTERFINAL_IDS.map((id) => (
                  <InlineRow
                    key={id}
                    movementId={id}
                    latest={latestByMovement.get(id)}
                    profile={profile}
                    onAdd={onAdd}
                    onOpen={() => onOpenMovement(id)}
                    variant="qf"
                  />
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {/* ─── CrossFit benchmark workouts ──────────────────────────────── */}
      <section className="mt-12">
        <div className="flex items-baseline justify-between mb-3 flex-wrap gap-2">
          <div>
            <h2 className="text-2xl md:text-3xl font-bold tracking-tight flex items-center gap-2">
              <span aria-hidden>🔥</span> Benchmark workouts
            </h2>
            <p className="text-text-2 text-[15px] mt-1">
              The classics. Tap any to see the bell curve and log a time.
            </p>
          </div>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
          {BENCHMARK_IDS.map((id) => {
            const mv = movementById(id);
            if (!mv) return null;
            const latest = latestByMovement.get(id);
            const t = CAT_THEME[mv.modality];
            const pct = latest
              ? Math.round(valueToPercentile(mv, latest.value, profile))
              : null;
            return (
              <button
                key={id}
                onClick={() => onOpenMovement(id)}
                className="text-left rounded-2xl border border-border overflow-hidden card-hover bg-surface"
              >
                <div
                  className="px-4 pt-5 pb-3 flex items-center justify-between"
                  style={{ background: t.grad }}
                >
                  <span aria-hidden className="text-3xl drop-shadow-sm">
                    {emojiFor(mv)}
                  </span>
                  {pct !== null ? (
                    <span
                      className="mono tnum text-sm font-bold px-2 py-1 rounded-full bg-white/70 backdrop-blur"
                      style={{ color: barColor(pct) }}
                    >
                      {pct}th
                    </span>
                  ) : (
                    <span className="text-[10px] bg-white/70 backdrop-blur text-text-2 px-2 py-0.5 rounded-full">
                      log it
                    </span>
                  )}
                </div>
                <div className="px-4 py-3">
                  <div className="font-bold">{mv.name}</div>
                  <div className="text-[11px] text-text-2 mt-0.5 uppercase tracking-wide">
                    {modalityLabel(mv.modality)}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* ─── Most logged this week ────────────────────────────────────── */}
      <section className="mt-12">
        <div className="flex items-baseline justify-between mb-3 flex-wrap gap-2">
          <div>
            <h2 className="text-2xl md:text-3xl font-bold tracking-tight flex items-center gap-2">
              <span aria-hidden>📈</span> Most logged this week
            </h2>
            <p className="text-text-2 text-[15px] mt-1">
              What everyone&apos;s benchmarking right now.
            </p>
          </div>
          <span className="text-xs text-text-3 mono tnum hidden sm:inline">
            updated daily
          </span>
        </div>
        <div className="rounded-2xl border border-border overflow-hidden bg-surface">
          {COMMUNITY_POPULAR.map((row, i) => {
            const mv = movementById(row.id);
            if (!mv) return null;
            const t = CAT_THEME[mv.modality];
            const max = COMMUNITY_POPULAR[0].logsThisWeek;
            const pct = (row.logsThisWeek / max) * 100;
            return (
              <button
                key={row.id}
                onClick={() => onOpenMovement(row.id)}
                className={`w-full text-left flex items-center gap-3 px-4 py-3 hover:bg-surface-2 ${
                  i !== COMMUNITY_POPULAR.length - 1
                    ? "border-b border-border"
                    : ""
                }`}
              >
                <span className="text-text-3 mono tnum text-xs w-5">
                  {i + 1}
                </span>
                <span
                  aria-hidden
                  className="w-9 h-9 rounded-xl flex items-center justify-center text-xl shrink-0"
                  style={{ background: t.tint, border: `1px solid ${t.border}` }}
                >
                  {emojiFor(mv)}
                </span>
                <div className="flex-1 min-w-0">
                  <div className="font-medium truncate flex items-center gap-2">
                    {mv.name}
                    {i === 0 && (
                      <span aria-hidden className="text-xs">🥇</span>
                    )}
                    {i === 1 && (
                      <span aria-hidden className="text-xs">🥈</span>
                    )}
                    {i === 2 && (
                      <span aria-hidden className="text-xs">🥉</span>
                    )}
                  </div>
                  <div className="mt-1 h-1 w-full max-w-[280px] bg-surface-2 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${pct}%`, background: t.solid }}
                    />
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="mono tnum text-sm font-semibold">
                    {row.logsThisWeek.toLocaleString()}
                  </div>
                  <div className="text-[10px] text-text-3 uppercase tracking-wide">
                    logs
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* ─── Categories overview (only when there's data) ─────────────── */}
      {hasData && (
        <section className="mt-12">
          <div className="flex items-baseline justify-between mb-3 flex-wrap gap-2">
            <div>
              <h2 className="text-2xl md:text-3xl font-bold tracking-tight flex items-center gap-2">
                <span aria-hidden>🎯</span> Your categories
              </h2>
              <p className="text-text-2 text-[15px] mt-1">
                How your rating breaks down across the six domains.
              </p>
            </div>
            <button
              onClick={onJumpMovements}
              className="text-sm text-text-2 hover:text-text"
            >
              Browse all movements →
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {result.modalities.map((mod, i) => (
              <CategoryCard
                key={mod.key}
                mod={mod}
                sub={MODALITIES[i].sub}
                onJump={onJumpMovements}
              />
            ))}
          </div>
        </section>
      )}

      {/* Recent activity */}
      {recent.length > 0 && (
        <section className="mt-12">
          <h2 className="text-2xl md:text-3xl font-bold tracking-tight mb-3 flex items-center gap-2">
            <span aria-hidden>📜</span> Recent
          </h2>
          <div className="space-y-2">
            {recent.map((e) => {
              const def = movementById(e.movementId);
              if (!def) return null;
              const pct = valueToPercentile(def, e.value, profile);
              const t = CAT_THEME[def.modality];
              return (
                <button
                  key={e.id}
                  onClick={() => onOpenMovement(def.id)}
                  className="w-full text-left rounded-2xl border border-border bg-surface px-4 py-3 flex items-center gap-3 card-hover"
                >
                  <span
                    aria-hidden
                    className="w-10 h-10 rounded-xl flex items-center justify-center text-xl shrink-0"
                    style={{
                      background: t.tint,
                      border: `1px solid ${t.border}`,
                    }}
                  >
                    {emojiFor(def)}
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="font-medium truncate">{def.name}</div>
                    <div className="text-xs text-text-3 mono tnum mt-0.5">
                      {formatDate(e.date)} · {formatValue(def.unit, e.value)}
                    </div>
                  </div>
                  <PercentilePill pct={pct} />
                </button>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}

// Big sex toggle for hero — visually loud.
function SexToggle({
  value,
  onChange,
}: {
  value: "male" | "female";
  onChange: (v: "male" | "female") => void;
}) {
  return (
    <div className="inline-flex border border-border-2 rounded-full overflow-hidden bg-bg/70 backdrop-blur shadow-sm">
      {[
        { v: "male" as const, label: "Male", emoji: "👨" },
        { v: "female" as const, label: "Female", emoji: "👩" },
      ].map((opt) => {
        const active = opt.v === value;
        return (
          <button
            key={opt.v}
            onClick={() => onChange(opt.v)}
            className={`px-4 py-2 text-sm font-medium flex items-center gap-1.5 ${
              active
                ? "bg-text text-bg"
                : "text-text-2 hover:bg-surface-2"
            }`}
          >
            <span aria-hidden>{opt.emoji}</span>
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

function SegToggleYesNo({
  value,
  onChange,
}: {
  value: "yes" | "no";
  onChange: (v: "yes" | "no") => void;
}) {
  return (
    <div className="inline-flex border border-border rounded-full overflow-hidden text-sm bg-bg">
      {(["yes", "no"] as const).map((opt) => {
        const active = opt === value;
        return (
          <button
            key={opt}
            onClick={() => onChange(opt)}
            className={`px-4 py-1.5 font-medium ${
              active ? "bg-text text-bg" : "text-text-2 hover:bg-surface-2"
            }`}
          >
            {opt === "yes" ? "Yes" : "No"}
          </button>
        );
      })}
    </div>
  );
}

// Inline editable row used by Basics / Open / Quarterfinals.
function InlineRow({
  movementId,
  latest,
  profile,
  onAdd,
  onOpen,
  variant,
}: {
  movementId: string;
  latest?: Entry;
  profile: Profile;
  onAdd: (e: Omit<Entry, "id" | "createdAt">) => void;
  onOpen: () => void;
  variant?: "open" | "qf";
}) {
  const movement = movementById(movementId);
  if (!movement) return null;
  const t = CAT_THEME[movement.modality];

  const initial = latest ? rawForUnit(movement.unit, latest.value) : "";
  const [v, setV] = useState(initial);
  const [savedFlash, setSavedFlash] = useState(false);

  // Keep value in sync when latest changes externally.
  useEffect(() => {
    setV(latest ? rawForUnit(movement.unit, latest.value) : "");
  }, [latest?.id, latest?.value, movement.unit]);

  const parsed = parseValue(movement.unit, v);
  const livePct =
    parsed !== null ? valueToPercentile(movement, parsed, profile) : null;
  const isSaved = latest !== undefined && parsed !== null && parsed === latest.value;

  function commit() {
    if (parsed === null) return;
    if (latest && parsed === latest.value) return; // no change
    onAdd({
      movementId,
      value: parsed,
      date: new Date().toISOString().slice(0, 10),
    });
    setSavedFlash(true);
    setTimeout(() => setSavedFlash(false), 1200);
  }

  return (
    <div
      className="rounded-2xl border bg-surface p-3 md:p-4 flex items-center gap-3 md:gap-4 card-hover"
      style={{ borderColor: "var(--color-border)" }}
    >
      <span
        aria-hidden
        className="w-12 h-12 rounded-2xl flex items-center justify-center text-2xl shrink-0"
        style={{ background: t.tint, border: `1px solid ${t.border}` }}
      >
        {emojiFor(movement)}
      </span>

      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={onOpen}
            className="font-semibold hover:underline underline-offset-2"
          >
            {movement.name}
          </button>
          {variant === "open" && (
            <span className="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full bg-text-2/10 text-text-2">
              CrossFit Open 2026
            </span>
          )}
          {variant === "qf" && (
            <span className="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full bg-text-2/10 text-text-2">
              Quarterfinals
            </span>
          )}
        </div>
        <div className="text-xs text-text-2 mt-0.5 truncate">
          {movement.blurb ?? `${modalityLabel(movement.modality)}`}
        </div>
      </div>

      {/* Input */}
      <div className="flex items-center gap-2 shrink-0">
        <div
          className="flex items-center border rounded-xl bg-bg overflow-hidden focus-within:border-text-2 transition-colors"
          style={{ borderColor: "var(--color-border)" }}
        >
          <input
            type="text"
            inputMode={movement.unit === "sec" ? "text" : "decimal"}
            value={v}
            onChange={(e) => setV(e.target.value)}
            onBlur={commit}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                commit();
              }
            }}
            placeholder={placeholderFor(movement.unit)}
            className="mono px-3 py-2 w-[110px] md:w-[130px] text-right"
            autoComplete="off"
          />
          <span className="text-text-3 text-xs pr-3 uppercase tracking-wider">
            {movement.unit}
          </span>
        </div>

        {/* Status / percentile + save */}
        <div className="w-[78px] shrink-0 flex items-center justify-end">
          {livePct !== null && !isSaved && !savedFlash && (
            <button
              type="button"
              onClick={commit}
              className="mono text-[11px] font-semibold bg-text text-bg px-2.5 py-1.5 rounded-lg hover:bg-text-2"
              title="Save this score"
            >
              Save
            </button>
          )}
          {(isSaved || savedFlash) && livePct !== null && (
            <div
              className={`text-right ${savedFlash ? "pop" : ""}`}
            >
              <div
                className="mono tnum text-sm font-bold leading-none"
                style={{ color: barColor(livePct) }}
              >
                {Math.round(livePct)}
                <span className="text-[10px] font-medium ml-0.5">th</span>
              </div>
              <div className="text-[9px] uppercase tracking-wider mt-0.5 font-medium text-text-3">
                {savedFlash ? "saved ✓" : "logged"}
              </div>
            </div>
          )}
          {livePct === null && (
            <div className="text-[10px] uppercase tracking-wider text-text-3">
              awaiting
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// Format a stored value back to a raw input string suitable for editing.
function rawForUnit(unit: string, value: number): string {
  if (unit === "sec") {
    if (value >= 60) {
      const m = Math.floor(value / 60);
      const s = Math.round(value - m * 60);
      return `${m}:${s.toString().padStart(2, "0")}`;
    }
    return value.toString();
  }
  if (unit === "%") return value.toString();
  return value.toString();
}

function CategoryCard({
  mod,
  sub,
  onJump,
}: {
  mod: ReturnType<typeof computeRating>["modalities"][number];
  sub: string;
  onJump: () => void;
}) {
  const pct = mod.percentile;
  const t = CAT_THEME[mod.key];
  const empty = pct === null;

  return (
    <button
      onClick={onJump}
      className="text-left rounded-2xl border p-4 card-hover relative overflow-hidden"
      style={{
        background: empty ? "var(--color-surface)" : t.tint,
        borderColor: empty ? "var(--color-border)" : t.border,
      }}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span
              aria-hidden
              className="w-8 h-8 rounded-lg flex items-center justify-center text-base shrink-0"
              style={{ background: t.soft, border: `1px solid ${t.border}` }}
            >
              {t.emoji}
            </span>
            <div className="font-semibold truncate" style={{ color: empty ? "var(--color-text)" : t.text }}>
              {mod.label}
            </div>
          </div>
          <div className="text-xs text-text-2 mt-1.5 truncate">{sub}</div>
        </div>
        <div className="mono tnum text-3xl font-bold leading-none shrink-0" style={{ color: empty ? "var(--color-text-3)" : t.text }}>
          {empty ? "—" : Math.round(pct as number)}
        </div>
      </div>
      <div className="mt-3 h-2 w-full bg-surface/60 rounded-full overflow-hidden border border-white/40">
        <div
          className="h-full rounded-full transition-all duration-700"
          style={{
            width: empty ? "0%" : `${Math.max(2, pct as number)}%`,
            background: empty ? "transparent" : t.solid,
          }}
        />
      </div>
      <div className="flex items-center justify-between mt-2 text-xs">
        <span style={{ color: empty ? "var(--color-text-3)" : t.text }}>
          {mod.covered} {mod.covered === 1 ? "score" : "scores"} logged
        </span>
        {empty ? (
          <span className="text-text-3">Tap to log →</span>
        ) : (
          <span className="mono tnum" style={{ color: t.text }}>
            {Math.round(pct as number)}th %ile
          </span>
        )}
      </div>
    </button>
  );
}

function PercentilePill({ pct }: { pct: number }) {
  const c = barColor(pct);
  return (
    <div
      className="mono tnum text-sm font-semibold px-3 py-1.5 rounded-full shrink-0"
      style={{ background: pillBg(pct), color: c }}
    >
      {Math.round(pct)}th
    </div>
  );
}

function pillBg(p: number) {
  if (p >= 75) return "rgba(22, 163, 74, 0.10)";
  if (p >= 50) return "rgba(24, 24, 27, 0.06)";
  if (p >= 30) return "rgba(202, 138, 4, 0.10)";
  return "rgba(220, 38, 38, 0.10)";
}

// ─────────────────────────────────────────────────────────────────────────────
//  Circular gauge
// ─────────────────────────────────────────────────────────────────────────────

function Gauge({ value, dim }: { value: number; dim?: boolean }) {
  const size = 200;
  const stroke = 14;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  // 3/4 circle gauge — start at 135° rotated (-225° to 45°), so 0.75c length
  const sweep = 0.75; // 270° of arc
  const arcLen = c * sweep;
  const v = Math.max(0, Math.min(100, value));
  const filled = (v / 100) * arcLen;
  const empty = arcLen - filled;
  const color = dim ? "var(--color-text-3)" : barColor(v);

  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      width={size}
      height={size}
      className="block"
      aria-hidden
    >
      <defs>
        <linearGradient id="gaugeFill" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0%" stopColor={color} />
          <stop offset="100%" stopColor={color} stopOpacity={0.7} />
        </linearGradient>
      </defs>
      {/* Background arc */}
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke="rgba(24,24,27,0.10)"
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeDasharray={`${arcLen} ${c}`}
        transform={`rotate(135 ${size / 2} ${size / 2})`}
      />
      {/* Filled arc */}
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke="url(#gaugeFill)"
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeDasharray={`${arcLen} ${c}`}
        strokeDashoffset={empty}
        transform={`rotate(135 ${size / 2} ${size / 2})`}
        style={{
          // animated draw-in
          ["--gauge-empty" as string]: arcLen,
          ["--gauge-end" as string]: empty,
        }}
        className="gauge-arc"
      />
      {/* Tick marks at 25/50/75 */}
      {[0.25, 0.5, 0.75].map((t) => {
        const angleDeg = 135 + t * 270;
        const rad = (angleDeg * Math.PI) / 180;
        const x1 = size / 2 + Math.cos(rad) * (r - stroke / 2 - 4);
        const y1 = size / 2 + Math.sin(rad) * (r - stroke / 2 - 4);
        const x2 = size / 2 + Math.cos(rad) * (r + stroke / 2 + 2);
        const y2 = size / 2 + Math.sin(rad) * (r + stroke / 2 + 2);
        return (
          <line
            key={t}
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
            stroke="rgba(24,24,27,0.25)"
            strokeWidth={1}
          />
        );
      })}
    </svg>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
//  Movements tab — colorful card grid
// ─────────────────────────────────────────────────────────────────────────────

function MovementsTab({
  entries,
  profile,
  onOpenMovement,
}: {
  entries: Entry[];
  profile: Profile;
  onOpenMovement: (id: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | "popular" | ModalityKey>("all");

  const recentByMovement = useMemo(() => {
    const m = new Map<string, Entry>();
    for (const e of entries) {
      const cur = m.get(e.movementId);
      if (!cur || cur.date < e.date) m.set(e.movementId, e);
    }
    return m;
  }, [entries]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return MOVEMENTS.filter((mv) => {
      if (filter === "popular" && !mv.popular) return false;
      if (filter !== "all" && filter !== "popular") {
        if (!modalitiesOf(mv).includes(filter)) return false;
      }
      if (!q) return true;
      const haystack = [
        mv.name,
        mv.short,
        mv.blurb ?? "",
        ...modalitiesOf(mv).map(modalityLabel),
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [query, filter]);

  return (
    <div className="pt-6 fade-in">
      <div className="flex items-baseline justify-between mb-1">
        <h1 className="text-2xl md:text-3xl font-bold tracking-tight flex items-center gap-2">
          <span aria-hidden>🏋️</span> Movements
        </h1>
        <span className="text-sm text-text-2">
          <span className="mono tnum">{visible.length}</span> of{" "}
          <span className="mono tnum">{MOVEMENTS.length}</span>
        </span>
      </div>
      <p className="text-text-2 text-[15px]">
        Tap any movement to see the population&apos;s bell curve and where you
        land on it.
      </p>

      {/* Search */}
      <div className="mt-5 relative">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search… try 'fran', 'squat', 'mile', 'row'"
          className="w-full px-4 py-3 pl-11 border border-border rounded-2xl bg-surface focus-within:border-text-2 shadow-sm"
        />
        <span aria-hidden className="absolute left-4 top-1/2 -translate-y-1/2 text-base">
          🔎
        </span>
        {query && (
          <button
            onClick={() => setQuery("")}
            aria-label="Clear search"
            className="absolute right-3 top-1/2 -translate-y-1/2 text-text-3 hover:text-text"
          >
            ×
          </button>
        )}
      </div>

      {/* Filter chips */}
      <div className="mt-3 flex flex-wrap gap-1.5">
        <Chip active={filter === "all"} onClick={() => setFilter("all")}>
          All
        </Chip>
        <Chip
          active={filter === "popular"}
          onClick={() => setFilter("popular")}
        >
          ⭐ Popular
        </Chip>
        {MODALITIES.map((m) => {
          const t = CAT_THEME[m.key];
          return (
            <Chip
              key={m.key}
              active={filter === m.key}
              onClick={() => setFilter(m.key)}
              tint={t.tint}
              border={t.border}
              activeBg={t.solid}
              emoji={t.emoji}
            >
              {m.label}
            </Chip>
          );
        })}
      </div>

      {/* Grid */}
      <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {visible.map((mv) => (
          <MovementCard
            key={mv.id}
            movement={mv}
            latest={recentByMovement.get(mv.id)}
            profile={profile}
            onOpen={() => onOpenMovement(mv.id)}
          />
        ))}
      </div>

      {visible.length === 0 && (
        <div className="mt-6 rounded-2xl border border-dashed border-border-2 p-10 text-center text-text-2">
          <div className="text-3xl mb-2">🤔</div>
          No movements match. Try a different search.
        </div>
      )}
    </div>
  );
}

function Chip({
  active,
  onClick,
  children,
  tint,
  border,
  activeBg,
  emoji,
}: {
  active?: boolean;
  onClick?: () => void;
  children: React.ReactNode;
  tint?: string;
  border?: string;
  activeBg?: string;
  emoji?: string;
}) {
  const styles: React.CSSProperties = active
    ? activeBg
      ? { background: activeBg, color: "#fff", borderColor: activeBg }
      : { background: "var(--color-text)", color: "var(--color-bg)", borderColor: "var(--color-text)" }
    : tint
    ? { background: tint, borderColor: border, color: "var(--color-text)" }
    : {};

  return (
    <button
      onClick={onClick}
      className="px-3 py-1.5 rounded-full border text-sm flex items-center gap-1.5 transition-colors hover:opacity-90"
      style={styles}
    >
      {emoji && <span aria-hidden>{emoji}</span>}
      {children}
    </button>
  );
}

function MovementCard({
  movement,
  latest,
  profile,
  onOpen,
}: {
  movement: MovementDef;
  latest?: Entry;
  profile: Profile;
  onOpen: () => void;
}) {
  const pct = latest
    ? Math.round(valueToPercentile(movement, latest.value, profile))
    : null;
  const median = useMemo(
    () => percentileToValue(movement, 50, profile),
    [movement, profile],
  );
  const t = CAT_THEME[movement.modality];

  return (
    <button
      onClick={onOpen}
      className="text-left rounded-2xl border p-0 overflow-hidden card-hover bg-surface flex flex-col"
      style={{ borderColor: "var(--color-border)" }}
    >
      {/* Top tinted band with emoji */}
      <div
        className="relative px-4 py-4 flex items-center justify-between"
        style={{ background: t.grad }}
      >
        <span
          aria-hidden
          className="w-12 h-12 rounded-2xl bg-white/70 backdrop-blur border border-white/60 flex items-center justify-center text-2xl shadow-sm"
        >
          {emojiFor(movement)}
        </span>
        {movement.popular && (
          <span className="text-xs bg-white/70 backdrop-blur border border-white/60 text-text-2 px-2 py-0.5 rounded-full font-medium">
            ⭐ Popular
          </span>
        )}
      </div>

      {/* Body */}
      <div className="px-4 py-3 flex-1 flex flex-col">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="font-semibold truncate">{movement.name}</div>
            <div className="text-xs text-text-2 mt-0.5 line-clamp-2">
              {movement.blurb ?? "—"}
            </div>
          </div>
          {pct !== null ? (
            <PercentilePill pct={pct} />
          ) : (
            <span className="text-[11px] text-text-3 px-2 py-1 rounded-full border border-dashed border-border-2 shrink-0">
              not logged
            </span>
          )}
        </div>

        {/* Domain badges */}
        <div className="flex flex-wrap gap-1 mt-3">
          {modalitiesOf(movement).map((k) => {
            const tt = CAT_THEME[k];
            return (
              <span
                key={k}
                className="text-[10px] uppercase tracking-wide font-medium px-2 py-0.5 rounded-full border flex items-center gap-1"
                style={{
                  background: tt.tint,
                  borderColor: tt.border,
                  color: tt.text,
                }}
              >
                <span aria-hidden className="text-[9px]">
                  {tt.emoji}
                </span>
                {modalityLabel(k)}
              </span>
            );
          })}
        </div>

        <div className="mt-3 pt-3 border-t border-border flex items-baseline justify-between text-xs text-text-2">
          <span>
            Median{" "}
            <span className="mono tnum text-text font-medium">
              {formatValue(movement.unit, median)}
            </span>
          </span>
          {movement.sampleSize && (
            <span className="text-text-3 mono tnum">
              n = {movement.sampleSize.toLocaleString()}
            </span>
          )}
        </div>
      </div>
    </button>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
//  Movement detail (modal)
// ─────────────────────────────────────────────────────────────────────────────

function MovementDetail({
  movement,
  entries,
  profile,
  onClose,
  onAdd,
  onRemove,
}: {
  movement: MovementDef;
  entries: Entry[];
  profile: Profile;
  onClose: () => void;
  onAdd: (e: Omit<Entry, "id" | "createdAt">) => void;
  onRemove: (id: string) => void;
}) {
  const sorted = [...entries].sort((a, b) =>
    a.date === b.date ? b.createdAt - a.createdAt : a.date < b.date ? 1 : -1,
  );
  const latest = sorted[0];
  const latestPct = latest
    ? valueToPercentile(movement, latest.value, profile)
    : null;

  const [valueStr, setValueStr] = useState("");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [error, setError] = useState<string | null>(null);
  const [justAddedKey, setJustAddedKey] = useState(0);

  const t = CAT_THEME[movement.modality];

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const v = parseValue(movement.unit, valueStr);
    if (v === null) {
      setError(
        movement.unit === "sec"
          ? "Enter a time as mm:ss or seconds."
          : "Enter a number.",
      );
      return;
    }
    onAdd({ movementId: movement.id, value: v, date });
    setValueStr("");
    setError(null);
    setJustAddedKey((k) => k + 1);
  }

  return (
    <div
      className="fixed inset-0 z-30 bg-text/40 backdrop-blur-sm flex items-end md:items-center justify-center p-0 md:p-6"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-bg w-full max-w-[760px] max-h-[92vh] overflow-y-auto rounded-t-3xl md:rounded-3xl shadow-2xl border border-border"
      >
        {/* Colored hero */}
        <div
          className="relative px-6 pt-6 pb-5 grain"
          style={{ background: t.grad }}
        >
          <div className="flex items-start gap-4">
            <span
              aria-hidden
              className="w-16 h-16 rounded-2xl bg-white/80 backdrop-blur border border-white/60 flex items-center justify-center text-3xl shadow-sm shrink-0"
            >
              {emojiFor(movement)}
            </span>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                {modalitiesOf(movement).map((k) => {
                  const tt = CAT_THEME[k];
                  return (
                    <span
                      key={k}
                      className="text-[10px] uppercase tracking-wide font-medium px-2 py-0.5 rounded-full border flex items-center gap-1"
                      style={{
                        background: "rgba(255,255,255,0.7)",
                        borderColor: "rgba(255,255,255,0.6)",
                        color: tt.text,
                      }}
                    >
                      <span aria-hidden className="text-[9px]">
                        {tt.emoji}
                      </span>
                      {modalityLabel(k)}
                    </span>
                  );
                })}
                {movement.popular && (
                  <span className="text-[10px] uppercase tracking-wide font-medium px-2 py-0.5 rounded-full bg-white/70 border border-white/60 text-text-2">
                    ⭐ Popular
                  </span>
                )}
              </div>
              <h2 className="text-2xl md:text-3xl font-bold tracking-tight mt-1.5" style={{ color: t.text }}>
                {movement.name}
              </h2>
              {movement.blurb && (
                <p className="text-sm text-text-2 mt-1 max-w-prose">
                  {movement.blurb}
                </p>
              )}
            </div>
            <button
              onClick={onClose}
              aria-label="Close"
              className="text-text-2 hover:text-text text-xl leading-none px-2 -mt-1 bg-white/60 rounded-full w-8 h-8 flex items-center justify-center shrink-0"
            >
              ×
            </button>
          </div>
        </div>

        {/* Bell curve */}
        <div className="px-6 pt-5">
          <BellCurve
            movement={movement}
            profile={profile}
            value={latest?.value}
          />
          <div className="mt-3 grid grid-cols-2 md:grid-cols-4 gap-2.5">
            <Stat label="Mean" value={formatValue(movement.unit, meanSd(movement, profile).mean)} emoji="🎯" />
            <Stat label="Median" value={formatValue(movement.unit, percentileToValue(movement, 50, profile))} emoji="📍" />
            <Stat
              label="Sample"
              value={
                movement.sampleSize
                  ? `${movement.sampleSize.toLocaleString()}`
                  : "—"
              }
              emoji="👥"
            />
            <Stat
              label="Bracket"
              value={`${profile.sex === "male" ? "M" : "F"} · ${ageBracket(profile.age)}`}
              emoji="🧭"
            />
          </div>
        </div>

        {/* Your latest */}
        {latest && (
          <div className="px-6 mt-5">
            <div
              className="rounded-2xl p-4 flex items-center justify-between gap-4 border"
              style={{ background: t.tint, borderColor: t.border }}
            >
              <div>
                <div className="text-xs uppercase tracking-wide" style={{ color: t.text }}>
                  Your latest
                </div>
                <div className="mono tnum text-2xl font-bold mt-0.5">
                  {formatValue(movement.unit, latest.value)}
                </div>
                <div className="text-xs text-text-3 mono tnum mt-0.5">
                  {formatDate(latest.date)}
                </div>
              </div>
              <div className="text-right">
                <div className="text-xs uppercase tracking-wide" style={{ color: t.text }}>
                  Percentile
                </div>
                <div
                  key={justAddedKey}
                  className="mono tnum text-3xl font-bold pop"
                  style={{ color: barColor(latestPct ?? 0) }}
                >
                  {Math.round(latestPct ?? 0)}
                  <span className="text-base align-top ml-0.5">th</span>
                </div>
                <div className="text-xs text-text-3">
                  better than {Math.round(latestPct ?? 0)}%
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Quick log form */}
        <div className="px-6 mt-5">
          <h3 className="font-semibold text-sm mb-2 flex items-center gap-1.5">
            <span aria-hidden>✏️</span>{" "}
            {latest ? "Log a new score" : "Log your first score"}
          </h3>
          <form
            onSubmit={submit}
            className="grid grid-cols-1 md:grid-cols-12 gap-3"
          >
            <label className="md:col-span-5 block">
              <span className="block text-xs text-text-2 mb-1">Score</span>
              <div className="flex items-center border border-border rounded-xl bg-surface overflow-hidden focus-within:border-text-2">
                <input
                  type="text"
                  inputMode={movement.unit === "sec" ? "text" : "decimal"}
                  value={valueStr}
                  onChange={(e) => setValueStr(e.target.value)}
                  placeholder={placeholderFor(movement.unit)}
                  className="mono px-3 py-2 w-full"
                  autoFocus
                  autoComplete="off"
                />
                <span className="text-text-3 text-sm pr-3">
                  {movement.unit}
                </span>
              </div>
            </label>
            <label className="md:col-span-4 block">
              <span className="block text-xs text-text-2 mb-1">Date</span>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="mono w-full px-3 py-2 border border-border rounded-xl bg-surface"
              />
            </label>
            <div className="md:col-span-3 flex flex-col justify-end">
              <button
                type="submit"
                className="bg-text text-bg px-4 py-2 rounded-xl font-medium hover:bg-text-2 transition-colors"
              >
                Save 🚀
              </button>
            </div>
            {error && (
              <div className="md:col-span-12 text-sm text-low">{error}</div>
            )}
          </form>
        </div>

        {/* History for this movement */}
        {sorted.length > 0 && (
          <div className="px-6 mt-6 mb-6">
            <h3 className="font-semibold text-sm mb-2 flex items-center gap-1.5">
              <span aria-hidden>📜</span> Your history
            </h3>
            <div className="rounded-2xl border border-border overflow-hidden bg-surface">
              {sorted.map((e, i) => {
                const pct = valueToPercentile(movement, e.value, profile);
                return (
                  <div
                    key={e.id}
                    className={`flex items-center px-3 py-2.5 text-sm ${
                      i !== sorted.length - 1
                        ? "border-b border-border"
                        : ""
                    }`}
                  >
                    <div className="mono tnum text-text-2 w-24 text-xs">
                      {formatDate(e.date)}
                    </div>
                    <div className="mono tnum w-24 font-medium">
                      {formatValue(movement.unit, e.value)}
                    </div>
                    <div className="flex-1 mx-3">
                      <div className="h-1.5 w-full bg-surface-2 rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${Math.max(2, pct)}%`,
                            background: barColor(pct),
                          }}
                        />
                      </div>
                    </div>
                    <div
                      className="mono tnum w-12 text-right font-semibold"
                      style={{ color: barColor(pct) }}
                    >
                      {Math.round(pct)}th
                    </div>
                    <button
                      onClick={() => onRemove(e.id)}
                      aria-label="Delete"
                      className="text-text-3 hover:text-low ml-2"
                    >
                      ×
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function Stat({
  label,
  value,
  emoji,
}: {
  label: string;
  value: string;
  emoji?: string;
}) {
  return (
    <div className="rounded-xl border border-border bg-surface px-3 py-2">
      <div className="text-[10px] uppercase tracking-wide text-text-3 flex items-center gap-1">
        {emoji && <span aria-hidden>{emoji}</span>}
        {label}
      </div>
      <div className="mono tnum text-sm font-semibold mt-0.5">{value}</div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
//  Bell curve
// ─────────────────────────────────────────────────────────────────────────────

function BellCurve({
  movement,
  profile,
  value,
}: {
  movement: MovementDef;
  profile: Profile;
  value?: number;
}) {
  const W = 680;
  const H = 220;
  const padX = 36;
  const padTop = 16;
  const padBottom = 38;

  const N = 161;
  const zMin = -3.5;
  const zMax = 3.5;
  const peak = 1 / Math.sqrt(2 * Math.PI);

  const points: { z: number; d: number }[] = [];
  for (let i = 0; i < N; i++) {
    const z = zMin + (i / (N - 1)) * (zMax - zMin);
    const d = (1 / Math.sqrt(2 * Math.PI)) * Math.exp((-z * z) / 2);
    points.push({ z, d });
  }

  const xOf = (z: number) => padX + ((z - zMin) / (zMax - zMin)) * (W - 2 * padX);
  const yOf = (d: number) => padTop + (1 - d / (peak * 1.05)) * (H - padTop - padBottom);
  const baseY = H - padBottom;

  const curvePath = points
    .map((p, i) => `${i === 0 ? "M" : "L"} ${xOf(p.z).toFixed(2)} ${yOf(p.d).toFixed(2)}`)
    .join(" ");
  const fillPath =
    `M ${xOf(zMin).toFixed(2)} ${baseY.toFixed(2)} ` +
    points.map((p) => `L ${xOf(p.z).toFixed(2)} ${yOf(p.d).toFixed(2)}`).join(" ") +
    ` L ${xOf(zMax).toFixed(2)} ${baseY.toFixed(2)} Z`;

  const userZ = value !== undefined ? computeZ(movement, value, profile) : null;
  const userPct = value !== undefined ? valueToPercentile(movement, value, profile) : null;

  let shadedPath: string | null = null;
  if (userZ !== null) {
    const seg = movement.higherIsBetter
      ? points.filter((p) => p.z <= userZ)
      : points.filter((p) => p.z >= userZ);
    if (seg.length > 1) {
      const first = seg[0];
      const last = seg[seg.length - 1];
      shadedPath =
        `M ${xOf(first.z).toFixed(2)} ${baseY.toFixed(2)} ` +
        seg.map((p) => `L ${xOf(p.z).toFixed(2)} ${yOf(p.d).toFixed(2)}`).join(" ") +
        ` L ${xOf(last.z).toFixed(2)} ${baseY.toFixed(2)} Z`;
    }
  }

  const tickPctiles = [10, 25, 50, 75, 90];
  const ticks = tickPctiles.map((p) => {
    const v = percentileToValue(movement, p, profile);
    const z = computeZ(movement, v, profile);
    return { p, v, z };
  });

  const t = CAT_THEME[movement.modality];
  const accent = t.solid;
  const gradId = `bcgrad-${movement.id}`;

  return (
    <div className="relative">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full h-auto block"
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label={`Population distribution for ${movement.name}`}
      >
        <defs>
          <linearGradient id={gradId} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor={accent} stopOpacity={0.42} />
            <stop offset="100%" stopColor={accent} stopOpacity={0.06} />
          </linearGradient>
        </defs>
        {/* Soft full distribution */}
        <path d={fillPath} fill={`url(#${gradId})`} fillOpacity={0.5} />
        {/* "Better-than" shading */}
        {shadedPath && <path d={shadedPath} fill={accent} fillOpacity={0.55} />}
        {/* Curve */}
        <path d={curvePath} fill="none" stroke={accent} strokeWidth={2} />
        {/* Baseline */}
        <line x1={padX} x2={W - padX} y1={baseY} y2={baseY} stroke="var(--color-border-2)" strokeWidth={1} />
        {/* Tick marks & labels */}
        {ticks.map((tk) => {
          const x = xOf(tk.z);
          return (
            <g key={tk.p}>
              <line x1={x} x2={x} y1={baseY} y2={baseY + 4} stroke="var(--color-text-3)" strokeWidth={1} />
              <text x={x} y={baseY + 14} textAnchor="middle" fontSize={9.5} fill="var(--color-text-3)" fontFamily="var(--font-mono)">
                {tk.p}th
              </text>
              <text x={x} y={baseY + 26} textAnchor="middle" fontSize={10} fill="var(--color-text-2)" fontFamily="var(--font-mono)">
                {formatValue(movement.unit, tk.v)}
              </text>
            </g>
          );
        })}

        {userZ !== null && userPct !== null && (
          <g>
            <line x1={xOf(userZ)} x2={xOf(userZ)} y1={padTop + 16} y2={baseY} stroke={accent} strokeWidth={2} />
            <circle
              cx={xOf(userZ)}
              cy={yOf((1 / Math.sqrt(2 * Math.PI)) * Math.exp((-userZ * userZ) / 2))}
              r={5}
              fill={accent}
              stroke="var(--color-bg)"
              strokeWidth={2}
            />
            <g>
              <rect x={xOf(userZ) - 42} y={padTop - 2} width={84} height={22} rx={11} fill={accent} />
              <text x={xOf(userZ)} y={padTop + 13} textAnchor="middle" fontSize={11.5} fill="#fff" fontFamily="var(--font-mono)" fontWeight={700}>
                You · {Math.round(userPct)}th
              </text>
            </g>
          </g>
        )}
      </svg>

      <p className="text-xs text-text-2 mt-2">
        Population distribution of{" "}
        <span className="font-medium text-text">{movement.name}</span> for{" "}
        <span className="font-medium text-text">
          {profile.sex === "male" ? "men" : "women"}, age {ageBracket(profile.age)}
        </span>
        {value !== undefined && userPct !== null && (
          <>
            . You scored {movement.higherIsBetter ? "better" : "faster"} than{" "}
            <span className="text-text font-semibold mono tnum">
              {Math.round(userPct)}%
            </span>{" "}
            of this group.
          </>
        )}
      </p>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
//  Standards tab
// ─────────────────────────────────────────────────────────────────────────────

function StandardsTab({ profile }: { profile: Profile }) {
  const [filter, setFilter] = useState<"all" | ModalityKey>("all");
  const cols = [25, 50, 75, 90, 95];

  const grouped = useMemo(() => {
    const map = new Map<ModalityKey, MovementDef[]>();
    for (const mv of MOVEMENTS) {
      if (filter !== "all" && !modalitiesOf(mv).includes(filter)) continue;
      if (!map.has(mv.modality)) map.set(mv.modality, []);
      map.get(mv.modality)!.push(mv);
    }
    return map;
  }, [filter]);

  return (
    <div className="pt-6 fade-in">
      <h1 className="text-2xl md:text-3xl font-bold tracking-tight flex items-center gap-2">
        <span aria-hidden>📐</span> Standards
      </h1>
      <p className="text-text-2 text-[15px] mt-1">
        Percentile thresholds for{" "}
        <span className="text-text font-medium">
          {profile.sex === "male" ? "men" : "women"}, age {ageBracket(profile.age)}
        </span>
        . Hit a 75th score and you&apos;re ahead of 75% of the bracket.
      </p>

      <div className="mt-4 flex flex-wrap gap-1.5">
        <Chip active={filter === "all"} onClick={() => setFilter("all")}>
          All
        </Chip>
        {MODALITIES.map((m) => {
          const t = CAT_THEME[m.key];
          return (
            <Chip
              key={m.key}
              active={filter === m.key}
              onClick={() => setFilter(m.key)}
              tint={t.tint}
              border={t.border}
              activeBg={t.solid}
              emoji={t.emoji}
            >
              {m.label}
            </Chip>
          );
        })}
      </div>

      <div className="mt-5 space-y-5">
        {[...grouped.entries()].map(([modKey, list]) => {
          const t = CAT_THEME[modKey];
          return (
            <section
              key={modKey}
              className="rounded-2xl border overflow-hidden"
              style={{ borderColor: t.border }}
            >
              <header
                className="px-4 py-2.5 flex items-center gap-2 border-b"
                style={{ background: t.tint, borderColor: t.border, color: t.text }}
              >
                <span aria-hidden className="text-base">{t.emoji}</span>
                <h3 className="font-semibold">{modalityLabel(modKey)}</h3>
                <span className="text-xs ml-auto text-text-2">
                  {list.length} movement{list.length === 1 ? "" : "s"}
                </span>
              </header>
              <div className="hidden md:grid grid-cols-[1.6fr_repeat(5,1fr)] text-xs text-text-2 px-4 py-2 bg-surface border-b border-border">
                <div>Movement</div>
                {cols.map((c) => (
                  <div key={c} className="text-right">
                    {c}th %ile
                  </div>
                ))}
              </div>
              {list.map((mv, i) => (
                <div
                  key={mv.id}
                  className={`md:grid md:grid-cols-[1.6fr_repeat(5,1fr)] items-center px-4 py-2.5 text-sm ${
                    i !== list.length - 1 ? "border-b border-border" : ""
                  } hover:bg-surface-2`}
                >
                  <div className="flex items-center gap-2 mb-2 md:mb-0">
                    <span aria-hidden className="text-base">
                      {emojiFor(mv)}
                    </span>
                    <span className="font-medium">{mv.name}</span>
                  </div>
                  {cols.map((c) => {
                    const v = percentileToValue(mv, c, profile);
                    return (
                      <div key={c} className="md:text-right mono tnum">
                        <span className="md:hidden text-text-3 mr-2">{c}th</span>
                        {formatValue(mv.unit, v)}
                      </div>
                    );
                  })}
                </div>
              ))}
            </section>
          );
        })}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
//  Profile tab
// ─────────────────────────────────────────────────────────────────────────────

function ProfileTab({
  profile,
  setProfile,
  entries,
  result,
  onClear,
}: {
  profile: Profile;
  setProfile: (p: Profile) => void;
  entries: Entry[];
  result: ReturnType<typeof computeRating>;
  onClear: () => void;
}) {
  const filled = result.modalities.filter((m) => m.percentile !== null).length;
  const since = profile.startedAt ? new Date(profile.startedAt) : new Date();

  return (
    <div className="pt-6 fade-in">
      <h1 className="text-2xl md:text-3xl font-bold tracking-tight flex items-center gap-2">
        <span aria-hidden>👤</span> Profile
      </h1>
      <p className="text-text-2 text-[15px] mt-1">
        Set your bracket and see your totals. Everything stays on this device.
      </p>

      {/* Stats — colorful */}
      <div className="mt-5 grid grid-cols-2 md:grid-cols-4 gap-3">
        <BigStat
          label="Rating"
          value={
            result.rating === null
              ? "—"
              : `${result.estimated ? "~" : ""}${Math.round(result.rating)}`
          }
          sub={result.rating === null ? "no data" : grade(result.rating)}
          theme="aerobic"
          emoji="📊"
        />
        <BigStat
          label="Entries"
          value={entries.length.toString()}
          sub={entries.length === 1 ? "score logged" : "scores logged"}
          theme="strength"
          emoji="📝"
        />
        <BigStat
          label="Categories"
          value={`${filled}/6`}
          sub={filled === 6 ? "all covered ✨" : "covered"}
          theme="vo2"
          emoji="🎯"
        />
        <BigStat
          label="Since"
          value={since.toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
          })}
          sub={since.getFullYear().toString()}
          theme="body"
          emoji="🌱"
        />
      </div>

      {/* Settings */}
      <section className="mt-8">
        <h2 className="text-lg font-semibold mb-3 flex items-center gap-2">
          <span aria-hidden>⚙️</span> Settings
        </h2>
        <div className="rounded-2xl border border-border bg-surface p-5 grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-5">
          <FieldRow label="Display name" hint="Shown only to you.">
            <input
              type="text"
              value={profile.name ?? ""}
              onChange={(e) =>
                setProfile({ ...profile, name: e.target.value || undefined })
              }
              placeholder="Optional"
              className="w-full px-3 py-2 border border-border rounded-xl bg-bg"
            />
          </FieldRow>

          <FieldRow label="Age" hint="Used to scale standards by bracket.">
            <input
              type="number"
              min={14}
              max={90}
              value={profile.age}
              onChange={(e) =>
                setProfile({
                  ...profile,
                  age: Math.max(
                    14,
                    Math.min(90, parseInt(e.target.value || "30", 10)),
                  ),
                })
              }
              className="mono w-24 px-3 py-2 border border-border rounded-xl bg-bg text-center"
            />
            <span className="text-text-3 text-sm ml-2">
              years (bracket {ageBracket(profile.age)})
            </span>
          </FieldRow>

          <FieldRow label="Sex">
            <Seg
              value={profile.sex}
              onChange={(v) => setProfile({ ...profile, sex: v })}
              options={[
                { value: "male", label: "Male" },
                { value: "female", label: "Female" },
              ]}
            />
          </FieldRow>

          <FieldRow label="Units">
            <Seg
              value={profile.units}
              onChange={(v) => setProfile({ ...profile, units: v })}
              options={[
                { value: "metric", label: "kg" },
                { value: "imperial", label: "lb" },
              ]}
            />
          </FieldRow>

          <FieldRow label="Bodyweight" hint="Optional. Used for body comp.">
            <input
              type="number"
              min={30}
              max={250}
              step={0.1}
              value={profile.bodyweightKg ?? ""}
              onChange={(e) =>
                setProfile({
                  ...profile,
                  bodyweightKg: e.target.value
                    ? parseFloat(e.target.value)
                    : undefined,
                })
              }
              placeholder="—"
              className="mono w-28 px-3 py-2 border border-border rounded-xl bg-bg text-center"
            />
            <span className="text-text-3 text-sm ml-2">kg</span>
          </FieldRow>
        </div>
      </section>

      {/* Danger zone */}
      <section className="mt-8">
        <h2 className="text-lg font-semibold mb-3 flex items-center gap-2">
          <span aria-hidden>🧹</span> Reset
        </h2>
        <div className="rounded-2xl border border-border bg-surface p-5 flex items-center justify-between gap-4 flex-wrap">
          <div>
            <div className="font-medium">Erase all entries</div>
            <div className="text-sm text-text-2">
              Remove every score on this device. Profile is kept.
            </div>
          </div>
          <button
            onClick={() => {
              if (confirm("Delete all entries? This can't be undone.")) onClear();
            }}
            disabled={entries.length === 0}
            className="px-3 py-2 rounded-xl border border-low text-low hover:bg-low hover:text-bg disabled:opacity-40 disabled:cursor-not-allowed text-sm font-medium"
          >
            Clear data
          </button>
        </div>
      </section>
    </div>
  );
}

function BigStat({
  label,
  value,
  sub,
  theme,
  emoji,
}: {
  label: string;
  value: string;
  sub?: string;
  theme: ModalityKey;
  emoji?: string;
}) {
  const t = CAT_THEME[theme];
  return (
    <div
      className="rounded-2xl border p-4 relative overflow-hidden"
      style={{ background: t.tint, borderColor: t.border }}
    >
      <div className="text-xs uppercase tracking-wider flex items-center gap-1.5" style={{ color: t.text }}>
        {emoji && <span aria-hidden>{emoji}</span>}
        {label}
      </div>
      <div className="mono tnum text-3xl font-bold leading-tight mt-1.5" style={{ color: t.text }}>
        {value}
      </div>
      {sub && <div className="text-xs text-text-2 mt-0.5">{sub}</div>}
    </div>
  );
}

function FieldRow({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <div className="text-sm font-medium mb-1.5">{label}</div>
      <div className="flex items-center">{children}</div>
      {hint && <div className="text-xs text-text-3 mt-1">{hint}</div>}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
//  Shared
// ─────────────────────────────────────────────────────────────────────────────

function Seg<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string }[];
}) {
  return (
    <div className="inline-flex border border-border rounded-xl overflow-hidden text-sm">
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            className={`px-3 py-1.5 ${
              active ? "bg-text text-bg" : "text-text-2 hover:bg-surface-2"
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

function barColor(p: number) {
  if (p >= 75) return "var(--color-good)";
  if (p >= 50) return "var(--color-text)";
  if (p >= 30) return "var(--color-mid)";
  return "var(--color-low)";
}

function placeholderFor(unit: string) {
  switch (unit) {
    case "kg": return "140";
    case "lb": return "315";
    case "reps": return "12";
    case "rounds": return "18";
    case "sec": return "3:24";
    case "cal": return "30";
    case "%": return "14.5";
    default: return "";
  }
}

function ageBracket(age: number) {
  const lo = Math.floor(age / 5) * 5;
  return `${lo}–${lo + 4}`;
}

function formatDate(iso: string) {
  const [y, m, d] = iso.split("-").map((s) => parseInt(s, 10));
  if (!y || !m || !d) return iso;
  const months = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  return `${months[m - 1]} ${d}, ${(y % 100).toString().padStart(2, "0")}`;
}

function Footer() {
  return (
    <footer className="mt-auto py-6 border-t border-border text-xs text-text-3 mx-auto w-full max-w-[980px] px-5 md:px-8 flex flex-wrap justify-between gap-2">
      <span>Saved locally · No account · Built for fun 💙</span>
      <span>v0.4</span>
    </footer>
  );
}
