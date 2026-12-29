"use client"

import { useId } from "react"
import { PLANETS } from "@/lib/planets"

/**
 * Crisp vector planet with a face, matching the demo planets.
 * Used for the Next card, the planet chain and the info panel so the
 * small planets stay sharp instead of soft radial-gradient dots.
 */
export default function PlanetIcon({ tier, size }: { tier: number; size: number }) {
  const p = PLANETS[tier]
  const clipId = useId().replace(/[^a-zA-Z0-9_-]/g, "")
  const r = 42
  return (
    <svg
      width={size}
      height={size}
      viewBox="-60 -60 120 120"
      role="img"
      aria-label={p.name}
      style={{ display: "block", flexShrink: 0 }}
    >
      <defs>
        <clipPath id={clipId}>
          <circle cx="0" cy="0" r={r} />
        </clipPath>
      </defs>
      {tier === 9 &&
        Array.from({ length: 12 }, (_, i) => {
          const a = (i / 12) * Math.PI * 2
          const x1 = Math.cos(a - 0.11) * 44
          const y1 = Math.sin(a - 0.11) * 44
          const x2 = Math.cos(a) * 57
          const y2 = Math.sin(a) * 57
          const x3 = Math.cos(a + 0.11) * 44
          const y3 = Math.sin(a + 0.11) * 44
          return <path key={i} d={`M ${x1} ${y1} L ${x2} ${y2} L ${x3} ${y3} Z`} fill="#f59e0b" />
        })}
      {tier === 7 && (
        <ellipse cx="0" cy="5" rx="57" ry="16" transform="rotate(-18)" fill="none" stroke="#e9c46a" strokeWidth="7" />
      )}
      <circle cx="0" cy="0" r={r} fill={p.base} />
      <g clipPath={`url(#${clipId})`}>
        <circle cx="20" cy="16" r={r} fill={p.c2} opacity="0.3" />
        {(tier === 0 || tier === 1) &&
          ([[-15, -9, 8], [13, 11, 10], [2, -20, 6], [-7, 20, 7]] as const).map(([cx, cy, cr], i) => (
            <circle key={i} cx={cx} cy={cy} r={cr} fill={p.accent} opacity="0.45" stroke={p.c2} strokeWidth="2" />
          ))}
        {tier === 2 && (
          <>
            <ellipse cx="-16" cy="14" rx="20" ry="10" fill={p.accent} opacity="0.5" />
            <ellipse cx="18" cy="-16" rx="15" ry="8" fill={p.c1} opacity="0.65" />
            <ellipse cx="0" cy="-40" rx="17" ry="8" fill="#fff7ed" />
          </>
        )}
        {tier === 3 && (
          <>
            <path d="M -42 -12 Q -10 -26 20 -14 T 46 -18" fill="none" stroke="#fff0d0" strokeWidth="7" strokeLinecap="round" opacity="0.8" />
            <path d="M -44 16 Q -8 4 24 16 T 46 10" fill="none" stroke={p.accent} strokeWidth="6" strokeLinecap="round" opacity="0.55" />
          </>
        )}
        {tier === 4 && (
          <>
            <path d="M -34 -18 Q -18 -34 -2 -24 Q 4 -10 -12 -6 Q -30 -4 -34 -18 Z" fill="#22c55e" stroke="#15803d" strokeWidth="2" />
            <path d="M 12 2 Q 30 -8 36 6 Q 30 22 14 18 Q 4 12 12 2 Z" fill="#22c55e" stroke="#15803d" strokeWidth="2" />
            <path d="M -14 24 Q 2 16 10 28 Q 2 42 -12 36 Q -20 30 -14 24 Z" fill="#16a34a" stroke="#15803d" strokeWidth="2" />
            <ellipse cx="0" cy="-40" rx="18" ry="8" fill="#ffffff" />
          </>
        )}
        {tier === 5 && (
          <>
            <path d="M -42 -16 Q 0 -26 42 -16" fill="none" stroke="#dbeafe" strokeWidth="6" strokeLinecap="round" opacity="0.85" />
            <ellipse cx="14" cy="14" rx="14" ry="8" fill={p.c2} opacity="0.8" />
            <path d="M -42 26 Q 0 16 42 26" fill="none" stroke="#93c5fd" strokeWidth="5" strokeLinecap="round" opacity="0.7" />
          </>
        )}
        {tier === 6 && (
          <>
            <path d="M -44 10 Q 0 -8 44 -22" fill="none" stroke="#ecfeff" strokeWidth="9" strokeLinecap="round" opacity="0.75" />
            <path d="M -44 28 Q 0 12 44 -2" fill="none" stroke={p.c2} strokeWidth="6" strokeLinecap="round" opacity="0.55" />
          </>
        )}
        {tier === 7 && (
          <>
            <rect x="-42" y="-24" width="84" height="11" fill={p.c1} opacity="0.8" />
            <rect x="-42" y="12" width="84" height="10" fill={p.c2} opacity="0.55" />
          </>
        )}
        {tier === 8 && (
          <>
            <rect x="-42" y="-34" width="84" height="13" fill="#c98a4b" />
            <rect x="-42" y="-12" width="84" height="12" fill="#f3d7ae" />
            <rect x="-42" y="8" width="84" height="12" fill="#b9783f" />
            <rect x="-42" y="28" width="84" height="12" fill="#e8c39a" />
            <ellipse cx="16" cy="16" rx="13" ry="8" fill="#dc2626" stroke="#991b1b" strokeWidth="2" />
          </>
        )}
        {tier === 9 && (
          <>
            <circle cx="-20" cy="-18" r="8" fill="#f07d16" opacity="0.65" />
            <circle cx="24" cy="20" r="10" fill="#f07d16" opacity="0.55" />
            <circle cx="26" cy="-24" r="6" fill="#fff3a6" opacity="0.9" />
          </>
        )}
        <ellipse cx="-16" cy="-20" rx="14" ry="8" transform="rotate(-30 -16 -20)" fill="#ffffff" opacity="0.38" />
      </g>
      <circle cx="0" cy="0" r={r - 1} fill="none" stroke="rgba(20,16,40,0.35)" strokeWidth="2.5" />
      {tier === 7 && (
        <path d="M -53 12 A 57 16 -18 0 0 53 -12" fill="none" stroke="#f3d492" strokeWidth="7" strokeLinecap="round" />
      )}
      {/* face, same as the demo planets */}
      <ellipse cx="-23" cy="8" rx="6.5" ry="4" fill="#ff8fa3" opacity="0.8" />
      <ellipse cx="23" cy="8" rx="6.5" ry="4" fill="#ff8fa3" opacity="0.8" />
      <ellipse cx="-13.5" cy="-3" rx="3.8" ry="5.4" fill="#2b2118" />
      <ellipse cx="13.5" cy="-3" rx="3.8" ry="5.4" fill="#2b2118" />
      <circle cx="-14.8" cy="-5.2" r="1.4" fill="#ffffff" />
      <circle cx="12.2" cy="-5.2" r="1.4" fill="#ffffff" />
      <path d="M -6.5 6 Q 0 13 6.5 6" fill="none" stroke="#2b2118" strokeWidth="3.2" strokeLinecap="round" />
    </svg>
  )
}
