import { ImageResponse } from "next/og"

export const alt = "Orbidrop – free planet merge game: drop planets, merge them, make the Sun"
export const size = { width: 1200, height: 630 }
export const contentType = "image/png"

// Planet merge key art, matching the in-game share image: cute faced
// planets in tier order growing toward the Sun. Referenced with the
// versioned ?v=planet-merge-2 URL in page metadata so link-preview
// crawlers drop the old game's cached picture.
const PLANETS = [
  { x: 92, y: 528, r: 30, c: "#c9ccd6" },
  { x: 196, y: 516, r: 38, c: "#a9714b" },
  { x: 318, y: 522, r: 46, c: "#c1440e" },
  { x: 462, y: 512, r: 56, c: "#d9a441" },
  { x: 622, y: 518, r: 62, c: "#1d6fb8" },
  { x: 782, y: 508, r: 68, c: "#2743c7" },
  { x: 952, y: 500, r: 76, c: "#7fd4e6" },
  { x: 1108, y: 488, r: 88, c: "#f5a623" },
]

const STARS = [
  [70, 70], [210, 130], [360, 60], [520, 110], [690, 55], [845, 125],
  [1010, 70], [1130, 150], [150, 240], [1050, 265], [60, 360], [1150, 350],
]

function Face({ r }: { r: number }) {
  const eye = Math.max(4, r * 0.11)
  return (
    <div
      style={{
        display: "flex",
        position: "absolute",
        left: 0,
        top: 0,
        width: r * 2,
        height: r * 2,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <div style={{ display: "flex", gap: r * 0.55, marginTop: -r * 0.25 }}>
        {[0, 1].map((i) => (
          <div
            key={i}
            style={{
              display: "flex",
              width: eye,
              height: eye * 1.35,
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
          left: r * 0.72,
          top: r * 1.16,
          width: r * 0.56,
          height: r * 0.32,
          borderBottom: `${Math.max(3, r * 0.07)}px solid #2b2118`,
          borderRadius: "50%",
        }}
      />
      {[0.22, 1.48].map((left) => (
        <div
          key={left}
          style={{
            display: "flex",
            position: "absolute",
            left: r * left,
            top: r * 1.05,
            width: r * 0.32,
            height: r * 0.2,
            borderRadius: "50%",
            background: "rgba(255,143,163,0.8)",
          }}
        />
      ))}
    </div>
  )
}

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
          background: "linear-gradient(160deg, #070b18 0%, #131a3a 60%, #1b2450 100%)",
          color: "#ffffff",
          fontFamily: "sans-serif",
          position: "relative",
          overflow: "hidden",
        }}
      >
        {STARS.map(([x, y], i) => (
          <div
            key={i}
            style={{
              position: "absolute",
              left: x,
              top: y,
              width: 5,
              height: 5,
              borderRadius: "50%",
              background: "rgba(255,255,255,0.75)",
            }}
          />
        ))}
        <div
          style={{
            display: "flex",
            marginTop: 64,
            fontSize: 34,
            letterSpacing: 7,
            color: "#a5b4fc",
            fontWeight: 700,
          }}
        >
          PLANET MERGE GAME
        </div>
        <div style={{ display: "flex", fontSize: 128, fontWeight: 800, marginTop: 6, lineHeight: 1 }}>
          Orbidrop
        </div>
        <div style={{ display: "flex", fontSize: 42, marginTop: 18, color: "#d7e3f4" }}>
          Drop planets · merge them · make the Sun
        </div>
        <div
          style={{
            display: "flex",
            marginTop: 24,
            padding: "10px 28px",
            borderRadius: 999,
            background: "#ffb340",
            color: "#2a1800",
            fontSize: 29,
            fontWeight: 800,
          }}
        >
          Free · no download · orbidrop.com
        </div>
        {PLANETS.map((p, i) => (
          <div
            key={i}
            style={{
              position: "absolute",
              left: p.x - p.r,
              top: p.y - p.r,
              width: p.r * 2,
              height: p.r * 2,
              borderRadius: "50%",
              background: `radial-gradient(circle at 32% 30%, rgba(255,255,255,0.85), ${p.c} 58%)`,
              display: "flex",
            }}
          >
            <Face r={p.r} />
          </div>
        ))}
      </div>
    ),
    size
  )
}
