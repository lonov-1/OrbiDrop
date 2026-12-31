"use client"

import { useEffect } from "react"

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    try {
      localStorage.setItem("orbidrop-last-error", JSON.stringify({
        at: new Date().toISOString(),
        message: error.message,
        digest: error.digest || "",
        stack: String(error.stack || "").slice(0, 800),
      }))
    } catch { /* ignore */ }
  }, [error])

  const freshStart = () => {
    try { localStorage.removeItem("orbidrop-planet-run") } catch { /* ignore */ }
    reset()
  }

  return (
    <main className="flex min-h-[100dvh] flex-col items-center justify-center gap-4 bg-[#070b1e] px-6 text-center text-white">
      <div className="text-3xl font-bold">Orbidrop hit a snag 🪐</div>
      <p className="max-w-sm text-indigo-200">
        The game stopped instead of showing your result. Your best score is safe on this device.
      </p>
      <p className="max-w-sm break-words text-xs text-indigo-300">{error.message}</p>
      <div className="flex gap-2">
        <button type="button" onClick={freshStart} className="rounded-full bg-[#ffb340] px-7 py-3 text-lg font-bold text-[#2a1800]">
          Play again
        </button>
        <button type="button" onClick={() => window.location.reload()} className="rounded-full bg-white/10 px-7 py-3 text-lg font-bold text-white">
          Reload
        </button>
      </div>
    </main>
  )
}
