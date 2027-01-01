import { ImageResponse } from "next/og"

export const alt = "Orbidrop – free planet merge game: drop planets, merge them, make the Sun"
export const size = { width: 1200, height: 630 }
export const contentType = "image/png"

// Link-preview key art. The planets are drawn exactly like the planets
// in the game (PlanetIcon / drawPlanet in PlanetGame): same flat base
// colours from lib/planets, hard-edged shade crescent and highlight,
// the same surface patterns (craters, Mars patches, Venus swirls,
// Earth continents, Neptune/Uranus streaks, Saturn bands and ring,
// Jupiter bands with the red spot, Sun rays and spots) and the same
// face with pink cheeks, highlighted eyes and small smile. Referenced
// with the versioned ?v=planet-merge-3 URL in page metadata so
// link-preview crawlers drop the older cached pictures.
const PLANETS = [
  { name: "Moon", c1: "#ffffff", base: "#dde4f2", c2: "#9aa7c2", accent: "#5b6b8c" },
  { name: "Mercury", c1: "#c9a37e", base: "#8a6a4f", c2: "#5d4630", accent: "#3f2d1e" },
  { name: "Mars", c1: "#ffb08a", base: "#e86a3d", c2: "#a63a20", accent: "#7c2d12" },
  { name: "Venus", c1: "#ffe3b3", base: "#f2b25c", c2: "#c47a2e", accent: "#a86f14" },
  { name: "Earth", c1: "#8fe0ff", base: "#2f9be8", c2: "#175a9e", accent: "#22c55e" },
  { name: "Neptune", c1: "#5b7fff", base: "#2743c7", c2: "#16256e", accent: "#dbeafe" },
  { name: "Uranus", c1: "#e0fbff", base: "#8fe3ea", c2: "#4fb3c4", accent: "#ecfeff" },
  { name: "Saturn", c1: "#fbe7b8", base: "#e8c476", c2: "#b3873d", accent: "#fef3c7" },
  { name: "Jupiter", c1: "#f7ddba", base: "#dfa96e", c2: "#a56a38", accent: "#dc2626" },
  { name: "Sun", c1: "#fff3a6", base: "#ffc93d", c2: "#f07d16", accent: "#fff7ed" },
] as const

// All ten bodies in game order, growing toward the Sun. x = centre,
// r = planet radius in the 1200x630 picture; bottoms line up, the Sun
// sits a little higher so its rays stay inside the picture.
const CHAIN: { tier: number; x: number; r: number }[] = [
  { tier: 0, x: 58, r: 26 },
  { tier: 1, x: 118, r: 30 },
  { tier: 2, x: 190, r: 37 },
  { tier: 3, x: 275, r: 43 },
  { tier: 4, x: 372, r: 50 },
  { tier: 5, x: 482, r: 56 },
  { tier: 6, x: 600, r: 63 },
  { tier: 7, x: 750, r: 69 },
  { tier: 8, x: 900, r: 78 },
  { tier: 9, x: 1065, r: 89 },
]

const STARS = [
  [70, 70], [210, 130], [360, 60], [520, 110], [690, 55], [845, 125],
  [1010, 70], [1130, 150], [150, 240], [1050, 265], [60, 360], [1150, 350],
]

