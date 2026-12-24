import { ImageResponse } from "next/og"
import { isChristmasThemeActive } from "@/lib/christmasTheme"

export const dynamic = "force-dynamic"

const SIZE = { width: 1080, height: 1350 }

function parseIntParam(value: string | null, min: number, max: number): number | null {
  if (value === null) return null
  const n = Number(value)
  if (!Number.isInteger(n) || n < min || n > max) return null
  return n
}

const ORBS_NORMAL = ["#e63946", "#f4a261", "#e9c46a", "#2a9d8f", "#4361ee", "#7209b7", "#ef476f", "#06d6a0"]
const ORBS_CHRISTMAS = ["#c1272d", "#d4a017", "#f3e5c3", "#8e2434", "#c1272d", "#d4a017", "#f3e5c3", "#8e2434"]

/**
 * Shareable result image (portrait, social-friendly).
 * Only result values travel in the query string — no personal data.
 * /api/share-image?day=271&target=158&counts=174,150,161&best=8&pct=72
 */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams
  const day = parseIntParam(params.get("day"), 1, 100000) ?? 0
  const target = parseIntParam(params.get("target"), 1, 1000) ?? 0
  const best = parseIntParam(params.get("best"), 0, 2000)
  const pct = parseIntParam(params.get("pct"), 1, 99)
  const counts = (params.get("counts") ?? "")
    .split(",")
    .map((v) => parseIntParam(v, 0, 2000))
    .filter((v): v is number => v !== null)
    .slice(0, 3)

  const christmas = isChristmasThemeActive()
  const orbs = christmas ? ORBS_CHRISTMAS : ORBS_NORMAL
  const background = christmas
    ? "linear-gradient(165deg, #0c2417 0%, #0b2013 55%, #081a10 100%)"
    : "linear-gradient(160deg, #0b1320 0%, #102a43 55%, #134e4a 100%)"
  const accent = christmas ? "#d4a017" : "#7dd3c8"
  const cardBg = christmas ? "rgba(212,160,23,0.12)" : "rgba(255,255,255,0.10)"
  const cardBorder = christmas ? "rgba(212,160,23,0.45)" : "rgba(255,255,255,0.30)"

  const diffLabel = (count: number) => {
    const diff = count - target
    if (diff === 0) return "exact!"
    return diff > 0 ? `+${diff} over` : `${diff} under`
  }
  const diffColor = (count: number) => {
    const abs = Math.abs(count - target)
    if (abs === 0) return "#06d6a0"
    if (abs <= 5) return "#e9c46a"
    if (abs <= 15) return "#f4a261"
    return "#ef476f"
  }

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          background,
          color: "#ffffff",
          fontFamily: "sans-serif",
          position: "relative",
          padding: "64px 64px 120px",
        }}
      >
        <div style={{ display: "flex", fontSize: 34, letterSpacing: 8, color: accent }}>
          {christmas ? "🎄 DAILY SKILL GAME 🎄" : "DAILY SKILL GAME"}
        </div>
        <div style={{ display: "flex", fontSize: 104, fontWeight: 800, marginTop: 14 }}>
          Orbidrop #{day}
        </div>
        <div
          style={{
            display: "flex",
            fontSize: 46,
            fontWeight: 700,
            marginTop: 26,
            padding: "16px 48px",
            borderRadius: 999,
            background: cardBg,
            border: `2px solid ${cardBorder}`,
          }}
        >
          🎯 Target: {target} orbs
        </div>

        <div style={{ display: "flex", flexDirection: "column", width: "100%", marginTop: 56, gap: 22 }}>
          {counts.map((count, i) => (
            <div
              key={i}
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "26px 40px",
                borderRadius: 28,
                background: cardBg,
                border: `2px solid ${cardBorder}`,
              }}
            >
              <div style={{ display: "flex", fontSize: 42, color: "#d7e3f4" }}>Round {i + 1}</div>
              <div style={{ display: "flex", fontSize: 64, fontWeight: 800 }}>{count}</div>
              <div style={{ display: "flex", fontSize: 42, fontWeight: 700, color: diffColor(count) }}>
                {diffLabel(count)}
              </div>
            </div>
          ))}
        </div>

        {best !== null && (
          <div style={{ display: "flex", fontSize: 58, fontWeight: 800, marginTop: 52, color: accent }}>
            ⭐ Best diff: {best}
          </div>
        )}
        {pct !== null && (
          <div style={{ display: "flex", fontSize: 42, marginTop: 18, color: "#d7e3f4" }}>
            🌍 Beat {pct}% of players today
          </div>
        )}

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            marginTop: "auto",
          }}
        >
          <div style={{ display: "flex", fontSize: 46, fontWeight: 700 }}>
            Can you beat my best diff{best !== null ? ` of ${best}` : ""}?
          </div>
          <div style={{ display: "flex", fontSize: 44, marginTop: 16, color: accent, fontWeight: 700 }}>
            orbidrop.com
          </div>
        </div>

        {orbs.map((c, i) => (
          <div
            key={i}
            style={{
              position: "absolute",
              left: 40 + i * 122,
              bottom: 28 + (i % 2) * 26,
              width: 54,
              height: 54,
              borderRadius: "50%",
              background: `radial-gradient(circle at 32% 30%, rgba(255,255,255,0.85), ${c} 55%)`,
              opacity: 0.9,
            }}
          />
        ))}
      </div>
    ),
    SIZE
  )
}
