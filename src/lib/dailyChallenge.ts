/**
 * Daily challenge identity shared by server-rendered metadata / OG image.
 * Must stay in sync with the client game constants in GameCanvas.tsx
 * (GAME.startDate, GAME.minTarget, GAME.targetRange and the seed formula).
 */
const START_DATE = "2026-03-29"
const MIN_TARGET = 80
const TARGET_RANGE = 80

function diffDaysSinceStart(today = new Date()) {
  const [y, m, d] = START_DATE.split("-").map(Number)
  const startLocal = new Date(y, m - 1, d)
  const todayLocal = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  return Math.round((todayLocal.getTime() - startLocal.getTime()) / 86_400_000)
}

export function getDailyChallenge(today = new Date()) {
  const diffDays = diffDaysSinceStart(today)
  const seed = diffDays * 9301 + 49297
  const random = (seed % 233280) / 233280
  return {
    dayNumber: diffDays + 1,
    target: Math.floor(random * TARGET_RANGE) + MIN_TARGET
  }
}