// One planet as an SVG in the game's own 120x120 icon space
// (planet radius 42), mirroring PlanetIcon element for element.
function planetSvg(tier: number): string {
  const p = PLANETS[tier]
  const clip = `clip-${tier}`
  const parts: string[] = []
  if (tier === 9) {
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2
      const x1 = Math.cos(a - 0.11) * 44
      const y1 = Math.sin(a - 0.11) * 44
      const x2 = Math.cos(a) * 57
      const y2 = Math.sin(a) * 57
      const x3 = Math.cos(a + 0.11) * 44
      const y3 = Math.sin(a + 0.11) * 44
      parts.push(`<path d="M ${x1} ${y1} L ${x2} ${y2} L ${x3} ${y3} Z" fill="#f59e0b"/>`)
    }
  }
  if (tier === 7) {
    parts.push(
      `<ellipse cx="0" cy="5" rx="57" ry="16" transform="rotate(-18)" fill="none" stroke="#e9c46a" stroke-width="7"/>`
    )
  }
  parts.push(`<circle cx="0" cy="0" r="42" fill="${p.base}"/>`)
  const inner: string[] = [
    `<circle cx="20" cy="16" r="42" fill="${p.c2}" opacity="0.3"/>`,
  ]
  if (tier === 0 || tier === 1) {
    for (const [cx, cy, cr] of [[-15, -9, 8], [13, 11, 10], [2, -20, 6], [-7, 20, 7]] as const) {
      inner.push(
        `<circle cx="${cx}" cy="${cy}" r="${cr}" fill="${p.accent}" opacity="0.45" stroke="${p.c2}" stroke-width="2"/>`
      )
    }
  } else if (tier === 2) {
    inner.push(
      `<ellipse cx="-16" cy="14" rx="20" ry="10" fill="${p.accent}" opacity="0.5"/>`,
      `<ellipse cx="18" cy="-16" rx="15" ry="8" fill="${p.c1}" opacity="0.65"/>`,
      `<ellipse cx="0" cy="-40" rx="17" ry="8" fill="#fff7ed"/>`
    )
  } else if (tier === 3) {
    inner.push(
      `<path d="M -42 -12 Q -10 -26 20 -14 T 46 -18" fill="none" stroke="#fff0d0" stroke-width="7" stroke-linecap="round" opacity="0.8"/>`,
      `<path d="M -44 16 Q -8 4 24 16 T 46 10" fill="none" stroke="${p.accent}" stroke-width="6" stroke-linecap="round" opacity="0.55"/>`
    )
  } else if (tier === 4) {
    inner.push(
      `<path d="M -34 -18 Q -18 -34 -2 -24 Q 4 -10 -12 -6 Q -30 -4 -34 -18 Z" fill="#22c55e" stroke="#15803d" stroke-width="2"/>`,
      `<path d="M 12 2 Q 30 -8 36 6 Q 30 22 14 18 Q 4 12 12 2 Z" fill="#22c55e" stroke="#15803d" stroke-width="2"/>`,
      `<path d="M -14 24 Q 2 16 10 28 Q 2 42 -12 36 Q -20 30 -14 24 Z" fill="#16a34a" stroke="#15803d" stroke-width="2"/>`,
      `<ellipse cx="0" cy="-40" rx="18" ry="8" fill="#ffffff"/>`
    )
  } else if (tier === 5) {
    inner.push(
      `<path d="M -42 -16 Q 0 -26 42 -16" fill="none" stroke="#dbeafe" stroke-width="6" stroke-linecap="round" opacity="0.85"/>`,
      `<ellipse cx="14" cy="14" rx="14" ry="8" fill="${p.c2}" opacity="0.8"/>`,
      `<path d="M -42 26 Q 0 16 42 26" fill="none" stroke="#93c5fd" stroke-width="5" stroke-linecap="round" opacity="0.7"/>`
    )
  } else if (tier === 6) {
    inner.push(
      `<path d="M -44 10 Q 0 -8 44 -22" fill="none" stroke="#ecfeff" stroke-width="9" stroke-linecap="round" opacity="0.75"/>`,
      `<path d="M -44 28 Q 0 12 44 -2" fill="none" stroke="${p.c2}" stroke-width="6" stroke-linecap="round" opacity="0.55"/>`
    )
  } else if (tier === 7) {
    inner.push(
      `<rect x="-42" y="-24" width="84" height="11" fill="${p.c1}" opacity="0.8"/>`,
      `<rect x="-42" y="12" width="84" height="10" fill="${p.c2}" opacity="0.55"/>`
    )
  } else if (tier === 8) {
    inner.push(
      `<rect x="-42" y="-34" width="84" height="13" fill="#c98a4b"/>`,
      `<rect x="-42" y="-12" width="84" height="12" fill="#f3d7ae"/>`,
      `<rect x="-42" y="8" width="84" height="12" fill="#b9783f"/>`,
      `<rect x="-42" y="28" width="84" height="12" fill="#e8c39a"/>`,
      `<ellipse cx="16" cy="16" rx="13" ry="8" fill="#dc2626" stroke="#991b1b" stroke-width="2"/>`
    )
  } else if (tier === 9) {
    inner.push(
      `<circle cx="-20" cy="-18" r="8" fill="#f07d16" opacity="0.65"/>`,
      `<circle cx="24" cy="20" r="10" fill="#f07d16" opacity="0.55"/>`,
      `<circle cx="26" cy="-24" r="6" fill="#fff3a6" opacity="0.9"/>`
    )
  }
  inner.push(
    `<ellipse cx="-16" cy="-20" rx="14" ry="8" transform="rotate(-30 -16 -20)" fill="#ffffff" opacity="0.38"/>`
  )
  parts.push(`<g clip-path="url(#${clip})">${inner.join("")}</g>`)
  parts.push(
    `<circle cx="0" cy="0" r="41" fill="none" stroke="rgba(20,16,40,0.35)" stroke-width="2.5"/>`
  )
  if (tier === 7) {
    parts.push(
      `<path d="M -53 12 A 57 16 -18 0 0 53 -12" fill="none" stroke="#f3d492" stroke-width="7" stroke-linecap="round"/>`
    )
  }
  // Face, same as the game planets.
  parts.push(
    `<ellipse cx="-23" cy="8" rx="6.5" ry="4" fill="#ff8fa3" opacity="0.8"/>`,
    `<ellipse cx="23" cy="8" rx="6.5" ry="4" fill="#ff8fa3" opacity="0.8"/>`,
    `<ellipse cx="-13.5" cy="-3" rx="3.8" ry="5.4" fill="#2b2118"/>`,
    `<ellipse cx="13.5" cy="-3" rx="3.8" ry="5.4" fill="#2b2118"/>`,
    `<circle cx="-14.8" cy="-5.2" r="1.4" fill="#ffffff"/>`,
    `<circle cx="12.2" cy="-5.2" r="1.4" fill="#ffffff"/>`,
    `<path d="M -6.5 6 Q 0 13 6.5 6" fill="none" stroke="#2b2118" stroke-width="3.2" stroke-linecap="round"/>`
  )
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-60 -60 120 120">` +
    `<defs><clipPath id="${clip}"><circle cx="0" cy="0" r="42"/></clipPath></defs>` +
    parts.join("") +
    `</svg>`
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`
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
            marginTop: 52,
            fontSize: 34,
            letterSpacing: 7,
            color: "#a5b4fc",
            fontWeight: 700,
          }}
        >
          PLANET MERGE GAME
        </div>
        <div style={{ display: "flex", fontSize: 120, fontWeight: 800, marginTop: 4, lineHeight: 1 }}>
          Orbidrop
        </div>
        <div style={{ display: "flex", fontSize: 40, marginTop: 16, color: "#d7e3f4" }}>
          Drop planets · merge them · make the Sun
        </div>
        <div
          style={{
            display: "flex",
            marginTop: 22,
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
        {CHAIN.map(({ tier, x, r }) => {
          // Icon space is 120 wide with planet radius 42, so the
          // rendered box is r * 120 / 42 across.
          const box = (r * 120) / 42
          const cy = tier === 9 ? 505 : 612 - r
          return (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={tier}
              src={planetSvg(tier)}
              alt=""
              width={box}
              height={box}
              style={{ position: "absolute", left: x - box / 2, top: cy - box / 2 }}
            />
          )
        })}
      </div>
    ),
    size
  )
}
