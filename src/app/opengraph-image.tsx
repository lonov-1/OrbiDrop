import { ImageResponse } from "next/og"

export const alt = "Orbidrop – free planet merge game"
export const size = { width: 1200, height: 630 }
export const contentType = "image/png"

const PLANETS = [
  { x: 110, y: 470, r: 34, c: "#9a9aa5" },
  { x: 230, y: 450, r: 44, c: "#c1440e" },
  { x: 370, y: 465, r: 54, c: "#d9a441" },
  { x: 530, y: 445, r: 64, c: "#1d6fb8" },
  { x: 710, y: 460, r: 74, c: "#0e7490" },
  { x: 900, y: 440, r: 84, c: "#b45309" },
  { x: 1080, y: 430, r: 92, c: "#f97316" },
]

export default function OpenGraphImage() {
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
          background: "linear-gradient(160deg, #070b18 0%, #131a3a 60%, #1b2450 100%)",
          color: "#ffffff",
          fontFamily: "sans-serif",
          position: "relative",
        }}
      >
        <div style={{ display: "flex", fontSize: 34, letterSpacing: 6, color: "#a5b4fc" }}>
          PLANET MERGE GAME
        </div>
        <div style={{ display: "flex", fontSize: 128, fontWeight: 800, marginTop: 8 }}>Orbidrop</div>
        <div style={{ display: "flex", fontSize: 44, marginTop: 16, color: "#d7e3f4" }}>
          Drop planets · merge them · make the Sun
        </div>
        {PLANETS.map((p, i) => (
          <div
            key={i}
            style={{
              position: "absolute",
              left: p.x - p.r,
              top: p.y - p.r + 80,
              width: p.r * 2,
              height: p.r * 2,
              borderRadius: "50%",
              background: `radial-gradient(circle at 32% 30%, rgba(255,255,255,0.85), ${p.c} 55%)`,
            }}
          />
        ))}
      </div>
    ),
    size
  )
}
