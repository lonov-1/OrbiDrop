import { NextResponse } from "next/server"
import { tryGetSupabaseAdmin } from "@/lib/supabaseServer"

export const dynamic = "force-dynamic"

const BLOCKED = ["fuck", "shit", "bitch", "nigger", "hitler", "arsch", "fotze", "hurensohn"]

function cleanName(raw: unknown): string | null {
  if (typeof raw !== "string") return null
  const name = raw.trim().replace(/\s+/g, " ").slice(0, 16)
  if (name.length < 2) return null
  if (!/^[\p{L}\p{N} _.\-]+$/u.test(name)) return null
  const lower = name.toLowerCase()
  if (BLOCKED.some((w) => lower.includes(w))) return null
  return name
}

function weekStartVienna(): string {
  // Monday 00:00 Europe/Vienna, returned as ISO instant (approximation via
  // the Vienna wall-clock date; good enough for a weekly hobby leaderboard).
  const now = new Date()
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Vienna",
    year: "numeric", month: "2-digit", day: "2-digit", weekday: "short",
  }).formatToParts(now)
  const get = (t: string) => parts.find((p) => p.type === t)?.value || ""
  const weekday = get("weekday")
  const offset = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].indexOf(weekday)
  const date = new Date(Date.UTC(Number(get("year")), Number(get("month")) - 1, Number(get("day"))))
  date.setUTCDate(date.getUTCDate() - (offset < 0 ? 0 : offset))
  return date.toISOString()
}

type Row = { id?: string; name: string; score: number; biggest: number; player_key: string; created_at: string }

// The caller's own player key arrives in a header (never in the URL, so it
// does not end up in logs) and is only used to flag their own entry. Other
// players' keys never leave the server.
function callerPlayerKey(req: Request): string {
  const raw = req.headers.get("x-orbidrop-player-key") || ""
  return /^[A-Za-z0-9\-]{8,64}$/.test(raw) ? raw : ""
}

function publicEntries(rows: Row[], callerKey: string) {
  return rows.map((row) => ({
    name: row.name,
    score: row.score,
    biggest: row.biggest,
    created_at: row.created_at,
    mine: !!callerKey && row.player_key === callerKey,
  }))
}

function topPerPlayer(rows: Row[], limit = 10) {
  const seen = new Set<string>()
  const out: Row[] = []
  for (const row of rows) {
    const key = row.player_key || row.name.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    out.push(row)
    if (out.length >= limit) break
  }
  return out
}

export async function GET(req: Request) {
  const admin = tryGetSupabaseAdmin()
  if (!admin.ok) return NextResponse.json({ offline: true, entries: [] }, { status: 503 })
  const range = new URL(req.url).searchParams.get("range") === "week" ? "week" : "all"
  let query = admin.supabase
    .from("planet_scores")
    .select("name,score,biggest,player_key,created_at")
    .order("score", { ascending: false })
    .limit(1000)
  if (range === "week") query = query.gte("created_at", weekStartVienna())
  const { data, error } = await query
  if (error) return NextResponse.json({ offline: true, entries: [], error: error.message }, { status: 503 })
  return NextResponse.json({ offline: false, entries: publicEntries(topPerPlayer((data || []) as Row[], 10), callerPlayerKey(req)) })
}

