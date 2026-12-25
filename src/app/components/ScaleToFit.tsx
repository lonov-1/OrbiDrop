"use client"

import { useLayoutEffect, useRef, useState } from "react"

/**
 * Fixed design frame. The height is a constant — deliberately NOT
 * measured from the content. Measuring made the scale (and, via the
 * centered outer box, the jar position) depend on the current content
 * height, so the jar visibly shrank/shifted whenever an element
 * appeared or changed height (level banner vs target pill, round
 * result chips after a practice round, desktop breakpoint styles).
 *
 * GameCanvas is built to exactly this height in every mode and state
 * (header 36 + banner slot 46 + stats 40 + chips 22 + gaps/padding,
 * jar 520, action button 76 = 782), with fixed-height rows for
 * everything that appears, disappears or changes text. The scale
 * therefore depends only on the viewport, never on mode or game
 * state: jar size and position are identical in Daily, Practice and
 * Level, before and after every round.
 */
const FRAME_WIDTH = 390
const FRAME_HEIGHT = 782

/**
 * Scales the fixed design frame (390×782) to fit the parent.
 * Parent should be a flex child with min-h-0 so height resolves
 * (fullscreen-style layout). The outer box is exactly frame×scale, so
 * the card never stretches past the content and no empty bar remains
 * under the jar.
 */
export default function ScaleToFit({
  children,
  outerClassName
}: {
  children: React.ReactNode
  /** Card styling applied to the exactly-sized outer box, so the visible
   * card never stretches past the scaled content (no dead dark bar under
   * the jar/button in tall viewports). */
  outerClassName?: string
}) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(1)

  useLayoutEffect(() => {
    const el = containerRef.current
    if (!el) return

    const update = () => {
      const r = el.getBoundingClientRect()
      const nextScale =
        r.width < 2 || r.height < 2
          ? 1
          : Math.min(r.width / FRAME_WIDTH, r.height / FRAME_HEIGHT)
      setScale((prev) => (Math.abs(prev - nextScale) > 0.0005 ? nextScale : prev))
    }

    update()
    const ro = new ResizeObserver(update)
    ro.observe(el)
    window.addEventListener("resize", update)
    window.addEventListener("orientationchange", update)
    if (window.visualViewport) {
      window.visualViewport.addEventListener("resize", update)
    }
    return () => {
      ro.disconnect()
      window.removeEventListener("resize", update)
      window.removeEventListener("orientationchange", update)
      if (window.visualViewport) {
        window.visualViewport.removeEventListener("resize", update)
      }
    }
  }, [])

  const outerW = FRAME_WIDTH * scale
  const outerH = FRAME_HEIGHT * scale

  return (
    <div
      ref={containerRef}
      className="flex h-full max-h-full w-full min-h-0 flex-col items-center justify-center"
    >
      <div
        className={outerClassName}
        style={{
          width: outerW,
          height: outerH,
          position: "relative",
          flexShrink: 0,
        }}
      >
        <div
          style={{
            width: FRAME_WIDTH,
            height: FRAME_HEIGHT,
            transform: `scale(${scale})`,
            transformOrigin: "top left",
            position: "absolute",
            left: 0,
            top: 0,
            overflow: "hidden",
          }}
        >
          {children}
        </div>
      </div>
    </div>
  )
}
