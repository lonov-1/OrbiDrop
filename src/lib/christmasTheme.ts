/**
 * Festive Christmas theme window (Europe/Vienna calendar dates, inclusive).
 * Active through 2027-01-01; from 2027-01-02 the original design returns
 * automatically — no manual switch-back needed.
 *
 * The layout inline script mirrors this check to set
 * `document.documentElement.dataset.christmas` before first paint
 * (no hydration mismatch, no flash of the original design).
 */
export const CHRISTMAS_THEME_START = "2026-12-01"
export const CHRISTMAS_THEME_END = "2027-01-01"

const viennaDateFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Vienna",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
})

/** Calendar date in Europe/Vienna as YYYY-MM-DD. */
export function viennaDateKey(now: Date = new Date()): string {
  return viennaDateFormat.format(now)
}

export function isChristmasThemeActive(now: Date = new Date()): boolean {
  const today = viennaDateKey(now)
  return today >= CHRISTMAS_THEME_START && today <= CHRISTMAS_THEME_END
}

/** Orbs in Christmas colours: warm red, pine green, gold, cream, berry. */
export const CHRISTMAS_BALL_COLORS = [
  "#c1272d",
  "#1e6b3a",
  "#d4a017",
  "#f3e5c3",
  "#8e2434",
] as const

export const CHRISTMAS_CONFETTI_COLORS = ["#c1272d", "#1e6b3a", "#d4a017"]
