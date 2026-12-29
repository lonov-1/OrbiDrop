"use client"

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react"
import { PLANETS } from "@/lib/planets"
import PlanetIcon from "./PlanetIcon"

/**
 * Orbidrop – planet merge game.
 * Drop planets into the container; two of the same kind merge into the next
 * bigger one, always in the same order from the Moon to the Sun.
 */


// Demo field geometry, exactly: 400x580 logical units (20:29). The field is
// scaled uniformly into its wrapper and centred with letterbox space; it is
// never stretched to the wrapper's width or height independently.
const W = 400
const H = 580
// Physics copied 1:1 from the demo (orbidrop-planeten-stapeln-demo):
// walls 14/386 (372 inside), floor 566, drop y 62, red line 148
// (lowered from the demo's 122 for challenge balancing; planet radii
// are the demo radii x1.10, see planets.ts),
// gravity 1900 px/s^2, mass = r^2 in every collision, wall restitution
// 0.35, floor restitution 0.18 with a 42 px/s rest threshold and
// vx *= 0.92 floor friction per substep, vx *= 0.999 air drag per
// substep, planet restitution and tangential friction both 0.12 and
// only while approaching, 3 substeps x 3 collision iterations,
// 100% overlap correction split by inverse mass, no speed cap,
// no sleeping, no ceiling. Game over is the demo's net danger counter:
// age > 1.3 s, top above the line and speed < 300 px/s accumulate
// danger += dt, otherwise it decays at dt * 2; game over at > 1.7 s.
const WALL_L = 14
const WALL_R = W - 14
const FLOOR_Y = H - 14
const DANGER_Y = 148
const DROP_Y = 62
const GRAVITY = 1900
const DROP_COOLDOWN_MS = 700

function fieldView(width: number, height: number) {
  const scale = Math.min(width / W, height / H)
  return {
    scale,
    offsetX: (width - W * scale) / 2,
    offsetY: (height - H * scale) / 2,
  }
}
const STARS = Array.from({ length: 110 }, (_, i) => {
  const seed = Math.sin(i * 127.1 + 311.7) * 43758.5453
  const seed2 = Math.sin(i * 269.5 + 183.3) * 28001.8384
  return { x: (seed - Math.floor(seed)) * W, y: (seed2 - Math.floor(seed2)) * H, r: 0.6 + (i % 3) * 0.45, a: 0.25 + (i % 5) * 0.11 }
})

type Body = {
  id: number
  tier: number
  x: number
  y: number
  vx: number
  vy: number
  pop: number
  angle: number
  born: number
  danger: number
}

type Entry = { name: string; score: number; biggest: number; created_at: string; mine?: boolean }
type BoardRange = "all" | "week"
type BoardData = { entries: Entry[]; offline: boolean }

// Score popup shown at the merge spot, exactly as in the demo.
type Popup = { x: number; y: number; text: string; life: number; color: string }

const fmt = (n: number) => n.toLocaleString("en-US")

// Drop pool tuned for fun plus challenge (2026-12-29, made a bit
// harder after the Sun fell in the first live game): Moon 42%,
// Mercury 33%, Mars 23%, Venus 2%. Earth and higher never drop; they
// are built by merging, so the Sun stays a goal for several games,
// not the first. Simulation with the exact demo physics (40 games
// per strategy): blind left-offset dropping reaches Jupiter in 30%
// of games, targeted play in 55%, the Sun in 3% targeted; median
// targeted game 207 drops / 35,460 points (before: 222 / 40,520).
function randomTier() {
  const roll = Math.random()
  if (roll < 0.42) return 0
  if (roll < 0.75) return 1
  if (roll < 0.98) return 2
  return 3
}

// Optional daily mission: a fresh goal each day, never a lock. The
// endless game stays fully playable whether the mission is done or not.
const MISSIONS = [
  { label: "Make Neptune", tier: 5 },
  { label: "Reach a ×3 chain", chain: 3 },
  { label: "Make Uranus", tier: 6 },
  { label: "Score 15,000 points", score: 15000 },
  { label: "Make Saturn", tier: 7 },
  { label: "Reach a ×4 chain", chain: 4 },
  { label: "Make Jupiter", tier: 8 },
] as const
function todaysMission() {
  const now = new Date()
  const day = Math.floor((now.getTime() - new Date(now.getFullYear(), 0, 0).getTime()) / 86400000)
  return MISSIONS[day % MISSIONS.length]
}