export async function POST(req: Request) {
  const admin = tryGetSupabaseAdmin()
  if (!admin.ok) return NextResponse.json({ offline: true }, { status: 503 })
  let body: Record<string, unknown>
  try { body = await req.json() } catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }) }
  const name = cleanName(body.name)
  const score = Number(body.score)
  const biggest = Number(body.biggest)
  const playerKey = typeof body.player_key === "string" ? body.player_key.slice(0, 64) : ""
  if (!name) return NextResponse.json({ error: "Invalid name" }, { status: 400 })
  if (!Number.isInteger(score) || score < 0 || score > 500000) return NextResponse.json({ error: "Invalid score" }, { status: 400 })
  if (!Number.isInteger(biggest) || biggest < 0 || biggest > 9) return NextResponse.json({ error: "Invalid planet" }, { status: 400 })
  if (!/^[A-Za-z0-9\-]{8,64}$/.test(playerKey)) return NextResponse.json({ error: "Invalid player" }, { status: 400 })

  // Scores are saved automatically after every game, so this must not
  // add a row per game. Each player keeps at most two rows in the
  // existing planet_scores table (no schema change needed):
  //   * their all-time best row, and
  //   * if that best is from an earlier week, a second row holding
  //     their best score of the current week (created_at inside the
  //     week), so the weekly board stays correct even when this
  //     week's best is below the all-time best.
  // A new all-time best updates the all-time row and stamps it with
  // now(), which also makes it the current-week entry, so the second
  // row becomes redundant and is removed. Legacy duplicate rows from
  // the old insert-per-game behaviour are cleaned up for this player
  // on their next save. Two tabs saving at the same moment could
  // briefly create an extra row; the next save removes it again.
  const nowIso = new Date().toISOString()
  const weekStart = weekStartVienna()
  const { data: existingData, error: existingError } = await admin.supabase
    .from("planet_scores")
    .select("id,name,score,biggest,player_key,created_at")
    .eq("player_key", playerKey)
    .order("score", { ascending: false })
    .limit(1000)
  if (existingError) return NextResponse.json({ offline: true, error: existingError.message }, { status: 503 })
  const rows = ((existingData || []) as Row[]).slice().sort((a, b) =>
    b.score - a.score || String(b.created_at).localeCompare(String(a.created_at)))
  const allBest = rows[0] || null
  const weekBest = rows.find((r) => r.created_at >= weekStart) || null

  let improvedAll = false
  let improvedWeek = false
  const keepIds = new Set<string>()
  const fail = (message: string) => NextResponse.json({ offline: true, error: message }, { status: 503 })

  if (!allBest) {
    const { error } = await admin.supabase.from("planet_scores").insert({
      name, score, biggest, player_key: playerKey, created_at: nowIso,
    })
    if (error) return fail(error.message)
    improvedAll = true
    improvedWeek = true
  } else if (score > allBest.score) {
    // New all-time best: reuse the best row, stamp it now (so it is
    // also this week's entry) and drop every other row of the player.
    if (allBest.id) keepIds.add(allBest.id)
    const { error } = await admin.supabase.from("planet_scores")
      .update({ name, score, biggest, created_at: nowIso })
      .eq("id", allBest.id)
    if (error) return fail(error.message)
    improvedAll = true
    improvedWeek = true
  } else if (!weekBest || score > weekBest.score) {
    // Not an all-time best, but the best of this week (or the first
    // score this week): keep the all-time row untouched and put the
    // weekly score in a second row, reusing a spare row if one exists.
    if (allBest.id) keepIds.add(allBest.id)
    const weekRow = weekBest && weekBest.id !== allBest.id
      ? weekBest
      : rows.find((r) => r.id !== allBest.id) || null
    if (weekRow?.id) {
      keepIds.add(weekRow.id)
      const { error } = await admin.supabase.from("planet_scores")
        .update({ name, score, biggest, created_at: nowIso })
        .eq("id", weekRow.id)
      if (error) return fail(error.message)
    } else {
      const { error } = await admin.supabase.from("planet_scores").insert({
        name, score, biggest, player_key: playerKey, created_at: nowIso,
      })
      if (error) return fail(error.message)
    }
    improvedWeek = true
  } else {
    // Neither best improved: keep the existing best rows as they are.
    if (allBest.id) keepIds.add(allBest.id)
    if (weekBest.id) keepIds.add(weekBest.id)
  }

  // A name change (or switching back to the guest name) renames the
  // kept best rows, so the player never appears under two names.
  const renameIds = rows
    .filter((r) => r.id && keepIds.has(r.id) && r.name !== name)
    .map((r) => r.id as string)
  // Rows updated above already carry the new name; renaming them again
  // is a harmless no-op, but skip it when nothing else needs it.
  if (renameIds.length > 0 && !improvedAll) {
    const { error } = await admin.supabase.from("planet_scores")
      .update({ name })
      .in("id", renameIds)
    if (error) return fail(error.message)
  }

  // Remove redundant rows of this player (legacy per-game inserts and
  // a weekly row made redundant by a new all-time best). Best effort:
  // if this fails, the score is still saved and the next save retries.
  const deleteIds = rows
    .filter((r) => r.id && !keepIds.has(r.id))
    .map((r) => r.id as string)
  if (deleteIds.length > 0) {
    await admin.supabase.from("planet_scores").delete().in("id", deleteIds)
  }

  const rankIn = async (range: "all" | "week") => {
    let query = admin.supabase
      .from("planet_scores")
      .select("name,score,biggest,player_key,created_at")
      .order("score", { ascending: false })
      .limit(1000)
    if (range === "week") query = query.gte("created_at", weekStart)
    const { data } = await query
    const ranked = topPerPlayer((data || []) as Row[], 1000)
    const idx = ranked.findIndex((r) => r.player_key === playerKey)
    return idx >= 0 ? idx + 1 : null
  }
  return NextResponse.json({
    offline: false,
    saved: true,
    name,
    rank: await rankIn("all"),
    weekRank: await rankIn("week"),
    improvedAll,
    improvedWeek,
    bestScore: Math.max(allBest?.score ?? 0, score),
    weekBestScore: Math.max(weekBest?.score ?? 0, score),
  })
}
