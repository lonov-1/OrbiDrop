import { ImageResponse } from "next/og"
import { PLANETS } from "@/lib/planets"

export const dynamic = "force-dynamic"

const SIZE = { width: 1080, height: 1350 }

function parseIntParam(value: string | null, min: number, max: number): number | null {
  if (value === null) return null
  const n = Number(value)
  if (!Number.isInteger(n) || n < min || n > max) return null
  return n
}

/**
 * Shareable result image for the planet merge game (portrait,
 * social-friendly). Only result values travel in the query string —
 * no personal data, no daily, no target number.
 * /api/share-image?score=43000&biggest=9
 * biggest is the planet tier, Moon 0 to Sun 9.
 */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams
  const score = parseIntParam(params.get("score"), 0, 500000) ?? 0
  const tier = parseIntParam(params.get("biggest"), 0, 9) ?? 0
  const planet = PLANETS[tier]
  const fmt = (n: number) => n.toLocaleString("en-US")

  const face = (size: number) => (
    <div
      style={{
        display: "flex",
        position: "absolute",
        left: 0,
        top: 0,
        width: size,
        height: size,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <div style={{ display: "flex", gap: size * 0.3, marginTop: -size * 0.12 }}>
        {[0, 1].map((i) => (
          <div
            key={i}
            style={{
              display: "flex",
              width: size * 0.11,
              height: size * 0.15,
              borderRadius: "50%",
              background: "#2b2118",
            }}
          />
        ))}
      </div>
      <div
        style={{
          display: "flex",
          position: "absolute",
          left: size * 0.36,
          top: size * 0.58,
          width: size * 0.28,
          height: size * 0.16,
          borderBottom: `${Math.max(4, size * 0.035)}px solid #2b2118`,
          borderRadius: "50%",
        }}
      />
      {[0.14, 0.72].map((left) => (
        <div
          key={left}
          style={{
            display: "flex",
            position: "absolute",
            left: size * left,
            top: size * 0.52,
            width: size * 0.16,
            height: size * 0.1,
            borderRadius: "50%",
            background: "rgba(255,143,163,0.8)",
          }}
        />
      ))}
    </div>
  )

  const planetBall = (t: number, size: number, opacity: number) => {
    const p = PLANETS[t]
    return (
      <div
        key={t}
        style={{
          display: "flex",
          position: "relative",
          width: size,
          height: size,
          borderRadius: "50%",
          opacity,
          background: `radial-gradient(circle at 34% 30%, ${p.c1}, ${p.base} 58%, ${p.c2})`,
        }}
      >
        {face(size)}
      </div>
    )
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
          background: "linear-gradient(180deg, #0b1026 0%, #1b2450 100%)",
          color: "#ffffff",
          fontFamily: "Fredoka, sans-serif",
          position: "relative",
          padding: "64px 64px 56px",
        }}
      >
        <div style={{ display: "flex", fontSize: 118, fontWeight: 700 }}>Orbidrop</div>
        <div style={{ display: "flex", fontSize: 52, color: "#a5b4fc", marginTop: 6 }}>
          planet merge game
        </div>

        <div style={{ display: "flex", marginTop: 56 }}>{planetBall(tier, 470, 1)}</div>

        <div style={{ display: "flex", fontSize: 88, fontWeight: 700, marginTop: 48 }}>
          I made {planet.name}!
        </div>
        <div
          style={{
            display: "flex",
            fontSize: 76,
            fontWeight: 700,
            marginTop: 30,
            padding: "18px 64px",
            borderRadius: 999,
            background: "#ffb340",
            color: "#2a1800",
          }}
        >
          {fmt(score)} points
        </div>
        <div style={{ display: "flex", fontSize: 50, color: "#c7d2fe", marginTop: 34 }}>
          {tier >= 9 ? "Can you make the Sun too?" : "Can you make the Sun?"}
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "flex-end",
            gap: 18,
            marginTop: "auto",
          }}
        >
          {PLANETS.map((_, i) => planetBall(i, 44 + i * 6, i <= tier ? 1 : 0.3))}
        </div>
        <div style={{ display: "flex", fontSize: 46, fontWeight: 700, color: "#ffb340", marginTop: 26 }}>
          https://orbidrop.com
        </div>
      </div>
    ),
    SIZE
  )
}
