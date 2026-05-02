"use client";

import { useEffect, useState } from "react";
import type { Entry, Profile } from "./types";

const KEY_PROFILE = "crucible.profile.v1";
const KEY_ENTRIES = "crucible.entries.v1";

const DEFAULT_PROFILE: Profile = {
  age: 30,
  sex: "male",
  units: "metric",
  startedAt: Date.now(),
};

function read<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function write<T>(key: string, value: T) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* quota or disabled storage — silently ignore in mockup */
  }
}

export function useProfile(): [Profile, (p: Profile) => void] {
  const [profile, setProfile] = useState<Profile>(DEFAULT_PROFILE);
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => {
    setProfile(read(KEY_PROFILE, DEFAULT_PROFILE));
    setHydrated(true);
  }, []);
  useEffect(() => {
    if (hydrated) write(KEY_PROFILE, profile);
  }, [profile, hydrated]);
  return [profile, setProfile];
}

export function useEntries(): {
  entries: Entry[];
  add: (e: Omit<Entry, "id" | "createdAt">) => void;
  remove: (id: string) => void;
  clear: () => void;
} {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => {
    setEntries(read<Entry[]>(KEY_ENTRIES, []));
    setHydrated(true);
  }, []);
  useEffect(() => {
    if (hydrated) write(KEY_ENTRIES, entries);
  }, [entries, hydrated]);

  return {
    entries,
    add: (e) => {
      const full: Entry = {
        ...e,
        id: crypto.randomUUID?.() ?? String(Math.random()).slice(2),
        createdAt: Date.now(),
      };
      setEntries((prev) => [...prev, full]);
    },
    remove: (id) => setEntries((prev) => prev.filter((e) => e.id !== id)),
    clear: () => setEntries([]),
  };
}
