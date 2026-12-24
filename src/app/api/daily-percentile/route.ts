import { NextResponse } from "next/server"
import { tryGetSupabaseAdmin } from "@/lib/supabaseServer"

export const dynamic = "force-dynamic"

/** Below this many finished players the percentile is noise; client falls back to its estimate. */
const MIN_PLAYERS = 10
/** Safety cap so one request never scans an unbounded day. */
const MAX_ROWS = 20000

/**
 * GET ?date=YYYY-MM-DD&bestDiff=N
 * Real percentile from today's submitted attempts: each player's best diff
 * of the day counts once. Returns { percentile, players } or
 * { percentile: null, players } when there is not enough data yet.
 * No personal data is returned.
 */
export async function GET(req: Request) {
  try {
    const url = new URL(req.url)
    const day = url.searchParams.get("date")?.trim()
    const bestDiffParam = url.searchParams.get("bestDiff")
    const bestDiff = bestDiffParam === null ? NaN : Number(bestDiffParam)

    if (!day || !/^\d{4}-\d{2}-\d{2}$/.test(day) || !Number.isFinite(bestDiff) || bestDiff < 0) {
      return NextResponse.json({ percentile: null, players: 0 }, { status: 400 })
    }

    const admin = tryGetSupabaseAdmin()
    if (!admin.ok) {
      return NextResponse.json({ percentile: null, players: 0 }, { status: 503 })
    }

    const { data, error } = await admin.supabase
      .from("player_daily_attempts")
      .select("player_id,diff")
      .eq("day", day)
      .limit(MAX_ROWS)

    if (error || !data) {
      return NextResponse.json({ percentile: null, players: 0 }, { status: 500 })
    }

    const bestByPlayer = new Map<string, number>()
    for (const row of data) {
      const prev = bestByPlayer.get(row.player_id)
      if (prev === undefined || row.diff < prev) bestByPlayer.set(row.player_id, row.diff)
    }

    const players = bestByPlayer.size
    if (players < MIN_PLAYERS) {
      return NextResponse.json({ percentile: null, players })
    }

    let beaten = 0
    for (const diff of bestByPlayer.values()) {
      if (diff > bestDiff) beaten += 1
      else if (diff === bestDiff) beaten += 0.5
    }
    const percentile = Math.max(1, Math.min(99, Math.round((beaten / players) * 100)))

    return NextResponse.json({ percentile, players })
  } catch {
    return NextResponse.json({ percentile: null, players: 0 }, { status: 500 })
  }
}
