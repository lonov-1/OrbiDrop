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

type Row = { name: string; score: number; biggest: number; player_key: string; created_at: string }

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
    .limit(300)
  if (range === "week") query = query.gte("created_at", weekStartVienna())
  const { data, error } = await query
  if (error) return NextResponse.json({ offline: true, entries: [], error: error.message }, { status: 503 })
  return NextResponse.json({ offline: false, entries: publicEntries(topPerPlayer((data || []) as Row[]), callerPlayerKey(req)) })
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

  const { error } = await admin.supabase.from("planet_scores").insert({
    name, score, biggest, player_key: playerKey,
  })
  if (error) return NextResponse.json({ offline: true, error: error.message }, { status: 503 })

  const { data } = await admin.supabase
    .from("planet_scores")
    .select("name,score,biggest,player_key,created_at")
    .order("score", { ascending: false })
    .limit(1000)
  const ranked = topPerPlayer((data || []) as Row[], 1000)
  const idx = ranked.findIndex((r) => r.player_key === playerKey)
  return NextResponse.json({ offline: false, rank: idx >= 0 ? idx + 1 : null })
}
