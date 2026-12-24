"use client"

import { useLayoutEffect, useRef, useState } from "react"

const FRAME_WIDTH = 390
/**
 * Fallback until the real content height is measured. The frame height is
 * NOT fixed: a fixed 800/830px frame either clipped the jar floor (content
 * taller than frame) or left a dead bar under the jar/button (content
 * shorter than frame, e.g. ~75px of empty card in tall viewports like
 * 402×874). Measuring the actual content height makes the scaled frame
 * exactly as tall as header + jar + button — no clipping, no dead bar.
 */
const FALLBACK_FRAME_HEIGHT = 800

function heightVisibleInViewport(el: HTMLElement): number {
  if (typeof window === "undefined") return el.getBoundingClientRect().height
  const r = el.getBoundingClientRect()
  const vv = window.visualViewport
  if (!vv) return r.height
  const vTop = vv.offsetTop
  const vBottom = vTop + vv.height
  const overlap = Math.min(r.bottom, vBottom) - Math.max(r.top, vTop)
  return Math.max(2, Math.min(r.height, overlap))
}

/**
 * Scales the design frame (390 wide, measured height) to fit the parent.
 * Parent should be a flex child with min-h-0 so height resolves
 * (fullscreen-style layout). The outer box is exactly frame×scale, so the
 * card never stretches past the content and no empty bar remains under
 * the jar.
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
  const contentRef = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(1)
  const [frameHeight, setFrameHeight] = useState(FALLBACK_FRAME_HEIGHT)

  useLayoutEffect(() => {
    const el = containerRef.current
    const content = contentRef.current
    if (!el || !content) return

    const update = () => {
      // offsetHeight is the unscaled layout height (transforms don't
      // affect it), so this is the true content height in design px.
      const measured = content.offsetHeight
      const nextFrameHeight =
        measured > 2 ? measured : FALLBACK_FRAME_HEIGHT
      setFrameHeight((prev) =>
        Math.abs(prev - nextFrameHeight) > 0.5 ? nextFrameHeight : prev
      )
      const r = el.getBoundingClientRect()
      const h = heightVisibleInViewport(el)
      const nextScale =
        r.width < 2 || h < 2
          ? 1
          : Math.min(r.width / FRAME_WIDTH, h / nextFrameHeight)
      setScale((prev) => (Math.abs(prev - nextScale) > 0.0005 ? nextScale : prev))
    }

    update()
    const ro = new ResizeObserver(update)
    ro.observe(el)
    ro.observe(content)
    window.addEventListener("resize", update)
    window.addEventListener("orientationchange", update)
    if (window.visualViewport) {
      window.visualViewport.addEventListener("resize", update)
      window.visualViewport.addEventListener("scroll", update)
    }
    return () => {
      ro.disconnect()
      window.removeEventListener("resize", update)
      window.removeEventListener("orientationchange", update)
      if (window.visualViewport) {
        window.visualViewport.removeEventListener("resize", update)
        window.visualViewport.removeEventListener("scroll", update)
      }
    }
  }, [])

  const outerW = FRAME_WIDTH * scale
  const outerH = frameHeight * scale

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
          ref={contentRef}
          style={{
            width: FRAME_WIDTH,
            transform: `scale(${scale})`,
            transformOrigin: "top left",
            position: "absolute",
            left: 0,
            top: 0,
          }}
        >
          {children}
        </div>
      </div>
    </div>
  )
}