export default function PlanetGame() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const bodiesRef = useRef<Body[]>([])
  const popupsRef = useRef<Popup[]>([])
  const idRef = useRef(1)
  const aimXRef = useRef(W / 2)
  const currentRef = useRef(0)
  const cooldownRef = useRef(0)
  const chainRef = useRef({ count: 0, until: 0 })
  const audioRef = useRef<AudioContext | null>(null)
  const stateRef = useRef({ paused: false, over: false, sound: true, score: 0, biggest: -1, modal: false })
  const statsRef = useRef({ drops: 0, longestChain: 0, startedAt: 0 })

  const [score, setScore] = useState(0)
  const [best, setBest] = useState(0)
  const [bestDate, setBestDate] = useState("")
  const [current, setCurrent] = useState(0)
  const [next, setNext] = useState(1)
  const [biggest, setBiggest] = useState(-1)
  const [paused, setPaused] = useState(false)
  const [over, setOver] = useState(false)
  const [sound, setSound] = useState(true)
  const [banner, setBanner] = useState("")
  const [panel, setPanel] = useState<"none" | "info" | "board">("none")
  const [tab, setTab] = useState<BoardRange>("all")
  // Leaderboard cache per tab, preloaded in the background at game
  // start (and hydrated from the last visit), so opening the board
  // shows results instantly instead of a loading state. Opening or
  // switching tabs only refreshes silently behind the cached list.
  const [boardCache, setBoardCache] = useState<Partial<Record<BoardRange, BoardData>>>({})
  const [boardLoadingTabs, setBoardLoadingTabs] = useState<Partial<Record<BoardRange, boolean>>>({})
  const boardInflightRef = useRef<Set<BoardRange>>(new Set())
  const [name, setName] = useState("")
  const [savedName, setSavedName] = useState("")
  const [rank, setRank] = useState<number | null>(null)
  const [notice, setNotice] = useState("")
  const [games, setGames] = useState(0)
  const [warning, setWarning] = useState(false)
  const warningRef = useRef(false)
  const [danger, setDanger] = useState(false)
  const [ready, setReady] = useState(false)
  const [confirmRestart, setConfirmRestart] = useState(false)
  const [toast, setToast] = useState("")
  const [dangerSecs, setDangerSecs] = useState(0)
  const dangerSecsRef = useRef(0)
  const [finalStats, setFinalStats] = useState({ drops: 0, longestChain: 0, seconds: 0 })
  const dangerRef = useRef(false)
  const board = boardCache[tab]
  const entries = board?.entries ?? []
  const boardOffline = board?.offline ?? false
  // Loading text only when there is nothing cached to show yet.
  const boardLoading = !board && !!boardLoadingTabs[tab]

  useEffect(() => { stateRef.current.paused = paused }, [paused])
  useEffect(() => { stateRef.current.over = over }, [over])
  useEffect(() => { stateRef.current.sound = sound }, [sound])
  useEffect(() => { stateRef.current.score = score }, [score])
  useEffect(() => { stateRef.current.biggest = biggest }, [biggest])

  // Best score is saved the moment it improves, so restart, reload or
  // closing the tab can never lose a good run.
  useEffect(() => {
    if (score <= 0) return
    try {
      const prev = Number(localStorage.getItem("orbidrop-planet-best") || 0)
      if (score > prev) {
        const today = new Date().toISOString().slice(0, 10)
        localStorage.setItem("orbidrop-planet-best", String(score))
        localStorage.setItem("orbidrop-planet-best-date", today)
        setBest(score)
        setBestDate(today)
      }
    } catch { /* private mode */ }
  }, [score])

  useEffect(() => {
    try {
      const b = Number(localStorage.getItem("orbidrop-planet-best") || 0)
      if (b > 0) setBest(b)
      setBestDate(localStorage.getItem("orbidrop-planet-best-date") || "")
      setGames(Number(localStorage.getItem("orbidrop-planet-games") || 0))
      const n = localStorage.getItem("orbidrop-planet-name") || ""
      setName(n)
      setSavedName(n)
      if (!localStorage.getItem("orbidrop-planet-player")) {
        localStorage.setItem("orbidrop-planet-player", crypto.randomUUID())
      }
      // Last visit's leaderboard, shown instantly while the fresh
      // preload runs in the background.
      const cachedBoard = localStorage.getItem("orbidrop-planet-board-cache")
      if (cachedBoard) {
        const parsed = JSON.parse(cachedBoard) as Partial<Record<BoardRange, BoardData>>
        if (parsed && typeof parsed === "object") setBoardCache(parsed)
      }
    } catch { /* private mode */ }
    aimXRef.current = W / 2
    statsRef.current = { drops: 0, longestChain: 0, startedAt: performance.now() }
    const first = randomTier()
    setCurrent(first)
    currentRef.current = first
    setNext(randomTier())
    requestAnimationFrame(() => setReady(true))
  }, [])

  const ensureAudio = useCallback(() => {
    if (!stateRef.current.sound) return null
    try {
      if (!audioRef.current) {
        const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
        audioRef.current = new AC()
      }
      if (audioRef.current.state === "suspended") void audioRef.current.resume()
      return audioRef.current
    } catch { return null }
  }, [])

  // Subtle haptics, coupled to the sound toggle: a short tap on a
  // merge, a double tap on a chain, a slightly stronger pattern on a
  // supernova. Android Chrome supports navigator.vibrate; iPhone
  // Safari ignores it silently, so no error handling beyond the try.
  const vibrate = useCallback((pattern: number | number[]) => {
    if (!stateRef.current.sound) return
    try { navigator.vibrate?.(pattern) } catch { /* unsupported */ }
  }, [])

  const bell = useCallback((freq: number, gainPeak: number, dur = 0.9, delay = 0) => {
    const ctx = ensureAudio()
    if (!ctx) return
    const t = ctx.currentTime + delay
    const gain = ctx.createGain()
    const filter = ctx.createBiquadFilter()
    filter.type = "lowpass"
    filter.frequency.value = 2400
    const comp = ctx.createDynamicsCompressor()
    gain.gain.setValueAtTime(0, t)
    gain.gain.linearRampToValueAtTime(gainPeak, t + 0.015)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    ;[1, 2, 2.99].forEach((mult, i) => {
      const osc = ctx.createOscillator()
      osc.type = "sine"
      osc.frequency.value = freq * mult
      const og = ctx.createGain()
      og.gain.value = i === 0 ? 1 : i === 1 ? 0.35 : 0.12
      osc.connect(og).connect(filter)
      osc.start(t)
      osc.stop(t + dur + 0.05)
    })
    // gentle space echo instead of a full convolver reverb
    const echo = ctx.createDelay()
    echo.delayTime.value = 0.16
    const echoGain = ctx.createGain()
    echoGain.gain.value = 0.18
    filter.connect(gain).connect(comp).connect(ctx.destination)
    gain.connect(echo).connect(echoGain).connect(comp)
  }, [ensureAudio])

  const playDrop = useCallback((tier: number) => {
    const ctx = ensureAudio()
    if (!ctx) return
    const t = ctx.currentTime
    // very quiet filtered-noise whoosh
    const len = Math.floor(ctx.sampleRate * 0.35)
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len)
    const noise = ctx.createBufferSource()
    noise.buffer = buffer
    const nf = ctx.createBiquadFilter()
    nf.type = "bandpass"
    nf.frequency.setValueAtTime(900, t)
    nf.frequency.exponentialRampToValueAtTime(320, t + 0.35)
    const ng = ctx.createGain()
    ng.gain.setValueAtTime(0, t)
    ng.gain.linearRampToValueAtTime(0.014, t + 0.06)
    ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.35)
    noise.connect(nf).connect(ng).connect(ctx.destination)
    noise.start(t)
    // warm gliding tone, bigger planets a little deeper
    const osc = ctx.createOscillator()
    osc.type = "sine"
    const base = 392 - tier * 22
    osc.frequency.setValueAtTime(base, t)
    osc.frequency.exponentialRampToValueAtTime(base * 0.82, t + 0.4)
    const og = ctx.createGain()
    og.gain.setValueAtTime(0, t)
    og.gain.linearRampToValueAtTime(0.05, t + 0.08)
    og.gain.exponentialRampToValueAtTime(0.0001, t + 0.55)
    osc.connect(og).connect(ctx.destination)
    osc.start(t)
    osc.stop(t + 0.6)
  }, [ensureAudio])

  const playMerge = useCallback((tier: number, chain: number) => {
    const scale = [261.63, 293.66, 329.63, 392, 440, 523.25, 587.33, 659.25, 783.99, 880]
    bell(scale[Math.min(tier, 9)], 0.16, 1.1)
    if (chain > 1) {
      bell(scale[Math.min(tier + 2, 9)] * 2, 0.07, 0.8, 0.07)
      bell(scale[Math.min(tier + 4, 9)] * 2, 0.05, 0.8, 0.14)
    }
  }, [bell])

  const playGameOver = useCallback(() => {
    bell(392, 0.12, 1.2)
    bell(329.63, 0.12, 1.2, 0.22)
    bell(261.63, 0.14, 1.6, 0.44)
  }, [bell])

  const finishGame = useCallback(() => {
    if (stateRef.current.over) return
    // Stop synchronously, not only via the effect that mirrors `over`:
    // drops and physics must halt in the same frame the line is crossed
    // for good, and the final score must not change afterwards.
    stateRef.current.over = true
    setOver(true)
    setWarning(false)
    warningRef.current = false
    setDanger(false)
    dangerRef.current = false
    playGameOver()
    setFinalStats({
      drops: statsRef.current.drops,
      longestChain: statsRef.current.longestChain,
      seconds: Math.max(0, Math.round((performance.now() - statsRef.current.startedAt) / 1000)),
    })
    const s = stateRef.current.score
    try {
      const prev = Number(localStorage.getItem("orbidrop-planet-best") || 0)
      if (s > prev) {
        const today = new Date().toISOString().slice(0, 10)
        localStorage.setItem("orbidrop-planet-best", String(s))
        localStorage.setItem("orbidrop-planet-best-date", today)
        setBest(s)
        setBestDate(today)
      }
      const played = Number(localStorage.getItem("orbidrop-planet-games") || 0) + 1
      localStorage.setItem("orbidrop-planet-games", String(played))
      setGames(played)
    } catch { /* ignore */ }
  }, [playGameOver])

  const drop = useCallback(() => {
    if (stateRef.current.paused || stateRef.current.over || stateRef.current.modal) return
    const now = performance.now()
    if (now < cooldownRef.current) return
    const tier = current
    const r = PLANETS[tier].r
    const x = Math.max(WALL_L + r, Math.min(WALL_R - r, aimXRef.current))
    cooldownRef.current = now + DROP_COOLDOWN_MS
    ensureAudio()
    bodiesRef.current.push({
      id: idRef.current++, tier, x, y: DROP_Y, vx: 0, vy: 30, pop: 1, angle: 0, born: now, danger: 0,
    })
    statsRef.current.drops += 1
    playDrop(tier)
    setCurrent(next)
    currentRef.current = next
    setNext(randomTier())
  }, [current, next, ensureAudio, playDrop])

  const restart = useCallback(() => {
    setConfirmRestart(false)
    aimXRef.current = W / 2
    statsRef.current = { drops: 0, longestChain: 0, startedAt: performance.now() }
    bodiesRef.current = []
    popupsRef.current = []
    stateRef.current.over = false
    stateRef.current.score = 0
    stateRef.current.biggest = -1
    setScore(0)
    setBiggest(-1)
    setOver(false)
    setWarning(false)
    warningRef.current = false
    setDanger(false)
    dangerRef.current = false
    setPaused(false)
    setRank(null)
    setBanner("")
    setNotice("")
    chainRef.current = { count: 0, until: 0 }
    const c = randomTier()
    setCurrent(c)
    currentRef.current = c
    setNext(randomTier())
  }, [])

  useEffect(() => { stateRef.current.modal = panel !== "none" }, [panel])

  useEffect(() => {
    const onVis = () => { if (document.hidden && !stateRef.current.over) setPaused(true) }
    document.addEventListener("visibilitychange", onVis)
    return () => document.removeEventListener("visibilitychange", onVis)
  }, [])

  // physics + render loop
  useEffect(() => {
    let raf = 0
    let last = performance.now()
    const step = (now: number) => {
      raf = requestAnimationFrame(step)
      const canvas = canvasRef.current
      if (!canvas) return
      const ctx = canvas.getContext("2d")
      if (!ctx) return
      const dt = Math.min(0.033, (now - last) / 1000)
      last = now
      const bodies = bodiesRef.current
      const active = !stateRef.current.paused && !stateRef.current.over && !stateRef.current.modal

      if (active) {
        // Demo physics, exactly: 3 substeps, semi-implicit Euler,
        // gravity 1900, vx *= 0.999 per substep, visual roll angle from
        // vx, wall restitution 0.35, floor restitution 0.18 with the
        // 42 px/s rest threshold and vx *= 0.92 floor friction, then
        // 3 collision iterations with mass = r^2, 100% overlap
        // correction split by inverse mass, restitution 0.12 and
        // tangential friction 0.12, both only while approaching.
        const sub = 3
        const sdt = dt / sub
        for (let stepI = 0; stepI < sub; stepI++) {
          for (const b of bodies) {
            const r = PLANETS[b.tier].r
            b.vy += GRAVITY * sdt
            b.vx *= 0.999
            b.angle += (b.vx / r) * sdt * 0.85
            b.x += b.vx * sdt
            b.y += b.vy * sdt
            if (b.x < WALL_L + r) { b.x = WALL_L + r; b.vx = Math.abs(b.vx) * 0.35 }
            if (b.x > WALL_R - r) { b.x = WALL_R - r; b.vx = -Math.abs(b.vx) * 0.35 }
            if (b.y > FLOOR_Y - r) {
              b.y = FLOOR_Y - r
              b.vy = -Math.abs(b.vy) * 0.18
              if (Math.abs(b.vy) < 42) b.vy = 0
              b.vx *= 0.96
            }
          }
          for (let iter = 0; iter < 3; iter++) {
            for (let i = 0; i < bodies.length; i++) {
              for (let j = i + 1; j < bodies.length; j++) {
                const a = bodies[i], b = bodies[j]
                const ra = PLANETS[a.tier].r, rb = PLANETS[b.tier].r
                let dx = b.x - a.x, dy = b.y - a.y
                const min = ra + rb
                if (dx * dx + dy * dy >= min * min) continue
                let dist = Math.hypot(dx, dy)
                if (dist < 0.01) { dx = (Math.random() - 0.5) * 2; dy = -1; dist = 1 }
                const nx = dx / dist, ny = dy / dist
                const ma = ra * ra, mb = rb * rb
                const overlap = min - dist
                a.x -= nx * overlap * (mb / (ma + mb))
                a.y -= ny * overlap * (mb / (ma + mb))
                b.x += nx * overlap * (ma / (ma + mb))
                b.y += ny * overlap * (ma / (ma + mb))
                const rvx = b.vx - a.vx, rvy = b.vy - a.vy
                const vn = rvx * nx + rvy * ny
                if (vn < 0) {
                  const tx = -ny, ty = nx
                  const vt = rvx * tx + rvy * ty
                  const impulse = (-(1 + 0.16) * vn) / (1 / ma + 1 / mb)
                  a.vx -= (impulse / ma) * nx; a.vy -= (impulse / ma) * ny
                  b.vx += (impulse / mb) * nx; b.vy += (impulse / mb) * ny
                  const friction = (-vt * 0.07) / (1 / ma + 1 / mb)
                  a.vx -= (friction / ma) * tx; a.vy -= (friction / ma) * ty
                  b.vx += (friction / mb) * tx; b.vy += (friction / mb) * ty
                }
              }
            }
            for (const b of bodies) {
              const r = PLANETS[b.tier].r
              b.x = Math.max(WALL_L + r, Math.min(WALL_R - r, b.x))
              b.y = Math.min(FLOOR_Y - r, b.y)
            }
          }
        }
        for (const b of bodies) {
          if (b.pop < 1) b.pop = Math.min(1, b.pop + dt * 4.5)
        }
        // Score popups float up and fade, exactly as in the demo.
        for (const p of popupsRef.current) {
          p.life -= dt
          p.y -= 42 * dt
        }
        popupsRef.current = popupsRef.current.filter((p) => p.life > 0)
        // Merges, demo rules: once per frame after the physics, same
        // tier within 2r + 2, each body at most one merge per frame,
        // new bodies are not rechecked until the next frame. New
        // planet at the midpoint, vx averaged, vy = min(avg, 40) - 60.
        // Points are triangular: ((tier * (tier + 1)) / 2) * 10 for
        // the resulting tier, chain multiplier up to x5 for merges
        // less than 1100 ms apart, supernova 5000 x multiplier.
        const used = new Set<number>()
        const spawned: Body[] = []
        for (let i = 0; i < bodies.length; i++) {
          for (let j = i + 1; j < bodies.length; j++) {
            const a = bodies[i], b = bodies[j]
            if (used.has(a.id) || used.has(b.id)) continue
            if (a.tier !== b.tier) continue
            if (Math.hypot(b.x - a.x, b.y - a.y) > PLANETS[a.tier].r * 2 + 2) continue
            used.add(a.id); used.add(b.id)
            const tier = a.tier
            const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2
            const nowMs = performance.now()
            if (nowMs - (chainRef.current.until - 1100) < 1100 && chainRef.current.count > 0) {
              chainRef.current.count = Math.min(5, chainRef.current.count + 1)
            } else {
              chainRef.current.count = 1
            }
            chainRef.current.until = nowMs + 1100
            const chain = chainRef.current.count
            statsRef.current.longestChain = Math.max(statsRef.current.longestChain, chain)
            if (tier >= 9) {
              const points = 5000 * chain
              stateRef.current.score += points
              setScore(stateRef.current.score)
              popupsRef.current.push({
                x: mx, y: my,
                text: chain > 1 ? `SUPERNOVA +${points} ×${chain}` : `SUPERNOVA +${points}`,
                life: 1.6, color: "#ffd34d",
              })
            } else {
              const nt = tier + 1
              const nr = PLANETS[nt].r
              spawned.push({
                id: idRef.current++, tier: nt,
                x: Math.max(WALL_L + nr, Math.min(WALL_R - nr, mx)),
                y: Math.min(FLOOR_Y - nr, my),
                vx: (a.vx + b.vx) / 2,
                vy: Math.min((a.vy + b.vy) / 2, 40) - 60,
                pop: 0, angle: 0, born: nowMs, danger: 0,
              })
              const points = ((nt * (nt + 1)) / 2) * 10 * chain
              stateRef.current.score += points
              setScore(stateRef.current.score)
              popupsRef.current.push({
                x: mx, y: my - nr - 6,
                text: chain > 1 ? `+${points} ×${chain} chain!` : `+${points}`,
                life: 1.1, color: chain > 1 ? "#3ee6d8" : "#ffe9b0",
              })
              if (nt > stateRef.current.biggest) {
                stateRef.current.biggest = nt
                setBiggest(nt)
                setBanner(`${PLANETS[nt].name}! ⌀ ${fmt(PLANETS[nt].diameterKm)} km`)
                window.setTimeout(() => setBanner(""), 2600)
              }
            }
            playMerge(tier, chain)
            if (tier >= 9) vibrate([30, 50, 30, 50, 45])
            else if (chain >= 3) vibrate([20, 40, 20, 40, 20])
            else if (chain === 2) vibrate([16, 45, 16])
            else vibrate(12)
          }
        }
        if (used.size > 0) {
          const kept = bodies.filter((b) => !used.has(b.id))
          bodies.length = 0
          bodies.push(...kept, ...spawned)
        }
        // Game over, demo rules: a body older than 1.3 s whose top is
        // above the red line and which moves slower than 300 px/s
        // accumulates danger += dt; otherwise danger decays at dt * 2.
        // Past 1.7 s net, the game stops and shows the final score.
        let dangerNow = false
        let dangerMax = 0
        for (const b of bodies) {
          const r = PLANETS[b.tier].r
          const age = (now - b.born) / 1000
          const speed = Math.hypot(b.vx, b.vy)
          if (age > 1.3 && b.y - r < DANGER_Y && speed < 300) {
            b.danger += dt
          } else {
            b.danger = Math.max(0, b.danger - dt * 2)
          }
          dangerMax = Math.max(dangerMax, b.danger)
          if (b.danger > 0.15) dangerNow = true
          if (b.danger > 1.7) { finishGame(); break }
        }
        if (!stateRef.current.over && dangerNow !== dangerRef.current) { dangerRef.current = dangerNow; setDanger(dangerNow) }
        const secsLeft = dangerNow ? Math.max(0, 1.7 - dangerMax) : 0
        if (Math.abs(secsLeft - dangerSecsRef.current) > 0.1) { dangerSecsRef.current = secsLeft; setDangerSecs(secsLeft) }
      }

      const warn = !stateRef.current.over && dangerRef.current
      if (warn !== warningRef.current) { warningRef.current = warn; setWarning(warn) }

      // ---- draw ----
      // Demo rendering: the canvas fills the wrapper, its backing store is
      // wrapper size x min(devicePixelRatio, 2.5), and the 400x580 field is
      // scaled uniformly (scale = min(width/400, height/580)) and centred.
      // Letterbox space stays background, so planets are never distorted and
      // the container keeps the demo's narrower, taller proportions.
      const dpr = Math.min(window.devicePixelRatio || 1, 2.5)
      const cw = canvas.clientWidth
      const ch = canvas.clientHeight
      if (cw <= 0 || ch <= 0) return
      const bw = Math.round(cw * dpr)
      const bh = Math.round(ch * dpr)
      if (canvas.width !== bw || canvas.height !== bh) {
        canvas.width = bw
        canvas.height = bh
      }
      const view = fieldView(cw, ch)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, cw, ch)
      const bg = ctx.createLinearGradient(0, 0, 0, ch)
      bg.addColorStop(0, "#0a1030")
      bg.addColorStop(0.55, "#070b1e")
      bg.addColorStop(1, "#0d0a2e")
      ctx.fillStyle = bg
      ctx.fillRect(0, 0, cw, ch)
      for (const [nx, ny, nr, color] of [[70, 130, 170, "rgba(90,70,200,0.16)"], [340, 420, 190, "rgba(30,140,180,0.13)"], [330, 90, 130, "rgba(200,80,160,0.10)"]] as const) {
        const x = (nx / W) * cw
        const y = (ny / H) * ch
        const radius = nr * Math.max(cw / W, ch / H)
        const nebula = ctx.createRadialGradient(x, y, 0, x, y, radius)
        nebula.addColorStop(0, color)
        nebula.addColorStop(1, "rgba(0,0,0,0)")
        ctx.fillStyle = nebula
        ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2)
      }
      for (const star of STARS) {
        ctx.globalAlpha = star.a
        ctx.fillStyle = "rgba(230,238,255,1)"
        ctx.beginPath(); ctx.arc((star.x / W) * cw, (star.y / H) * ch, star.r, 0, Math.PI * 2); ctx.fill()
      }
      ctx.globalAlpha = 1
      ctx.setTransform(dpr * view.scale, 0, 0, dpr * view.scale, dpr * view.offsetX, dpr * view.offsetY)
      // glass container, exactly as in the demo
      ctx.beginPath()
      ctx.roundRect(9, 34, 382, 539, 18)
      ctx.fillStyle = "rgba(140,170,255,0.055)"
      ctx.fill()
      ctx.strokeStyle = warningRef.current ? `rgba(255,90,90,${0.65 + Math.sin(now / 180) * 0.35})` : "rgba(110,220,235,0.55)"
      ctx.lineWidth = 2.4
      ctx.stroke()
      // danger line
      ctx.strokeStyle = warningRef.current ? `rgba(255,70,70,${0.7 + Math.sin(now / 110) * 0.3})` : "rgba(255,120,120,0.4)"
      ctx.setLineDash([7, 7])
      ctx.lineWidth = warningRef.current ? 3 : 1.8
      ctx.beginPath(); ctx.moveTo(WALL_L, DANGER_Y); ctx.lineTo(WALL_R, DANGER_Y); ctx.stroke()
      ctx.setLineDash([])
      for (const b of bodies) {
        const easeOutBack = (t: number) => 1 + 2.70158 * Math.pow(t - 1, 3) + 1.70158 * Math.pow(t - 1, 2)
        const scale = b.pop >= 1 ? 1 : (0.55 + 0.45 * easeOutBack(b.pop)) * (1 + Math.sin(b.pop * Math.PI * 2.4) * (1 - b.pop) * 0.17)
        drawPlanet(ctx, b.tier, b.x, b.y, scale, 1)
      }
      // aim guide, ghost at the landing spot, orbiting drop planet
      if (active && now >= cooldownRef.current) {
        const tier = currentRef.current
        const r = PLANETS[tier].r
        const x = Math.max(WALL_L + r, Math.min(WALL_R - r, aimXRef.current))
        let landingY = FLOOR_Y - r
        for (const b of bodies) {
          const rb = PLANETS[b.tier].r
          const dx = Math.abs(b.x - x)
          if (dx < r + rb) {
            const contactY = b.y - Math.sqrt((r + rb) ** 2 - dx ** 2)
            if (contactY > DROP_Y) landingY = Math.min(landingY, contactY)
          }
        }
        ctx.strokeStyle = "rgba(255,255,255,0.35)"
        ctx.setLineDash([3, 9])
        ctx.lineWidth = 2
        ctx.beginPath(); ctx.moveTo(x, DROP_Y + r + 4); ctx.lineTo(x, landingY); ctx.stroke()
        ctx.setLineDash([])
        // Ghost is only a translucent outline, no face, so it can
        // never be mistaken for a real planet or hide popups.
        ctx.globalAlpha = 0.14 + 0.04 * Math.sin(now * 0.005)
        ctx.fillStyle = PLANETS[tier].base
        ctx.beginPath(); ctx.arc(x, landingY, r, 0, Math.PI * 2); ctx.fill()
        ctx.globalAlpha = 1
        ctx.strokeStyle = "rgba(62,230,216,0.85)"
        ctx.lineWidth = 2
        ctx.setLineDash([5, 6])
        ctx.beginPath(); ctx.arc(x, landingY, r + 2, 0, Math.PI * 2); ctx.stroke()
        ctx.setLineDash([])
        const bobY = DROP_Y + Math.sin(now * 0.003) * 2.5
        ctx.strokeStyle = "rgba(62,230,216,0.65)"
        ctx.lineWidth = 1.8
        ctx.beginPath(); ctx.ellipse(x, bobY, r + 9, (r + 9) * 0.36, -0.35, 0, Math.PI * 2); ctx.stroke()
        const satAngle = now / 650
        ctx.fillStyle = "#3ee6d8"
        ctx.beginPath()
        ctx.arc(x + Math.cos(satAngle) * (r + 9), bobY + Math.sin(satAngle) * (r + 9) * 0.36, 3, 0, Math.PI * 2)
        ctx.fill()
        drawPlanet(ctx, tier, x, bobY, 1, 1)
      }
      // score popups at the merge spot, exactly as in the demo:
      // Fredoka 700 21px, dark outline, fading while floating up.
      // Drawn on the canvas inside the field, so the field and the
      // layout around it never jump.
      ctx.textAlign = "center"
      for (const p of popupsRef.current) {
        ctx.globalAlpha = Math.min(1, p.life * 1.6)
        ctx.font = "700 21px 'Fredoka', system-ui, sans-serif"
        ctx.fillStyle = p.color
        ctx.strokeStyle = "rgba(10,12,40,0.65)"
        ctx.lineWidth = 4
        ctx.strokeText(p.text, p.x, p.y)
        ctx.fillText(p.text, p.x, p.y)
      }
      ctx.globalAlpha = 1
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [finishGame, playMerge, vibrate])

  useEffect(() => { currentRef.current = current }, [current])

  const loadBoard = useCallback(async (which: BoardRange) => {
    if (boardInflightRef.current.has(which)) return
    boardInflightRef.current.add(which)
    setBoardLoadingTabs((prev) => ({ ...prev, [which]: true }))
    try {
      const res = await fetch(`/api/leaderboard?range=${which}`, { cache: "no-store" })
      const data = await res.json()
      if (!res.ok || data.offline) throw new Error("offline")
      const player = (() => { try { return localStorage.getItem("orbidrop-planet-player") || "" } catch { return "" } })()
      const fresh: BoardData = {
        offline: false,
        entries: (data.entries as (Entry & { player_key?: string })[]).map((e) => ({
          name: e.name, score: e.score, biggest: e.biggest, created_at: e.created_at,
          mine: !!player && e.player_key === player,
        })),
      }
      setBoardCache((prev) => {
        const next = { ...prev, [which]: fresh }
        try { localStorage.setItem("orbidrop-planet-board-cache", JSON.stringify(next)) } catch { /* private mode */ }
        return next
      })
    } catch {
      // A failed refresh keeps the cached list on screen; the
      // offline note only appears when nothing was ever loaded.
      setBoardCache((prev) => (prev[which] && !prev[which]?.offline ? prev : { ...prev, [which]: { entries: [], offline: true } }))
    } finally {
      boardInflightRef.current.delete(which)
      setBoardLoadingTabs((prev) => ({ ...prev, [which]: false }))
    }
  }, [])

  // Preload both tabs in the background as soon as the game starts,
  // so the leaderboard is already there when it is first opened.
  useEffect(() => { void loadBoard("all"); void loadBoard("week") }, [loadBoard])

  // Opening the board or switching tabs refreshes silently behind
  // the cached results.
  useEffect(() => { if (panel === "board") void loadBoard(tab) }, [panel, tab, loadBoard])

  const submitScore = useCallback(async () => {
    const clean = name.trim().slice(0, 16)
    if (clean.length < 2) { setNotice("Pick a name with at least 2 characters."); return }
    try {
      localStorage.setItem("orbidrop-planet-name", clean)
      setSavedName(clean)
      const res = await fetch("/api/leaderboard", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: clean,
          score: stateRef.current.score,
          biggest: Math.max(0, stateRef.current.biggest),
          player_key: localStorage.getItem("orbidrop-planet-player") || "",
        }),
      })
      const data = await res.json()
      if (!res.ok || data.offline) { setNotice("Leaderboard is offline right now – your score is saved on this device."); return }
      void loadBoard("all"); void loadBoard("week")
      setRank(typeof data.rank === "number" ? data.rank : null)
      setNotice(data.rank ? `You are #${data.rank} all time!` : "Score saved!")
    } catch { setNotice("Leaderboard is offline right now – your score is saved on this device.") }
  }, [name, loadBoard])

  const share = useCallback(async () => {
    // Share image for the planet merge game: score, biggest planet with
    // its face, the Moon-to-Sun chain and orbidrop.com. No daily, no
    // target number, no personal data.
    try { await document.fonts.load("700 110px Fredoka") } catch { /* fall back to sans-serif */ }
    const c = document.createElement("canvas")
    c.width = 1080; c.height = 1350
    const ctx = c.getContext("2d")
    if (!ctx) return
    const bg = ctx.createLinearGradient(0, 0, 0, 1350)
    bg.addColorStop(0, "#0b1026"); bg.addColorStop(1, "#1b2450")
    ctx.fillStyle = bg; ctx.fillRect(0, 0, 1080, 1350)
    // Deterministic star field, like the play field background.
    let seed = 42
    const rand = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648 }
    for (let i = 0; i < 160; i++) {
      ctx.globalAlpha = 0.25 + rand() * 0.75
      ctx.fillStyle = "#ffffff"
      ctx.beginPath()
      ctx.arc(rand() * 1080, rand() * 1350, 1 + rand() * 2.4, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.globalAlpha = 1
    ctx.textAlign = "center"
    ctx.fillStyle = "#ffffff"
    ctx.font = "700 118px Fredoka, sans-serif"
    ctx.fillText("Orbidrop", 540, 180)
    ctx.font = "500 52px Fredoka, sans-serif"
    ctx.fillStyle = "#a5b4fc"
    ctx.fillText("planet merge game", 540, 252)
    const tier = Math.max(0, stateRef.current.biggest)
    // Biggest planet, normalised to the same big size whatever the tier,
    // drawn with the sharp in-game face and patterns.
    const targetR = 235
    ctx.save()
    ctx.translate(540, 565)
    ctx.scale(targetR / PLANETS[tier].r, targetR / PLANETS[tier].r)
    drawPlanet(ctx, tier, 0, 0, 1, 1)
    ctx.restore()
    ctx.fillStyle = "#ffffff"
    ctx.font = "700 88px Fredoka, sans-serif"
    ctx.fillText(`I made ${PLANETS[tier].name}!`, 540, 935)
    // Score in a yellow pill, the Drop-button accent (#ffb340).
    const scoreText = `${fmt(stateRef.current.score)} points`
    ctx.font = "700 76px Fredoka, sans-serif"
    const pillW = ctx.measureText(scoreText).width + 110
    ctx.fillStyle = "#ffb340"
    ctx.beginPath()
    ctx.roundRect(540 - pillW / 2, 975, pillW, 118, 59)
    ctx.fill()
    ctx.fillStyle = "#2a1800"
    ctx.fillText(scoreText, 540, 1058)
    ctx.font = "500 50px Fredoka, sans-serif"
    ctx.fillStyle = "#c7d2fe"
    ctx.fillText(tier >= 9 ? "Can you make the Sun too?" : "Can you make the Sun?", 540, 1170)
    // Planet chain Moon to Sun, reached planets full, the rest dimmed.
    const chainY = 1262
    PLANETS.forEach((planet, i) => {
      const x = 108 + i * 96
      const r = 17 + i * 2.6
      ctx.save()
      ctx.translate(x, chainY)
      ctx.scale(r / planet.r, r / planet.r)
      drawPlanet(ctx, i, 0, 0, 1, i <= tier ? 1 : 0.3)
      ctx.restore()
    })
    ctx.font = "700 46px Fredoka, sans-serif"
    ctx.fillStyle = "#ffb340"
    ctx.fillText("https://orbidrop.com", 540, 1332)
    const blob = await new Promise<Blob | null>((res) => c.toBlob(res, "image/png"))
    if (!blob) return
    const file = new File([blob], "orbidrop-result.png", { type: "image/png" })
    // Share text always carries the game link, so recipients can play
    // right away even when an app drops the separate url field.
    const planetLabel = tier === 0 || tier >= 9 ? `the ${PLANETS[tier].name}` : PLANETS[tier].name
    const shareText = `I made ${planetLabel} in Orbidrop! Score ${fmt(stateRef.current.score)}. ${tier >= 9 ? "Can you make the Sun too?" : "Can you make the Sun?"} https://orbidrop.com`
    const shareData: ShareData = { files: [file], title: "Orbidrop", text: shareText, url: "https://orbidrop.com" }
    const fileShareData: ShareData = { files: [file], title: "Orbidrop", text: shareText }
    try {
      if (navigator.canShare?.(shareData)) {
        await navigator.share(shareData)
        setToast("Shared · link included")
        window.setTimeout(() => setToast(""), 3000)
        return
      }
      if (navigator.canShare?.(fileShareData)) {
        await navigator.share(fileShareData)
        setToast("Shared · link included")
        window.setTimeout(() => setToast(""), 3000)
        return
      }
      throw new Error("no file share")
    } catch (err) {
      // User dismissed the share sheet: do not download behind their back.
      if (err instanceof DOMException && err.name === "AbortError") return
      const url = URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url; a.download = "orbidrop-result.png"; a.click()
      URL.revokeObjectURL(url)
      // Download fallback: copy the share text with the link so it can be
      // pasted next to the downloaded image.
      let copied = false
      try { await navigator.clipboard.writeText(shareText); copied = true } catch { /* clipboard unavailable */ }
      setToast(copied ? "Image downloaded · link copied" : "Result image downloaded")
      window.setTimeout(() => setToast(""), 3500)
    }
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) return
      if (e.key === "ArrowLeft") { e.preventDefault(); aimXRef.current = Math.max(WALL_L, aimXRef.current - (e.shiftKey ? 26 : 14)) }
      else if (e.key === "ArrowRight") { e.preventDefault(); aimXRef.current = Math.min(WALL_R, aimXRef.current + (e.shiftKey ? 26 : 14)) }
      else if (e.key === " " || e.key === "ArrowDown") { e.preventDefault(); drop() }
      else if (e.key.toLowerCase() === "p") setPaused((v) => !v)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [drop])

  const pointerX = (e: { clientX: number; currentTarget: HTMLElement }) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const view = fieldView(rect.width, rect.height)
    aimXRef.current = (e.clientX - rect.left - view.offsetX) / view.scale
  }

  const icon = (path: ReactNode) => (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{path}</svg>
  )
  const btn = "flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-full text-sm leading-none text-[#f2f4ff]"

  const nudge = (dir: number) => {
    aimXRef.current = Math.max(WALL_L, Math.min(WALL_R, aimXRef.current + dir * 26))
  }

  return (
    <div className="mx-auto flex min-h-0 w-full max-w-[34rem] flex-1 flex-col" style={{ fontFamily: "var(--font-fredoka), Fredoka, sans-serif", color: "#f2f4ff" }}>
      {/* Slim header: fixed 56px, no visible title, text never resizes the field */}
      <header className="flex h-[56px] shrink-0 items-center justify-between gap-2 px-3 py-0.5">
        <div className="min-w-0 flex-1">
          <div className="flex h-6 items-baseline gap-2 overflow-hidden whitespace-nowrap">
            <span className="text-[10px] font-semibold uppercase tracking-wide text-[#9aa3c7]">Score</span>
            <span className="text-[22px] font-extrabold leading-none tabular-nums text-[#f2f4ff]">{fmt(score)}</span>
          </div>
          <div className="h-[13px] truncate text-[10px] leading-[13px] text-[#9aa3c7]">
            Best: <span className="font-semibold text-[#ffd34d]">{fmt(Math.max(best, score))}</span>
            <span> · Now: {PLANETS[current].name}</span>{biggest >= 0 ? <span> · Biggest: {PLANETS[biggest].name}</span> : null}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <div className="flex h-[50px] w-[50px] shrink-0 flex-col items-center justify-center rounded-xl bg-[#121836] px-1" aria-label={`Next ${PLANETS[next].name}`}>
            <div className="text-[9px] font-semibold uppercase leading-none tracking-wide text-[#9aa3c7]">Next</div>
            <div className="flex h-[23px] w-[23px] items-center justify-center">
              <PlanetIcon tier={next} size={Math.max(15, Math.min(24, PLANETS[next].r * 0.7))} />
            </div>
            <div className="h-[12px] w-full truncate text-center text-[10px] font-semibold leading-[12px] text-[#f2f4ff]">{PLANETS[next].name}</div>
          </div>
          <button type="button" className={btn} style={sound ? { background: "#1d3a4a", boxShadow: "inset 0 0 0 1px #3ee6d8" } : { background: "#121836", opacity: 0.7 }} aria-label={sound ? "Turn sound off" : "Turn sound on"} onClick={() => setSound(!sound)}>{sound ? icon(<><path d="M11 5 6 9H3v6h3l5 4z" fill="currentColor" stroke="none"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/></>) : icon(<><path d="M11 5 6 9H3v6h3l5 4z" fill="currentColor" stroke="none"/><path d="m16 9 6 6M22 9l-6 6"/></>)}</button>
          <button type="button" className={`${btn} bg-[#121836]`} aria-label="How to play" onClick={() => setPanel(panel === "info" ? "none" : "info")}>{icon(<><circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><circle cx="12" cy="8" r="0.5" fill="currentColor"/></>)}</button>
          <button type="button" className={`${btn} bg-[#121836] text-sm`} aria-label={paused ? "Resume" : "Pause"} onClick={() => setPaused(!paused)}>{paused ? icon(<path d="M8 5v14l11-7z" fill="currentColor" stroke="none"/>) : icon(<><path d="M9 5v14M15 5v14" strokeWidth="3"/></>)}</button>
        </div>
      </header>

      {/* Slim hint/banner/warning line: fixed 20px */}
      <div className="flex h-5 shrink-0 items-center justify-center overflow-hidden px-3 text-center">
        {danger && !over && !paused ? (
          <span className="truncate text-[13px] font-bold text-[#ff8a8a]">⚠️ Over the red line – {dangerSecs.toFixed(1)}s to merge!</span>
        ) : banner || notice ? (
          <span className="truncate text-sm font-bold text-[#ffd34d]">{banner || notice}</span>
        ) : warning ? (
          <span className="truncate text-[13px] font-bold text-[#ff8a8a]">⚠️ Careful – the container is almost full!</span>
        ) : (
          <span className="truncate text-xs text-[#9aa3c7]">Drag to aim, release to drop!</span>
        )}
      </div>

      {/* Demo play field: wrapper fills remaining height; the 400x580 field is
          uniformly scaled and centred inside it, so fixed header/hint/footer
          keep it stable and text changes never resize it. */}
      <div className="relative mx-1 min-h-0 flex-1 overflow-hidden rounded-3xl">
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          className="absolute inset-0 block h-full w-full touch-none select-none"
          aria-label="Orbidrop play field. Drag to aim, release to drop the planet."
          onPointerDown={(e) => { ensureAudio(); pointerX(e) }}
          onPointerMove={(e) => { if (e.buttons > 0 || e.pointerType === "mouse") pointerX(e) }}
          onPointerUp={(e) => { pointerX(e); drop() }}
        />
        {!ready && (
          <div className="absolute inset-0 flex items-center justify-center bg-[#070b18]/70 text-sm font-semibold text-indigo-200">Loading planets…</div>
        )}
        {toast && (
          <div className="pointer-events-none absolute inset-x-0 bottom-4 z-50 flex justify-center px-4">
            <span className="rounded-full bg-[#ffb340] px-4 py-2 text-sm font-bold text-[#2a1800] shadow-lg">{toast}</span>
          </div>
        )}
        {paused && !over && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-[#070b18]/80">
            <div className="text-3xl font-bold text-white">Paused</div>
            <button type="button" className="rounded-full bg-[#ffb340] px-8 py-3 text-lg font-bold text-[#2a1800]" onClick={() => setPaused(false)}>Keep playing</button>
            {confirmRestart ? (
              <>
                <div className="text-base text-indigo-200">Discard {fmt(score)} points and restart?</div>
                <div className="flex gap-2">
                  <button type="button" className="rounded-full bg-white/10 px-6 py-3 text-base font-bold text-white" onClick={() => setConfirmRestart(false)}>Keep run</button>
                  <button type="button" className="rounded-full bg-[#ff8a8a] px-6 py-3 text-base font-bold text-[#2a0a0a]" onClick={restart}>Restart</button>
                </div>
              </>
            ) : (
              <button type="button" className="rounded-full bg-white/10 px-8 py-3 text-lg font-bold text-white" onClick={() => (score > 0 ? setConfirmRestart(true) : restart())}>Restart</button>
            )}
          </div>
        )}
        {over && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[#070b18]/85 px-6 text-center">
            <div className="text-3xl font-bold text-white">Game over</div>
            <div className="text-lg text-indigo-200">Biggest planet: <strong className="text-white">{PLANETS[Math.max(0, biggest)].name}</strong></div>
            <div className="text-4xl font-bold text-amber-200">{fmt(score)} points</div>
            <div className="text-base text-indigo-200">Best: <strong className="text-amber-200">{fmt(Math.max(best, score))}</strong></div>
            <div className="text-sm text-indigo-300">{finalStats.drops} drops · longest chain ×{Math.max(1, finalStats.longestChain)} · {Math.floor(finalStats.seconds / 60)}:{String(finalStats.seconds % 60).padStart(2, "0")} min</div>
            {(() => { const m = todaysMission(); const done = ("tier" in m && biggest >= m.tier) || ("chain" in m && finalStats.longestChain >= m.chain) || ("score" in m && score >= m.score); return <div className="text-sm font-semibold text-teal-300">Today&apos;s mission: {m.label} {done ? "✓ done" : ""}</div> })()}
            {rank !== null && <div className="text-base font-semibold text-teal-300">Rank #{rank} all time</div>}
            <div className="mt-1 flex w-full max-w-[300px] gap-2">
              <input
                value={name}
                onChange={(e) => setName(e.target.value.slice(0, 16))}
                placeholder="Your name"
                aria-label="Your name for the leaderboard"
                className="h-11 min-w-0 flex-1 rounded-full bg-white/10 px-4 text-base text-white placeholder:text-indigo-300"
              />
              <button type="button" className="h-11 shrink-0 rounded-full bg-[#ffb340] px-4 font-bold text-[#2a1800]" onClick={() => void submitScore()}>Save</button>
            </div>
            <div className="flex h-6 items-center overflow-hidden text-sm text-indigo-200"><span className="truncate">{notice}</span></div>
            <div className="flex gap-2">
              <button type="button" className="rounded-full bg-[#ffb340] px-7 py-3 text-lg font-bold text-[#2a1800]" onClick={restart}>Play again</button>
              <button type="button" className="rounded-full bg-white/10 px-7 py-3 text-lg font-bold text-white" onClick={() => void share()}>Share</button>
            </div>
          </div>
        )}
        {panel !== "none" && (
          <div className="absolute inset-0 z-40 bg-[#070b18]/60" onClick={() => setPanel("none")}>
          <div className="absolute inset-x-3 top-3 max-h-[92%] overflow-y-auto rounded-3xl bg-[#0d1330]/97 p-4 text-white shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <div className="text-xl font-bold">{panel === "board" ? "Leaderboard" : "How to play"}</div>
              <button type="button" className={`${btn} bg-[#121836]`} aria-label="Close" onClick={() => setPanel("none")}>✕</button>
            </div>
            {panel === "info" ? (
              <div className="mt-2 text-[15px] leading-relaxed text-indigo-100">
                <p>Drag to aim, release to drop. Two planets of the same kind merge into the next bigger one. Make the Sun – but if a planet stays over the red line, the game ends after a short warning.</p>
                <p className="mt-3 font-bold text-white">Planet order (real diameters)</p>
                <ul className="mt-1 space-y-1">
                  {PLANETS.map((p, i) => (
                    <li key={p.name} className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-2">
                        <PlanetIcon tier={i} size={22} />
                        {p.name}
                      </span>
                      <span className="text-indigo-300">⌀ {fmt(p.diameterKm)} km</span>
                    </li>
                  ))}
                </ul>
                <p className="mt-3">Tip: keep big planets at the bottom and merge in chains for up to ×5 points.</p>
                <p className="mt-3 font-bold text-teal-300">Today&apos;s mission: {todaysMission().label}</p>
                <p className="mt-1 text-indigo-300">Optional – the endless game never locks. Keyboard: ← → aim, Space drops, P pauses.</p>
              </div>
            ) : (
              <div className="mt-2">
                <div className="flex gap-2">
                  {(["all", "week"] as const).map((t) => (
                    <button key={t} type="button" onClick={() => setTab(t)}
                      className={`h-9 flex-1 rounded-full font-bold ${tab === t ? "bg-[#ffb340] text-[#2a1800]" : "bg-white/10 text-white"}`}>
                      {t === "all" ? "All time" : "This week"}
                    </button>
                  ))}
                </div>
                <div className="mt-3 text-[15px] text-indigo-100">
                  Your best{score > best ? " (incl. current game)" : ""}: <strong className="text-amber-200">{fmt(Math.max(best, score))}</strong>
                  {bestDate ? <span className="text-indigo-300"> · {new Date(`${bestDate}T00:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}</span> : null}
                  {games > 0 ? <span className="text-indigo-300"> · {games} {games === 1 ? "game" : "games"}</span> : null}
                  {savedName ? <span className="text-indigo-300"> · playing as {savedName}</span> : null}
                </div>
                <div className="mt-2 flex gap-2">
                  <input
                    value={name}
                    onChange={(e) => setName(e.target.value.slice(0, 16))}
                    placeholder="Your name"
                    aria-label="Your name for the leaderboard"
                    className="h-10 min-w-0 flex-1 rounded-full bg-white/10 px-4 text-base text-white placeholder:text-indigo-300"
                  />
                  <button type="button" className="h-10 shrink-0 rounded-full bg-[#ffb340] px-4 font-bold text-[#2a1800]"
                    onClick={() => {
                      const clean = name.trim().slice(0, 16)
                      if (clean.length < 2) { setNotice("Pick a name with at least 2 characters."); return }
                      try { localStorage.setItem("orbidrop-planet-name", clean) } catch { /* ignore */ }
                      setSavedName(clean)
                      setNotice(`Playing as ${clean}`)
                      window.setTimeout(() => setNotice(""), 2500)
                    }}>
                    {savedName ? "Rename" : "Save name"}
                  </button>
                </div>
                {boardLoading ? (
                  <p className="mt-3 text-[15px] text-indigo-200">Loading leaderboard…</p>
                ) : boardOffline ? (
                  <p className="mt-3 text-[15px] text-indigo-200">The public leaderboard is offline right now. Your own best score is saved on this device.</p>
                ) : entries.length === 0 ? (
                  <p className="mt-3 text-[15px] text-indigo-200">No scores yet – be the first on the list!</p>
                ) : (
                  <ol className="mt-3 space-y-1.5">
                    {entries.map((e, i) => (
                      <li key={`${e.name}-${i}`} className={`flex items-center justify-between gap-2 rounded-2xl px-3 py-2 ${e.mine ? "bg-teal-400/20" : "bg-white/5"}`}>
                        <span className="min-w-0 truncate font-semibold">{i + 1}. {e.name}{e.mine ? " · YOU" : ""}</span>
                        <span className="shrink-0 text-indigo-200">{PLANETS[Math.min(9, Math.max(0, e.biggest))].name} · <strong className="text-amber-200">{fmt(e.score)}</strong></span>
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            )}
          </div>
          </div>
        )}
      </div>

      {/* Demo footer: fixed 104px total */}
      <footer className="shrink-0 px-3 pb-2.5 pt-1.5">
        {/* Share left, subtle aim arrows flanking the Drop button, Drop
            exactly centred, leaderboard right: symmetric columns keep the
            Drop button in the middle regardless of the side buttons. */}
        <div className="grid h-11 grid-cols-[2.5rem_1.25rem_minmax(0,1fr)_1.25rem_2.5rem] items-center gap-1.5">
          <button type="button" className="flex h-10 w-10 shrink-0 items-center justify-center justify-self-start rounded-full bg-[#121836] text-base leading-none text-[#f2f4ff]" aria-label="Share result" onClick={() => void share()}>{icon(<><circle cx="6" cy="12" r="2.5"/><circle cx="17" cy="5.5" r="2.5"/><circle cx="17" cy="18.5" r="2.5"/><path d="m8.2 10.8 6.6-4M8.2 13.2l6.6 4"/></>)}</button>
          <button type="button" className="flex h-10 w-5 shrink-0 items-center justify-center justify-self-center text-xl leading-none text-[#9aa3c7] opacity-60" aria-label="Move left" disabled={over || paused || panel !== "none"} onClick={() => nudge(-1)}>‹</button>
          <button type="button" disabled={over || paused || panel !== "none"} className="h-10 w-full min-w-0 max-w-[220px] justify-self-center truncate rounded-full bg-[#ffb340] px-4 text-[15px] font-extrabold text-[#2a1800] disabled:opacity-40" onClick={drop}>
            Drop planet
          </button>
          <button type="button" className="flex h-10 w-5 shrink-0 items-center justify-center justify-self-center text-xl leading-none text-[#9aa3c7] opacity-60" aria-label="Move right" disabled={over || paused || panel !== "none"} onClick={() => nudge(1)}>›</button>
          <button type="button" className="flex h-10 w-10 shrink-0 items-center justify-center justify-self-end rounded-full bg-[#121836] text-base leading-none text-[#f2f4ff]" aria-label="Leaderboard" onClick={() => setPanel(panel === "board" ? "none" : "board")}>{icon(<><path d="M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 5H4a3 3 0 0 0 3 4M17 5h3a3 3 0 0 1-3 4M12 14v3M8.5 20h7M12 17v3"/></>)}</button>
        </div>
        <div className="mt-1 flex h-10 items-end overflow-hidden" aria-label="Planet order from Moon to Sun">
          {PLANETS.map((p, i) => {
            const reached = i <= biggest
            const size = 11 + i * 1.7
            return (
              <div key={p.name} title={`${p.name} · ⌀ ${fmt(p.diameterKm)} km`} className="flex min-w-0 flex-1 flex-col items-center justify-end">
                <span className="block shrink-0" style={{ opacity: reached ? 1 : 0.32 }}>
                  <PlanetIcon tier={i} size={size + 5} />
                </span>
                <span className={`mt-0.5 w-full truncate text-center text-[8px] leading-none ${reached ? "font-bold text-[#f2f4ff]" : "text-[#9aa3c7]"}`}>{p.name}</span>
              </div>
            )
          })}
        </div>
      </footer>
    </div>
  )
}

function drawFace(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, alpha: number) {
  // Cute demo face: cheeks, dark eyes with a highlight, small smile.
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.fillStyle = "rgba(255,143,163,0.8)"
  for (const side of [-1, 1]) {
    ctx.beginPath()
    ctx.ellipse(x + side * r * 0.55, y + r * 0.19, r * 0.16, r * 0.1, 0, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.fillStyle = "#2b2118"
  for (const side of [-1, 1]) {
    ctx.beginPath()
    ctx.ellipse(x + side * r * 0.32, y - r * 0.07, Math.max(1.6, r * 0.09), Math.max(2.2, r * 0.13), 0, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.fillStyle = "#ffffff"
  for (const side of [-1, 1]) {
    ctx.beginPath()
    ctx.arc(x + side * r * 0.32 - r * 0.03, y - r * 0.12, Math.max(0.8, r * 0.035), 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.strokeStyle = "#2b2118"
  ctx.lineWidth = Math.max(1.6, r * 0.075)
  ctx.lineCap = "round"
  ctx.beginPath()
  ctx.arc(x, y + r * 0.08, r * 0.17, Math.PI * 0.15, Math.PI * 0.85)
  ctx.stroke()
  ctx.restore()
}

function drawPlanet(ctx: CanvasRenderingContext2D, tier: number, x: number, y: number, scale: number, alpha: number) {
  const p = PLANETS[tier]
  const r = p.r * scale
  ctx.save()
  ctx.globalAlpha = alpha
  // Sun: crisp short rays instead of a soft glow, so the edge stays sharp.
  if (tier === 9) {
    ctx.fillStyle = "#f59e0b"
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2
      ctx.beginPath()
      ctx.moveTo(x + Math.cos(a - 0.11) * r * 1.02, y + Math.sin(a - 0.11) * r * 1.02)
      ctx.lineTo(x + Math.cos(a) * r * 1.24, y + Math.sin(a) * r * 1.24)
      ctx.lineTo(x + Math.cos(a + 0.11) * r * 1.02, y + Math.sin(a + 0.11) * r * 1.02)
      ctx.closePath()
      ctx.fill()
    }
  }
  // Saturn ring behind the planet; the front arc is drawn after the face.
  if (tier === 7) {
    ctx.strokeStyle = "#e9c46a"
    ctx.lineWidth = Math.max(3, r * 0.16)
    ctx.beginPath()
    ctx.ellipse(x, y + r * 0.12, r * 1.38, r * 0.38, -0.18, 0, Math.PI * 2)
    ctx.stroke()
  }
  // Flat base colour (no matte radial gradient) with a hard-edged shade
  // crescent and highlight, like the demo planets.
  ctx.fillStyle = p.base
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill()
  ctx.save()
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.clip()
  ctx.globalAlpha = alpha * 0.3
  ctx.fillStyle = p.c2
  ctx.beginPath(); ctx.arc(x + r * 0.48, y + r * 0.38, r, 0, Math.PI * 2); ctx.fill()
  ctx.globalAlpha = alpha
  if (tier === 0 || tier === 1) {
    for (const [cx, cy, cr] of [[-0.36, -0.21, 0.19], [0.31, 0.26, 0.24], [0.05, -0.48, 0.14], [-0.17, 0.48, 0.17]] as const) {
      ctx.globalAlpha = alpha * 0.45
      ctx.fillStyle = p.accent
      ctx.beginPath(); ctx.arc(x + cx * r, y + cy * r, cr * r, 0, Math.PI * 2); ctx.fill()
      ctx.globalAlpha = alpha * 0.7
      ctx.strokeStyle = p.c2
      ctx.lineWidth = Math.max(1.2, r * 0.045)
      ctx.stroke()
    }
    ctx.globalAlpha = alpha
  } else if (tier === 2) {
    ctx.globalAlpha = alpha * 0.5
    ctx.fillStyle = p.accent
    ctx.beginPath(); ctx.ellipse(x - r * 0.38, y + r * 0.33, r * 0.48, r * 0.24, -0.2, 0, Math.PI * 2); ctx.fill()
    ctx.globalAlpha = alpha * 0.65
    ctx.fillStyle = p.c1
    ctx.beginPath(); ctx.ellipse(x + r * 0.43, y - r * 0.38, r * 0.36, r * 0.19, -0.2, 0, Math.PI * 2); ctx.fill()
    ctx.globalAlpha = alpha
    ctx.fillStyle = "#fff7ed"
    ctx.beginPath(); ctx.ellipse(x, y - r * 0.95, r * 0.4, r * 0.19, 0, 0, Math.PI * 2); ctx.fill()
  } else if (tier === 3) {
    ctx.lineCap = "round"
    ctx.globalAlpha = alpha * 0.8
    ctx.strokeStyle = "#fff0d0"
    ctx.lineWidth = r * 0.17
    ctx.beginPath()
    ctx.moveTo(x - r, y - r * 0.29)
    ctx.quadraticCurveTo(x - r * 0.24, y - r * 0.62, x + r * 0.48, y - r * 0.33)
    ctx.quadraticCurveTo(x + r * 0.85, y - r * 0.2, x + r * 1.1, y - r * 0.43)
    ctx.stroke()
    ctx.globalAlpha = alpha * 0.55
    ctx.strokeStyle = p.accent
    ctx.lineWidth = r * 0.14
    ctx.beginPath()
    ctx.moveTo(x - r * 1.05, y + r * 0.38)
    ctx.quadraticCurveTo(x - r * 0.19, y + r * 0.1, x + r * 0.57, y + r * 0.38)
    ctx.quadraticCurveTo(x + r * 0.9, y + r * 0.5, x + r * 1.1, y + r * 0.24)
    ctx.stroke()
    ctx.globalAlpha = alpha
  } else if (tier === 4) {
    ctx.fillStyle = "#22c55e"
    ctx.strokeStyle = "#15803d"
    ctx.lineWidth = Math.max(1.4, r * 0.045)
    const blob = (pts: [number, number][]) => {
      ctx.beginPath()
      ctx.moveTo(x + pts[0][0] * r, y + pts[0][1] * r)
      for (let i = 1; i < pts.length; i++) {
        const [px, py] = pts[i]
        const [qx, qy] = pts[(i + 1) % pts.length]
        ctx.quadraticCurveTo(x + px * r, y + py * r, x + ((px + qx) / 2) * r, y + ((py + qy) / 2) * r)
      }
      ctx.closePath(); ctx.fill(); ctx.stroke()
    }
    blob([[-0.81, -0.43], [-0.43, -0.81], [-0.05, -0.57], [0.1, -0.24], [-0.29, -0.14], [-0.71, -0.19]])
    blob([[0.29, 0.05], [0.71, -0.19], [0.86, 0.14], [0.71, 0.52], [0.33, 0.43], [0.1, 0.29]])
    ctx.fillStyle = "#16a34a"
    blob([[-0.33, 0.57], [0.05, 0.38], [0.24, 0.67], [0.05, 1], [-0.29, 0.86], [-0.48, 0.71]])
    ctx.fillStyle = "#ffffff"
    ctx.beginPath(); ctx.ellipse(x, y - r * 0.95, r * 0.43, r * 0.19, 0, 0, Math.PI * 2); ctx.fill()
  } else if (tier === 5) {
    ctx.lineCap = "round"
    ctx.globalAlpha = alpha * 0.85
    ctx.strokeStyle = "#dbeafe"
    ctx.lineWidth = r * 0.14
    ctx.beginPath(); ctx.moveTo(x - r, y - r * 0.38); ctx.quadraticCurveTo(x, y - r * 0.62, x + r, y - r * 0.38); ctx.stroke()
    ctx.globalAlpha = alpha * 0.8
    ctx.fillStyle = p.c2
    ctx.beginPath(); ctx.ellipse(x + r * 0.33, y + r * 0.33, r * 0.33, r * 0.19, 0, 0, Math.PI * 2); ctx.fill()
    ctx.globalAlpha = alpha * 0.7
    ctx.strokeStyle = "#93c5fd"
    ctx.lineWidth = r * 0.12
    ctx.beginPath(); ctx.moveTo(x - r, y + r * 0.62); ctx.quadraticCurveTo(x, y + r * 0.38, x + r, y + r * 0.62); ctx.stroke()
    ctx.globalAlpha = alpha
  } else if (tier === 6) {
    ctx.lineCap = "round"
    ctx.globalAlpha = alpha * 0.75
    ctx.strokeStyle = "#ecfeff"
    ctx.lineWidth = r * 0.21
    ctx.beginPath(); ctx.moveTo(x - r * 1.05, y + r * 0.24); ctx.quadraticCurveTo(x, y - r * 0.19, x + r * 1.05, y - r * 0.52); ctx.stroke()
    ctx.globalAlpha = alpha * 0.55
    ctx.strokeStyle = p.c2
    ctx.lineWidth = r * 0.14
    ctx.beginPath(); ctx.moveTo(x - r * 1.05, y + r * 0.67); ctx.quadraticCurveTo(x, y + r * 0.29, x + r * 1.05, y - r * 0.05); ctx.stroke()
    ctx.globalAlpha = alpha
  } else if (tier === 7) {
    ctx.globalAlpha = alpha * 0.8
    ctx.fillStyle = p.c1
    ctx.fillRect(x - r, y - r * 0.57, r * 2, r * 0.26)
    ctx.globalAlpha = alpha * 0.55
    ctx.fillStyle = p.c2
    ctx.fillRect(x - r, y + r * 0.29, r * 2, r * 0.24)
    ctx.globalAlpha = alpha
  } else if (tier === 8) {
    const bands: [number, number, string][] = [[-0.81, 0.31, "#c98a4b"], [-0.29, 0.29, "#f3d7ae"], [0.19, 0.29, "#b9783f"], [0.67, 0.29, "#e8c39a"]]
    for (const [by, bh, color] of bands) {
      ctx.fillStyle = color
      ctx.fillRect(x - r, y + by * r, r * 2, bh * r)
    }
    ctx.fillStyle = "#dc2626"
    ctx.strokeStyle = "#991b1b"
    ctx.lineWidth = Math.max(1.4, r * 0.04)
    ctx.beginPath(); ctx.ellipse(x + r * 0.38, y + r * 0.38, r * 0.31, r * 0.19, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke()
  } else if (tier === 9) {
    ctx.globalAlpha = alpha * 0.65
    ctx.fillStyle = "#f07d16"
    ctx.beginPath(); ctx.arc(x - r * 0.48, y - r * 0.43, r * 0.19, 0, Math.PI * 2); ctx.fill()
    ctx.globalAlpha = alpha * 0.55
    ctx.beginPath(); ctx.arc(x + r * 0.57, y + r * 0.48, r * 0.24, 0, Math.PI * 2); ctx.fill()
    ctx.globalAlpha = alpha * 0.9
    ctx.fillStyle = "#fff3a6"
    ctx.beginPath(); ctx.arc(x + r * 0.62, y - r * 0.57, r * 0.14, 0, Math.PI * 2); ctx.fill()
    ctx.globalAlpha = alpha
  }
  // crisp highlight, hard edge instead of a soft gradient
  ctx.globalAlpha = alpha * 0.38
  ctx.fillStyle = "#ffffff"
  ctx.beginPath()
  ctx.ellipse(x - r * 0.38, y - r * 0.48, r * 0.33, r * 0.19, -0.52, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
  // sharp outline
  ctx.globalAlpha = alpha
  ctx.strokeStyle = "rgba(20,16,40,0.35)"
  ctx.lineWidth = Math.max(1.6, r * 0.05)
  ctx.beginPath(); ctx.arc(x, y, r - ctx.lineWidth / 2, 0, Math.PI * 2); ctx.stroke()
  drawFace(ctx, x, y, r, alpha)
  if (tier === 7) {
    ctx.strokeStyle = "#f3d492"
    ctx.lineWidth = Math.max(3, r * 0.16)
    ctx.lineCap = "round"
    ctx.beginPath()
    ctx.ellipse(x, y + r * 0.12, r * 1.38, r * 0.38, -0.18, Math.PI * 0.08, Math.PI * 0.92)
    ctx.stroke()
  }
  ctx.restore()
}
