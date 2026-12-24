/**
 * Level mode: endless progression next to Daily and Practice.
 * Purely local (localStorage) — no server submission, no effect on the
 * daily challenge, streak, or stats.
 *
 * Difficulty curve (documented in the PR as well):
 * - Tolerance tightens in steps: ±10 (L1–2) → ±8 (L3–4) → ±6 (L5–6) →
 *   ±5 (L7–9) → ±4 (L10–12) → ±3 (L13–15) → ±2 (L16–18) → ±1 (L19–22) →
 *   exact (L23+).
 * - Target numbers grow from 60–95 (L1) by +3/level on the lower bound,
 *   capped at 130–165 from L25 on, so the jar never overfills
 *   (daily targets top out around 160).
 * - Orbs spawn faster: +2.5% per level, capped at 1.6× from L25 on.
 * - 3 attempts per level; failing restarts the same level with a new
 *   target, passing advances to the next level. Progress (current level,
 *   highest level reached, attempts, results) is stored locally.
 */

export const LEVEL_STORAGE_KEY = "orbidropLevelMode"
export const LEVEL_MAX_ATTEMPTS = 3

export type LevelStatus = "playing" | "passed" | "failed"

export type LevelResult = { count: number; diff: number }

export type LevelProgress = {
  level: number
  /** Highest level ever entered. */
  highest: number
  target: number
  attemptsUsed: number
  results: LevelResult[]
  status: LevelStatus
}

export function toleranceForLevel(level: number): number {
  if (level <= 2) return 10
  if (level <= 4) return 8
  if (level <= 6) return 6
  if (level <= 9) return 5
  if (level <= 12) return 4
  if (level <= 15) return 3
  if (level <= 18) return 2
  if (level <= 22) return 1
  return 0
}

/** Inclusive target range for a level: lower bound grows, then caps. */
export function targetRangeForLevel(level: number): { min: number; max: number } {
  const min = 60 + Math.min(70, Math.max(0, level - 1) * 3)
  return { min, max: min + 35 }
}

export function randomLevelTarget(level: number, rand: () => number = Math.random): number {
  const { min, max } = targetRangeForLevel(level)
  return min + Math.floor(rand() * (max - min + 1))
}

/** Spawn-rate multiplier for a level (1 = daily speed). */
export function spawnSpeedFactorForLevel(level: number): number {
  return 1 + Math.min(0.6, Math.max(0, level - 1) * 0.025)
}

export function freshLevelProgress(level: number, highest: number): LevelProgress {
  return {
    level,
    highest: Math.max(highest, level),
    target: randomLevelTarget(level),
    attemptsUsed: 0,
    results: [],
    status: "playing"
  }
}

function isFiniteNumber(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v)
}

/** Parse stored progress defensively; returns null on anything malformed. */
export function parseLevelProgress(raw: string | null): LevelProgress | null {
  if (!raw) return null
  try {
    const p = JSON.parse(raw) as Partial<LevelProgress>
    if (!isFiniteNumber(p.level) || p.level < 1) return null
    const level = Math.floor(p.level)
    const highest = isFiniteNumber(p.highest) ? Math.max(level, Math.floor(p.highest)) : level
    const { min, max } = targetRangeForLevel(level)
    const target =
      isFiniteNumber(p.target) && p.target >= min - 20 && p.target <= max + 20
        ? Math.floor(p.target)
        : randomLevelTarget(level)
    const results: LevelResult[] = Array.isArray(p.results)
      ? p.results
          .filter(
            (r): r is LevelResult =>
              !!r && isFiniteNumber(r.count) && isFiniteNumber(r.diff)
          )
          .slice(0, LEVEL_MAX_ATTEMPTS)
          .map(r => ({ count: Math.floor(r.count), diff: Math.floor(r.diff) }))
      : []
    const attemptsUsed = Math.min(
      LEVEL_MAX_ATTEMPTS,
      Math.max(results.length, isFiniteNumber(p.attemptsUsed) ? Math.floor(p.attemptsUsed) : 0)
    )
    const status: LevelStatus =
      p.status === "passed" || p.status === "failed" ? p.status : "playing"
    return { level, highest, target, attemptsUsed, results, status }
  } catch {
    return null
  }
}
