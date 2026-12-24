import { ImageResponse } from "next/og"
import { getDailyChallenge } from "@/lib/dailyChallenge"

export const alt = "Orbidrop – daily skill game"
export const size = { width: 1200, height: 630 }
export const contentType = "image/png"
// Regenerate at most hourly so the day number / target stay current.
export const revalidate = 3600

const ORBS = [
  { x: 90, y: 430, r: 54, c: "#e63946" },
  { x: 210, y: 470, r: 44, c: "#f4a261" },
  { x: 320, y: 425, r: 60, c: "#e9c46a" },
  { x: 455, y: 475, r: 42, c: "#2a9d8f" },
  { x: 565, y: 430, r: 56, c: "#4361ee" },
  { x: 695, y: 472, r: 44, c: "#7209b7" },
  { x: 805, y: 428, r: 58, c: "#ef476f" },
  { x: 935, y: 470, r: 46, c: "#06d6a0" },
  { x: 1045, y: 432, r: 52, c: "#118ab2" }
]

export default function OpenGraphImage() {
  const { dayNumber, target } = getDailyChallenge()

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(160deg, #0b1320 0%, #102a43 55%, #134e4a 100%)",
          color: "#ffffff",
          fontFamily: "sans-serif",
          position: "relative"
        }}
      >
        <div style={{ display: "flex", fontSize: 34, letterSpacing: 6, color: "#7dd3c8" }}>
          DAILY SKILL GAME
        </div>
        <div style={{ display: "flex", fontSize: 128, fontWeight: 800, marginTop: 8 }}>
          Orbidrop #{dayNumber}
        </div>
        <div
          style={{
            display: "flex",
            fontSize: 52,
            fontWeight: 700,
            marginTop: 18,
            padding: "14px 44px",
            borderRadius: 999,
            background: "rgba(255,255,255,0.12)",
            border: "2px solid rgba(255,255,255,0.35)"
          }}
        >
          🎯 Today&apos;s target: {target} orbs
        </div>
        <div style={{ display: "flex", fontSize: 34, marginTop: 26, color: "#d7e3f4" }}>
          3 tries · best diff counts · can you beat your friends?
        </div>
        {ORBS.map((orb, i) => (
          <div
            key={i}
            style={{
              position: "absolute",
              left: orb.x - orb.r,
              top: orb.y - orb.r + 90,
              width: orb.r * 2,
              height: orb.r * 2,
              borderRadius: "50%",
              background: `radial-gradient(circle at 32% 30%, rgba(255,255,255,0.85), ${orb.c} 55%)`
            }}
          />
        ))}
      </div>
    ),
    size
  )
}
