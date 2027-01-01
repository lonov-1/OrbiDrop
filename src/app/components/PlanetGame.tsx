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
// Physics: demo base (gravity 1900 px/s^2, mass = r^2, 3 substeps x
// 3 collision iterations, 100% overlap correction by inverse mass),
// rebalanced 2026-12-29: blind same-column dropping was still too
// strong in live play (40 blind drops reached Uranus, 101 reached
// Saturn), but the danger line and field proportions stay as they
// are - no play area is given up. Pressure now comes from bigger
// planets (radii +5%, see planets.ts), a progressive drop pool
// (small planets fade out, Mars/Venus take over, see randomTier),
// friction halfway back from the first, too-sticky tuning
// (floor vx *= 0.96, tangential friction 0.05, restitution 0.22,
// wall/floor restitution 0.22; before that 0.998 / 0.01 / 0.28)
// so two equal big planets side by side can still slowly roll
// together, while a blind tower still crosses the line instead
// of merging by itself, and a shorter danger timer. Merge needs
// contact plus a small slack (2r * 1.03 + 1, see the merge check
// below) so planets that already touch optically also merge;
// chain points are damped (factor 1 + (chain-1)/2, max x2.5).
// Simulation screening (20 seeded games per strategy, exact
// physics below, greedy targeted bot, same seeds): sticky
// tuning blind median 88 drops / 10,825 points / Saturn
// (Jupiter 5/20), targeted 108 / 14,140 / Saturn (Jupiter
// 9/20); halfway friction blind 86 / 9,520 / Saturn (Jupiter
// 5/20, game over 20/20), targeted 109 / 15,165 / Saturn
// (Jupiter 8/20). Blind scores ~63% of targeted and still
// dies at the line. With the merge slack, same simulation:
// blind 90 drops / 10,910 / Saturn (Jupiter 6/20), targeted
// 122 / 18,505 / Jupiter (Jupiter 13/20), Sun 0/20 both, game
// over 20/20 both - blind stays at ~59% of targeted. Simulation
// is only a screening step; the preview still needs a real
// playtest.
// 2026-12-30 wall-exploit tuning: real play showed blind
// always-at-the-wall drops beating targeted play (101 drops /
// 12,925 / Jupiter blind vs 82 / 8,935 / Saturn targeted) - the
// wall sorted the pile by itself and sticky friction kept blind
// columns standing instead of toppling into the middle. The pile
// is now much less sticky and livelier: floor friction
// vx *= 0.995 (was 0.96), tangential friction 0.01 (was 0.05),
// planet restitution 0.34 (was 0.22) and wall restitution 0.5
// (was 0.22), so columns roll, topple and bounce off the wall
// into the field instead of sorting themselves, while aimed
// drops still land where the ghost shows. Danger line, field,
// planet sizes, progressive pool and merge slack unchanged.
// Simulation screening (40 seeded games per strategy, exact
// physics, greedy targeted bot, same seeds, median): before
// blind 88 drops / 9,740 / Saturn (Jupiter 12/40), targeted
// 122 / 17,860 / Jupiter (30/40, Sun 1/40), scattered 94 /
// 11,020 / Saturn (12/40); after blind 83 / 9,685 / Saturn
// (Jupiter 7/40), targeted 124 / 18,640 / Jupiter (32/40,
// Sun 2/40), scattered 97 / 11,855 / Saturn (13/40); game
// over 40/40 everywhere. Blind Jupiter rate nearly halved,
// targeted play slightly better - aiming counts more. Still
// only a screening step; the preview needs a real playtest.
// Fine-tuning after that playtest (targeted 63 drops / 7,090 /
// Saturn, no game over; blind left game over at 67 / 4,680 /
// Uranus and Saturn / 6,075 by drop 62 in a second blind run -
// the toppling column still fed auto-chains): only one screw
// turned, tangential friction 0.01 -> 0.05, everything else
// (wall restitution 0.5, floor vx *= 0.995, restitution 0.34)
// stays lively, so this is not back to the sticky tuning.
// Lowering wall restitution to 0.35 was simulated too and
// rejected: it helped blind play instead of hurting it.
// Simulation screening (40 seeded games per strategy, exact
// physics, greedy targeted bot, same seeds, 0.9 s per drop,
// median): before blind 95 drops / 12,235 / Saturn (Jupiter
// 15/40), targeted 114 / 17,045 / Jupiter (26/40, Sun 1/40),
// scattered 99 / 12,085; after blind 89 / 10,335 / Saturn
// (Jupiter 11/40), targeted 113 / 16,110 / Jupiter (28/40,
// Sun 2/40), scattered 92 / 10,670; game over 40/40
// everywhere. At 1.2 s per drop the separation is clearer:
// blind Jupiter 8/40 -> 4/40, targeted Jupiter 17/40 ->
// 24/40. Blind still scores in simulation, so the real
// playtest decides whether this is enough.
// Game over is the net danger counter: age > 1.0 s, top above the
// line and speed < 300 px/s accumulate danger += dt, otherwise it
// decays at dt * 2. Leon set the countdown to exactly 5 seconds
// (2027-01-01, was 1.35 s): the big pill counts 5.0 s down while a
// settled planet stays over the line, game over at 5 s net, and
// getting the pile back below the line hides the pill at once and
// lets the counter decay, so a merge can still rescue the run.
const WALL_L = 26
const WALL_R = W - 26
const FLOOR_Y = H - 14
const DANGER_Y = 170
const DROP_Y = 62
const GRAVITY = 1900
const DROP_COOLDOWN_MS = 700
const DANGER_LIMIT_S = 5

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

// Drawn size of a freshly merged planet while it pops in. The
// overshoot peaks at ~1.047x, so two popping planets can already
// look touching while their physics circles are still a few px
// apart; the merge check uses this same scale (see below).
function popScale(pop: number) {
  if (pop >= 1) return 1
  const easeOutBack = 1 + 2.70158 * Math.pow(pop - 1, 3) + 1.70158 * Math.pow(pop - 1, 2)
  return (0.55 + 0.45 * easeOutBack) * (1 + Math.sin(pop * Math.PI * 2.4) * (1 - pop) * 0.17)
}

type Entry = { name: string; score: number; biggest: number; created_at: string; mine?: boolean }
type BoardRange = "all" | "week"
type BoardData = { entries: Entry[]; offline: boolean }

// Score popup shown at the merge spot, exactly as in the demo.
type Popup = { x: number; y: number; text: string; life: number; color: string }

const fmt = (n: number) => (Number.isFinite(n) ? n : 0).toLocaleString("en-US")

// Leaderboard identity: scores save automatically at game over under
// the player's chosen name, or under a guest name when they never
// picked one. The guest suffix is random, generated on this device
// and stored only in local storage - no fingerprinting, and it is
// not derived from the anonymous player key, so showing it in the
// public leaderboard reveals nothing about that key.
function makeGuestName() {
  const chars = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"
  let suffix = ""
  try {
    const bytes = new Uint8Array(4)
    crypto.getRandomValues(bytes)
    suffix = Array.from(bytes, (b) => chars[b % chars.length]).join("")
  } catch {
    suffix = Array.from({ length: 4 }, () => chars[Math.floor(Math.random() * chars.length)]).join("")
  }
  return `Guest-${suffix}`
}
function validLeaderboardName(raw: string) {
  const clean = raw.trim().replace(/\s+/g, " ").slice(0, 16)
  // Same blocklist as the leaderboard API, so a stored name the
  // server would reject falls back to the guest name instead of
  // making every automatic save fail.
  const blocked = ["fuck", "shit", "bitch", "nigger", "hitler", "arsch", "fotze", "hurensohn"]
  const lower = clean.toLowerCase()
  return clean.length >= 2 && /^[\p{L}\p{N} _.\-]+$/u.test(clean) && !blocked.some((w) => lower.includes(w)) ? clean : ""
}
const clampTier = (n: unknown, fallback = 0) => Number.isFinite(n as number) ? Math.min(9, Math.max(0, Math.floor(n as number))) : fallback
const safeNum = (n: unknown, fallback = 0) => Number.isFinite(n as number) ? (n as number) : fallback

// Drop pool like the original Suika (2026-12-30): Leon ruled out
// an aim reset - the aim position stays where the player left it,
// exactly like Suika's dropper. Instead the pool does the work.
// The first 6 drops stay friendly (Moon 36%, Mercury 33%, Mars
// 25%, Venus 6%, like Suika's gentle opening), then all four
// droppable planets are equally likely at 25% each for the rest
// of the run, so a bigger Venus regularly disturbs a blind corner
// pile instead of small planets sorting themselves along the
// wall, while aimed play can place Mars/Venus on their own kind.
// Earth and higher never drop; they are built by merging, so
// Jupiter stays a reward and the Sun a rare goal. Simulation
// screening (40 seeded games per strategy, exact physics, greedy
// targeted bot, same seeds, 1.2 s per drop, median): old
// progressive pool blind 83 drops / 8,985 / Saturn (Jupiter
// 9/40), targeted 112 / 14,165 / Jupiter (20/40, Sun 2/40),
// scattered 97 / 10,780; equal-25% from the start blind 79 /
// 8,500 (Jupiter 4/40), targeted 113 / 13,275 / Jupiter (21/40);
// chosen friendly-start variant blind 82 / 8,235 / Saturn
// (Jupiter 3/40), targeted 107 / 12,145 (Jupiter 19/40, Sun
// 0/40), scattered 92 / 9,135; game over 40/40 everywhere, no
// early game overs. Sharper progressive pools and late
// sharpening raised the blind Jupiter rate again, and letting
// Earth drop (true Suika five) hurt targeted play and caused
// early game overs, so Earth still never drops. Simulation is
// only a screening step; the preview needs a real playtest.
function randomTier(drops = 0) {
  const pool = drops >= 6 ? [0.25, 0.25, 0.25, 0.25] : [0.36, 0.33, 0.25, 0.06]
  const roll = Math.random()
  let acc = 0
  for (let tier = 0; tier < pool.length; tier++) {
    acc += pool[tier]
    if (roll < acc) return tier
  }
  return 3
}

export default function PlanetGame() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const bodiesRef = useRef<Body[]>([])
  const popupsRef = useRef<Popup[]>([])
  const idRef = useRef(1)
  const aimXRef = useRef(W / 2)
  const currentRef = useRef(0)
  const cooldownRef = useRef(0)
  const cooldownStartRef = useRef(0)
  const nextRef = useRef(1)
  const runCountedRef = useRef(false)
  const lastSaveRef = useRef(0)
  const ignoredPointerRef = useRef<number | null>(null)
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
  const [guestName, setGuestName] = useState("")
  const guestNameRef = useRef("")
  const playerKeyRef = useRef("")
  // Bumped on every game over and restart, so a late auto-save
  // response never writes rank/notice into the next run.
  const saveSeqRef = useRef(0)
  const autoSaveRef = useRef<(score: number, biggest: number) => void>(() => {})
  const [rank, setRank] = useState<number | null>(null)
  const [notice, setNotice] = useState("")
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "offline">("idle")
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
  const [cooldown, setCooldown] = useState(false)
  const [cooldownKey, setCooldownKey] = useState(0)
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
      const n = validLeaderboardName(localStorage.getItem("orbidrop-planet-name") || "")
      setSavedName(n)
      let guest = validLeaderboardName(localStorage.getItem("orbidrop-planet-guest") || "")
      if (!guest.startsWith("Guest-")) {
        guest = makeGuestName()
        localStorage.setItem("orbidrop-planet-guest", guest)
      }
      guestNameRef.current = guest
      setGuestName(guest)
      setName(n || guest)
      let player = localStorage.getItem("orbidrop-planet-player") || ""
      if (!player) {
        player = crypto.randomUUID()
        localStorage.setItem("orbidrop-planet-player", player)
      }
      playerKeyRef.current = player
      // Last visit's leaderboard, shown instantly while the fresh
      // preload runs in the background.
      const cachedBoard = localStorage.getItem("orbidrop-planet-board-cache")
      if (cachedBoard) {
        const parsed = JSON.parse(cachedBoard) as Partial<Record<BoardRange, BoardData>>
        if (parsed && typeof parsed === "object") {
          // Never trust the cache shape blindly: a stale or corrupt
          // entry (entries missing/not an array) crashed the
          // game-over render with a white application-error page.
          const clean: Partial<Record<BoardRange, BoardData>> = {}
          for (const range of ["all", "week"] as const) {
            const data = parsed[range]
            if (data && Array.isArray(data.entries)) {
              clean[range] = {
                offline: !!data.offline,
                entries: data.entries.filter((e) => e && typeof e.name === "string" && Number.isFinite(e.score)).map((e) => ({
                  name: e.name, score: e.score,
                  biggest: Math.min(9, Math.max(0, Math.floor(Number(e.biggest) || 0))),
                  created_at: typeof e.created_at === "string" ? e.created_at : "",
                  mine: !!e.mine,
                })),
              }
            }
          }
          setBoardCache(clean)
        }
      }
    } catch { /* private mode: identity stays in memory for this visit */ }
    if (!guestNameRef.current) {
      guestNameRef.current = makeGuestName()
      setGuestName(guestNameRef.current)
      setName((prev) => prev || guestNameRef.current)
    }
    if (!playerKeyRef.current) {
      try { playerKeyRef.current = crypto.randomUUID() } catch { playerKeyRef.current = `player-${Date.now()}-${Math.floor(Math.random() * 1e9)}` }
    }
    aimXRef.current = W / 2
    statsRef.current = { drops: 0, longestChain: 0, startedAt: performance.now() }
    const first = randomTier()
    setCurrent(first)
    currentRef.current = first
    const second = randomTier()
    setNext(second)
    nextRef.current = second
    // Resume an autosaved run, if there is one.
    try {
      const raw = localStorage.getItem("orbidrop-planet-run")
      if (raw) {
        const run = JSON.parse(raw) as {
          bodies?: { tier: number; x: number; y: number; vx: number; vy: number }[]
          score?: number; biggest?: number; current?: number; next?: number
          drops?: number; longestChain?: number; elapsed?: number
        }
        const bodies = (run.bodies ?? [])
          .filter((b) => Number.isInteger(b.tier) && b.tier >= 0 && b.tier <= 9 && Number.isFinite(b.x) && Number.isFinite(b.y))
          .map((b) => {
            const r = PLANETS[b.tier].r
            return {
              id: idRef.current++, tier: b.tier,
              x: Math.max(WALL_L + r, Math.min(WALL_R - r, b.x)),
              y: Math.min(FLOOR_Y - r, b.y),
              vx: Number.isFinite(b.vx) ? b.vx : 0, vy: Number.isFinite(b.vy) ? b.vy : 0,
              pop: 1, angle: 0, born: performance.now(), danger: 0,
            }
          })
        if (bodies.length > 0 || (run.score ?? 0) > 0) {
          bodiesRef.current = bodies
          const restoredScore = Number.isFinite(run.score) ? Math.max(0, run.score as number) : 0
          stateRef.current.score = restoredScore
          setScore(restoredScore)
          const savedBiggest = Number.isFinite(run.biggest) ? Math.min(9, Math.max(-1, Math.floor(run.biggest as number))) : -1
          const restoredBiggest = Math.max(savedBiggest, ...bodies.map((b) => b.tier), -1)
          stateRef.current.biggest = restoredBiggest
          setBiggest(restoredBiggest)
          if (Number.isInteger(run.current) && (run.current as number) >= 0 && (run.current as number) <= 3) {
            setCurrent(run.current as number)
            currentRef.current = run.current as number
          }
          if (Number.isInteger(run.next) && (run.next as number) >= 0 && (run.next as number) <= 3) {
            setNext(run.next as number)
            nextRef.current = run.next as number
          }
          statsRef.current = {
            drops: Number.isFinite(run.drops) ? Math.max(0, run.drops as number) : 0,
            longestChain: Number.isFinite(run.longestChain) ? Math.max(0, run.longestChain as number) : 0,
            startedAt: performance.now() - (Number.isFinite(run.elapsed) ? Math.max(0, run.elapsed as number) : 0) * 1000,
          }
          runCountedRef.current = true
          setNotice("Run restored")
          window.setTimeout(() => setNotice(""), 2500)
        }
      }
    } catch { /* corrupt save: start fresh */ }
    requestAnimationFrame(() => setReady(true))
  }, [])

  // Run autosave: the whole field is stored locally (on drop, on
  // merge, every few seconds and when the tab hides), so a reload,
  // tab kill or app switch resumes the run instead of losing it.
  // Cleared on game over and restart. Nothing leaves the device.
  const saveRun = useCallback(() => {
    if (stateRef.current.over) return
    try {
      if (bodiesRef.current.length === 0 && stateRef.current.score === 0) return
      localStorage.setItem("orbidrop-planet-run", JSON.stringify({
        bodies: bodiesRef.current.map((b) => ({ tier: b.tier, x: Math.round(b.x), y: Math.round(b.y), vx: Math.round(b.vx), vy: Math.round(b.vy) })),
        score: stateRef.current.score,
        biggest: stateRef.current.biggest,
        current: currentRef.current,
        next: nextRef.current,
        drops: statsRef.current.drops,
        longestChain: statsRef.current.longestChain,
        elapsed: Math.max(0, Math.round((performance.now() - statsRef.current.startedAt) / 1000)),
      }))
    } catch { /* private mode */ }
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
    // Sound is decoration: a WebAudio error (interrupted context on
    // iOS, node limits after a long game) must never take the game
    // down - an uncaught throw in finishGame/merge turned into the
    // white application-error page at game over.
    try {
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
    } catch { /* no sound, game continues */ }
  }, [ensureAudio])

  const playDrop = useCallback((tier: number) => {
    try {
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
    } catch { /* no sound, game continues */ }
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
    // Every finished game saves to the leaderboard automatically,
    // under the chosen name or the guest name. The API keeps only
    // the player's best scores, so this never spams the board.
    saveSeqRef.current += 1
    autoSaveRef.current(s, Math.max(0, stateRef.current.biggest))
    try {
      const prev = Number(localStorage.getItem("orbidrop-planet-best") || 0)
      if (s > prev) {
        const today = new Date().toISOString().slice(0, 10)
        localStorage.setItem("orbidrop-planet-best", String(s))
        localStorage.setItem("orbidrop-planet-best-date", today)
        setBest(s)
        setBestDate(today)
      }
      localStorage.removeItem("orbidrop-planet-run")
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
    cooldownStartRef.current = now
    setCooldown(true)
    setCooldownKey((k) => k + 1)
    window.setTimeout(() => setCooldown(false), DROP_COOLDOWN_MS)
    // Games are counted honestly at the first drop of a run, so
    // restarted or reloaded runs count too, not only finished ones.
    if (!runCountedRef.current) {
      runCountedRef.current = true
      try {
        const played = Number(localStorage.getItem("orbidrop-planet-games") || 0) + 1
        localStorage.setItem("orbidrop-planet-games", String(played))
        setGames(played)
      } catch { /* ignore */ }
    }
    ensureAudio()
    bodiesRef.current.push({
      id: idRef.current++, tier, x, y: DROP_Y, vx: 0, vy: 30, pop: 1, angle: 0, born: now, danger: 0,
    })
    statsRef.current.drops += 1
    // Biggest means biggest planet on the field, dropped ones too.
    if (tier > stateRef.current.biggest) {
      stateRef.current.biggest = tier
      setBiggest(tier)
    }
    playDrop(tier)
    setCurrent(next)
    currentRef.current = next
    const upcoming = randomTier(statsRef.current.drops + 1)
    setNext(upcoming)
    nextRef.current = upcoming
    saveRun()
  }, [current, next, ensureAudio, playDrop, saveRun])

  const restart = useCallback(() => {
    saveSeqRef.current += 1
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
    setSaveState("idle")
    setName(savedName || guestNameRef.current)
    chainRef.current = { count: 0, until: 0 }
    runCountedRef.current = false
    try { localStorage.removeItem("orbidrop-planet-run") } catch { /* ignore */ }
    const c = randomTier()
    setCurrent(c)
    currentRef.current = c
    const upcoming = randomTier()
    setNext(upcoming)
    nextRef.current = upcoming
  }, [savedName])

  useEffect(() => { stateRef.current.modal = panel !== "none" }, [panel])

  useEffect(() => {
    const onVis = () => {
      if (document.hidden && !stateRef.current.over) { saveRun(); setPaused(true) }
    }
    document.addEventListener("visibilitychange", onVis)
    const timer = window.setInterval(saveRun, 3000)
    return () => { document.removeEventListener("visibilitychange", onVis); window.clearInterval(timer) }
  }, [saveRun])

  // physics + render loop
  useEffect(() => {
    let raf = 0
    let last = performance.now()
    const step = (now: number) => {
      raf = requestAnimationFrame(step)
      try { stepInner(now) } catch (err) {
        // Last-resort guard: a canvas/physics exception on iOS must
        // never become Next's white application-error page. Stop the
        // run cleanly, keep the final score, store a short diagnostic.
        try { localStorage.setItem("orbidrop-last-error", JSON.stringify({ at: new Date().toISOString(), message: err instanceof Error ? err.message : String(err), stack: err instanceof Error ? String(err.stack || "").slice(0, 800) : "" })) } catch { /* ignore */ }
        try { finishGame() } catch { stateRef.current.over = true; setOver(true) }
      }
    }
    const stepInner = (now: number) => {
      const canvas = canvasRef.current
      if (!canvas) return
      const ctx = canvas.getContext("2d")
      if (!ctx) return
      const dt = Math.min(0.033, (now - last) / 1000)
      last = now
      const bodies = bodiesRef.current
      const active = !stateRef.current.paused && !stateRef.current.over && !stateRef.current.modal

      if (active) {
        // Physics: 3 substeps, semi-implicit Euler, gravity 1900,
        // vx *= 0.999 air drag per substep, visual roll angle from vx,
        // wall restitution 0.5 (planets bounce off the wall into the
        // field instead of sorting along it), floor restitution 0.34
        // with the 42 px/s rest threshold and light floor friction
        // (vx *= 0.995), then 3 collision iterations with mass = r^2,
        // 100% overlap correction split by inverse mass, restitution
        // 0.34 and tangential friction 0.05, both only while
        // approaching - much less sticky than the previous tuning,
        // so blind columns roll and topple into the middle instead
        // of standing and merging by themselves (see header note).
        const sub = 3
        const sdt = dt / sub
        // Same-tier pairs that touched (within merge slack) at any
        // point during this frame's physics. The merge check below
        // only sees end-of-frame positions, and a pair that meets
        // in an early substep can bounce back past the slack by
        // frame end. Latching the contact makes every real touch
        // merge, without widening the merge distance itself.
        // The latch must run after EVERY positional move, not only
        // when the collision loop visits the pair: a third planet
        // (or the wall/floor clamp) can shove a planet into an
        // equal neighbour after that pair was already visited, and
        // restitution then bounces them back past the slack before
        // the next visit - the player saw them touch and rebound
        // without merging (simulation with ground-truth contact
        // instrumentation, 20 games per strategy: 51-354 such lost
        // contacts per 20 games at 60/30 fps, 0 with the latch
        // below). The latch distance is the same merge distance
        // the merge pass uses, drawn pop radius included, so a
        // popping planet that visually touches also counts.
        const touchedPairs = new Set<string>()
        const latchPair = (a: Body, b: Body) => {
          if (a.tier !== b.tier) return
          const r = PLANETS[a.tier].r
          const mergeDist = Math.max(r * 2 * 1.03 + 1, r * (popScale(a.pop) + popScale(b.pop)) + 0.5)
          const dx = b.x - a.x, dy = b.y - a.y
          if (dx * dx + dy * dy <= mergeDist * mergeDist) {
            touchedPairs.add(a.id < b.id ? `${a.id}:${b.id}` : `${b.id}:${a.id}`)
          }
        }
        const latchBody = (body: Body) => {
          for (const other of bodies) if (other !== body) latchPair(body, other)
        }
        for (let stepI = 0; stepI < sub; stepI++) {
          for (const b of bodies) {
            const r = PLANETS[b.tier].r
            b.vy += GRAVITY * sdt
            b.vx *= 0.999
            b.angle += (b.vx / r) * sdt * 0.85
            b.x += b.vx * sdt
            b.y += b.vy * sdt
            if (b.x < WALL_L + r) { b.x = WALL_L + r; b.vx = Math.abs(b.vx) * 0.5 }
            if (b.x > WALL_R - r) { b.x = WALL_R - r; b.vx = -Math.abs(b.vx) * 0.5 }
            if (b.y > FLOOR_Y - r) {
              b.y = FLOOR_Y - r
              b.vy = -Math.abs(b.vy) * 0.34
              if (Math.abs(b.vy) < 42) b.vy = 0
              b.vx *= 0.995
            }
          }
          for (const b of bodies) latchBody(b)
          for (let iter = 0; iter < 3; iter++) {
            for (let i = 0; i < bodies.length; i++) {
              for (let j = i + 1; j < bodies.length; j++) {
                const a = bodies[i], b = bodies[j]
                const ra = PLANETS[a.tier].r, rb = PLANETS[b.tier].r
                let dx = b.x - a.x, dy = b.y - a.y
                const min = ra + rb
                latchPair(a, b)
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
                // The correction just moved both bodies: either may
                // now touch an equal neighbour that this loop has
                // already visited (or will separate again later in
                // this iteration). Latch those contacts now.
                latchBody(a)
                latchBody(b)
                const rvx = b.vx - a.vx, rvy = b.vy - a.vy
                const vn = rvx * nx + rvy * ny
                if (vn < 0) {
                  const tx = -ny, ty = nx
                  const vt = rvx * tx + rvy * ty
                  const impulse = (-(1 + 0.34) * vn) / (1 / ma + 1 / mb)
                  a.vx -= (impulse / ma) * nx; a.vy -= (impulse / ma) * ny
                  b.vx += (impulse / mb) * nx; b.vy += (impulse / mb) * ny
                  const friction = (-vt * 0.05) / (1 / ma + 1 / mb)
                  a.vx -= (friction / ma) * tx; a.vy -= (friction / ma) * ty
                  b.vx += (friction / mb) * tx; b.vy += (friction / mb) * ty
                }
              }
            }
            for (const b of bodies) {
              const r = PLANETS[b.tier].r
              const beforeX = b.x, beforeY = b.y
              b.x = Math.max(WALL_L + r, Math.min(WALL_R - r, b.x))
              b.y = Math.min(FLOOR_Y - r, b.y)
              // A clamp can shove a planet into an equal neighbour
              // just like a collision correction can.
              if (b.x !== beforeX || b.y !== beforeY) latchBody(b)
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
        // Merges: once per frame after the physics, same tier in
        // contact plus a small slack (within 2r * 1.03 + 1). The
        // drawn circle is exactly r (outline inside), but the
        // solver separates resting planets to exactly 2r and a
        // third body can leave a sub-pixel gap, and the pop
        // animation draws a fresh planet up to ~5% bigger - so
        // planets could look touching without merging. The slack
        // (Moon +2.1, Venus +3.2, Saturn +5.9, Sun +7.8 logical
        // px) covers that without merging across a visible gap.
        // Two more cases are latched here: a pair that touched
        // during this frame's substeps but bounced back past the
        // slack by frame end (touchedPairs, see physics above),
        // and a pair whose drawn pop circles already touch even
        // though the physics gap is still a few px. Both merge
        // only on a touch the player actually saw.
        // Saturn's ring (1.38r) and the Sun's rays (1.24r) stay
        // decoration beyond the body. Each body at most one
        // merge per frame, new bodies are not rechecked until the
        // next frame. New planet at the midpoint, vx averaged,
        // vy = min(avg, 40) - 60. Points are triangular:
        // ((tier * (tier + 1)) / 2) * 10 for the resulting tier,
        // chain factor 1 + (chain-1)/2 (max x3) for merges less
        // than 1100 ms apart, factor capped at x2.5, supernova 5000 x factor.
        const used = new Set<number>()
        const spawned: Body[] = []
        for (let i = 0; i < bodies.length; i++) {
          for (let j = i + 1; j < bodies.length; j++) {
            const a = bodies[i], b = bodies[j]
            if (used.has(a.id) || used.has(b.id)) continue
            if (a.tier !== b.tier) continue
            const r = PLANETS[a.tier].r
            const mergeDist = Math.max(r * 2 * 1.03 + 1, r * (popScale(a.pop) + popScale(b.pop)) + 0.5)
            if (!touchedPairs.has(a.id < b.id ? `${a.id}:${b.id}` : `${b.id}:${a.id}`) && Math.hypot(b.x - a.x, b.y - a.y) > mergeDist) continue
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
            const chainFactor = Math.min(2.5, 1 + (chain - 1) / 2)
            if (chain > statsRef.current.longestChain) {
              statsRef.current.longestChain = chain
            }
            if (tier >= 9) {
              const points = Math.round(5000 * chainFactor)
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
              const points = Math.round(((nt * (nt + 1)) / 2) * 10 * chainFactor)
              stateRef.current.score += points
              setScore(stateRef.current.score)
              popupsRef.current.push({
                x: mx + (chain - 1) * 14, y: my - nr - 6 - (chain - 1) * 16,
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
          if (now - lastSaveRef.current > 800) { lastSaveRef.current = now; saveRun() }
        }
        // Game over: a body older than 1.0 s whose top is above the
        // red line and which moves slower than 300 px/s accumulates
        // danger += dt; otherwise danger decays at dt * 2. The
        // countdown is exactly DANGER_LIMIT_S (5 s): it shows from
        // 5.0 s while a settled planet is over the line, the game
        // stops at 5 s net, and dropping back below the line hides
        // the pill immediately while the counter decays.
        let dangerNow = false
        let dangerMax = 0
        for (const b of bodies) {
          const r = PLANETS[b.tier].r
          const age = (now - b.born) / 1000
          const speed = Math.hypot(b.vx, b.vy)
          if (age > 1.0 && b.y - r < DANGER_Y && speed < 300) {
            b.danger += dt
            dangerNow = true
          } else {
            b.danger = Math.max(0, b.danger - dt * 2)
          }
          dangerMax = Math.max(dangerMax, b.danger)
          if (b.danger >= DANGER_LIMIT_S) { finishGame(); break }
        }
        if (!stateRef.current.over && dangerNow !== dangerRef.current) { dangerRef.current = dangerNow; setDanger(dangerNow) }
        const secsLeft = dangerNow ? Math.max(0, DANGER_LIMIT_S - dangerMax) : 0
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
      ctx.roundRect(WALL_L - 5, 34, WALL_R - WALL_L + 10, 539, 18)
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
        const scale = popScale(b.pop)
        // Clip decoration that reaches past the body (Saturn's ring,
        // the Sun's rays) to the glass container, so it never pokes
        // out over the field edge when the planet rests at a wall.
        ctx.save()
        ctx.beginPath()
        ctx.roundRect(WALL_L - 5, 34, WALL_R - WALL_L + 10, 539, 18)
        ctx.clip()
        drawPlanet(ctx, b.tier, b.x, b.y, scale, 1)
        ctx.restore()
      }
      // The line is labelled, pulses, and counts down while a planet
      // is over it, so the pressure is readable before game over.
      ctx.font = "700 11px 'Fredoka', system-ui, sans-serif"
      ctx.textAlign = "left"
      ctx.globalAlpha = warningRef.current ? 0.75 + Math.sin(now / 110) * 0.25 : 0.55
      ctx.fillStyle = "#ff8a8a"
      ctx.fillText("⚠ DANGER LINE", WALL_L + 6, DANGER_Y - 6)
      if (warningRef.current && dangerRef.current) {
        // Big pulsing countdown pill centred on the line, so the
        // remaining time cannot be missed while deciding whether
        // one more drop can still save the run.
        const label = `⚠ ${dangerSecsRef.current.toFixed(1)}s`
        ctx.font = "800 22px 'Fredoka', system-ui, sans-serif"
        const tw = ctx.measureText(label).width
        ctx.globalAlpha = 0.82 + Math.sin(now / 110) * 0.18
        ctx.fillStyle = "#c62828"
        ctx.beginPath()
        ctx.roundRect(W / 2 - tw / 2 - 14, DANGER_Y - 40, tw + 28, 32, 16)
        ctx.fill()
        ctx.globalAlpha = 1
        ctx.fillStyle = "#ffffff"
        ctx.textAlign = "center"
        ctx.fillText(label, W / 2, DANGER_Y - 17)
      }
      ctx.globalAlpha = 1
      ctx.textAlign = "center"
      // Aim guide, ghost at the landing spot and the drop planet.
      // During the cooldown the planet fades in at the aim spot, so
      // the wait is visible instead of clicks feeling lost. No orbit
      // ring: it made every planet look like Saturn.
      if (active) {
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
        const coolProgress = Math.min(1, Math.max(0, (now - cooldownStartRef.current) / DROP_COOLDOWN_MS))
        const readyNow = now >= cooldownRef.current
        ctx.strokeStyle = readyNow ? "rgba(255,255,255,0.35)" : "rgba(255,255,255,0.12)"
        ctx.setLineDash([3, 9])
        ctx.lineWidth = 2
        ctx.beginPath(); ctx.moveTo(x, DROP_Y + r + 4); ctx.lineTo(x, landingY); ctx.stroke()
        ctx.setLineDash([])
        // Ghost ring only once the next planet has finished loading
        // (cooldown + fade-in done); showing it right after the
        // previous drop made it look ready before it was. Ghost is
        // only a translucent outline, no face, so it can never be
        // mistaken for a real planet or hide popups.
        if (readyNow) {
          ctx.globalAlpha = 0.14 + 0.04 * Math.sin(now * 0.005)
          ctx.fillStyle = PLANETS[tier].base
          ctx.beginPath(); ctx.arc(x, landingY, r, 0, Math.PI * 2); ctx.fill()
          ctx.globalAlpha = 1
          ctx.strokeStyle = "rgba(62,230,216,0.85)"
          ctx.lineWidth = 2
          ctx.setLineDash([5, 6])
          ctx.beginPath(); ctx.arc(x, landingY, r + 2, 0, Math.PI * 2); ctx.stroke()
          ctx.setLineDash([])
        }
        const bobY = DROP_Y + Math.sin(now * 0.003) * 2.5
        ctx.save()
        ctx.beginPath()
        ctx.roundRect(WALL_L - 5, 34, WALL_R - WALL_L + 10, 539, 18)
        ctx.clip()
        drawPlanet(ctx, tier, x, bobY, readyNow ? 1 : 0.7 + 0.3 * coolProgress, readyNow ? 1 : 0.35 + 0.65 * coolProgress)
        ctx.restore()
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
  }, [finishGame, playMerge, vibrate, saveRun])

  useEffect(() => { currentRef.current = current }, [current])

  const loadBoard = useCallback(async (which: BoardRange) => {
    if (boardInflightRef.current.has(which)) return
    boardInflightRef.current.add(which)
    setBoardLoadingTabs((prev) => ({ ...prev, [which]: true }))
    try {
      const player = (() => { try { return localStorage.getItem("orbidrop-planet-player") || "" } catch { return "" } })()
      // Only our own key goes to the server (header, not URL) so it can flag
      // our entry with mine: true; other players' keys are never sent back.
      const res = await fetch(`/api/leaderboard?range=${which}`, {
        cache: "no-store",
        headers: player ? { "x-orbidrop-player-key": player } : undefined,
      })
      const data = await res.json()
      if (!res.ok || data.offline) throw new Error("offline")
      const rawEntries = Array.isArray(data.entries) ? data.entries : []
      const fresh: BoardData = {
        offline: false,
        entries: rawEntries.filter((e: Entry) => e && typeof e.name === "string" && Number.isFinite(e.score)).slice(0, 10).map((e: Entry) => ({
          name: e.name, score: e.score, biggest: clampTier(e.biggest), created_at: typeof e.created_at === "string" ? e.created_at : "",
          mine: e.mine === true,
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

  // Saves the finished game to the leaderboard. Called automatically
  // at game over (auto: true, name from storage or the guest name)
  // and from the game-over name field when the player changes their
  // name - that re-saves the same finished game, and the API renames
  // the player's kept best entries instead of adding a new row.
  // Clearing the field switches back to the guest name.
  const submitScore = useCallback(async (opts: { score: number; biggest: number; auto?: boolean; nameInput?: string; retried?: boolean }) => {
    // A manual rename supersedes a pending automatic save/retry.
    const seq = opts.auto ? saveSeqRef.current : ++saveSeqRef.current
    let clean = ""
    if (opts.auto) {
      try { clean = validLeaderboardName(localStorage.getItem("orbidrop-planet-name") || "") } catch { /* private mode */ }
      if (!clean) clean = guestNameRef.current || makeGuestName()
      if (!guestNameRef.current) { guestNameRef.current = clean; setGuestName(clean) }
    } else {
      const typed = (opts.nameInput ?? "").trim()
      if (typed && !validLeaderboardName(typed)) { setNotice("Pick a name with at least 2 characters."); return }
      clean = validLeaderboardName(typed) || guestNameRef.current || makeGuestName()
      try {
        if (clean === guestNameRef.current) localStorage.removeItem("orbidrop-planet-name")
        else localStorage.setItem("orbidrop-planet-name", clean)
      } catch { /* private mode */ }
      setSavedName(clean === guestNameRef.current ? "" : clean)
      setName(clean)
    }
    setSaveState("saving")
    if (opts.auto) setNotice(`Saving automatically as ${clean}…`)
    try {
      let player = playerKeyRef.current
      try { player = localStorage.getItem("orbidrop-planet-player") || player } catch { /* private mode */ }
      if (!player) {
        player = crypto.randomUUID()
        playerKeyRef.current = player
        try { localStorage.setItem("orbidrop-planet-player", player) } catch { /* private mode */ }
      }
      const res = await fetch("/api/leaderboard", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: clean,
          score: opts.score,
          biggest: Math.max(0, opts.biggest),
          player_key: player,
        }),
      })
      const data = await res.json()
      if (!res.ok || data.offline) throw new Error("offline")
      void loadBoard("all"); void loadBoard("week")
      if (seq !== saveSeqRef.current) return
      setRank(typeof data.rank === "number" ? data.rank : null)
      setSaveState("saved")
      setNotice(opts.auto
        ? data.improvedAll
          ? `New all-time best – saved automatically as ${clean} ✓`
          : data.improvedWeek
            ? `New best this week – saved automatically as ${clean} ✓`
            : `Saved automatically as ${clean} – your best score stays ✓`
        : `Name updated to ${clean} ✓`)
    } catch {
      if (seq !== saveSeqRef.current) return
      setSaveState("offline")
      setNotice("Leaderboard is offline right now – your score is saved on this device.")
      // One automatic retry, in case the connection just hiccuped;
      // a restart or manual rename in the meantime cancels it via seq.
      if (opts.auto && !opts.retried) {
        window.setTimeout(() => {
          if (seq === saveSeqRef.current) void submitScore({ ...opts, retried: true })
        }, 6000)
      }
    }
  }, [loadBoard])

  useEffect(() => {
    autoSaveRef.current = (score, biggest) => { void submitScore({ score, biggest, auto: true }) }
  }, [submitScore])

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
    const tier = clampTier(stateRef.current.biggest)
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
    setToast("Sharing…")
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
      if (err instanceof DOMException && err.name === "AbortError") {
        setToast("Share cancelled")
        window.setTimeout(() => setToast(""), 2500)
        return
      }
      // No forced download: where the share sheet is unavailable,
      // copy the share text with the game link instead.
      let copied = false
      try { await navigator.clipboard.writeText(shareText); copied = true } catch { /* clipboard unavailable */ }
      setToast(copied ? "Link copied · paste it anywhere" : "Sharing is not available here")
      window.setTimeout(() => setToast(""), 3500)
    }
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) return
      if (e.key === "ArrowLeft") { e.preventDefault(); aimXRef.current = Math.max(WALL_L, aimXRef.current - (e.shiftKey ? 18 : 6)) }
      else if (e.key === "ArrowRight") { e.preventDefault(); aimXRef.current = Math.min(WALL_R, aimXRef.current + (e.shiftKey ? 18 : 6)) }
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

  // Closing a panel recentres the aim, so the drop planet does not
  // stay parked at the edge where it was before the panel opened.
  const closePanel = () => { setPanel("none"); aimXRef.current = W / 2 }

  const nudge = (dir: number) => {
    if (performance.now() < cooldownRef.current) return
    aimXRef.current = Math.max(WALL_L, Math.min(WALL_R, aimXRef.current + dir * 18))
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
            <span> · Now: {PLANETS[clampTier(current)].name}</span>{biggest >= 0 ? <span> · Biggest: {PLANETS[clampTier(biggest)].name}</span> : null}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <div className="flex h-[50px] w-[50px] shrink-0 flex-col items-center justify-center rounded-xl bg-[#121836] px-1" aria-label={`Next ${PLANETS[clampTier(next)].name}`}>
            <div className="text-[9px] font-semibold uppercase leading-none tracking-wide text-[#9aa3c7]">Next</div>
            <div className="flex h-[23px] w-[23px] items-center justify-center">
              <PlanetIcon tier={next} size={Math.max(15, Math.min(24, PLANETS[clampTier(next)].r * 0.7))} />
            </div>
            <div className="h-[12px] w-full truncate text-center text-[10px] font-semibold leading-[12px] text-[#f2f4ff]">{PLANETS[clampTier(next)].name}</div>
          </div>
          <button type="button" className={btn} style={sound ? { background: "#1d3a4a", boxShadow: "inset 0 0 0 1px #3ee6d8" } : { background: "#121836", opacity: 0.7 }} aria-label={sound ? "Turn sound off" : "Turn sound on"} onClick={() => setSound(!sound)}>{sound ? icon(<><path d="M11 5 6 9H3v6h3l5 4z" fill="currentColor" stroke="none"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/></>) : icon(<><path d="M11 5 6 9H3v6h3l5 4z" fill="currentColor" stroke="none"/><path d="m16 9 6 6M22 9l-6 6"/></>)}</button>
          <button type="button" className={`${btn} bg-[#121836]`} aria-label="How to play" onClick={() => (panel === "info" ? closePanel() : setPanel("info"))}>{icon(<><circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><circle cx="12" cy="8" r="0.5" fill="currentColor"/></>)}</button>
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
          <span className="truncate text-xs text-[#9aa3c7]">Merge two of a kind · make the Sun</span>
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
          onPointerDown={(e) => {
            ensureAudio()
            // A click during the cooldown is discarded completely:
            // it must not move the aim position either.
            if (performance.now() < cooldownRef.current || stateRef.current.paused || stateRef.current.over || stateRef.current.modal) {
              ignoredPointerRef.current = e.pointerId
              return
            }
            ignoredPointerRef.current = null
            pointerX(e)
          }}
          onPointerMove={(e) => {
            if (ignoredPointerRef.current === e.pointerId) return
            if (e.buttons > 0 || e.pointerType === "mouse") pointerX(e)
          }}
          onPointerUp={(e) => {
            if (ignoredPointerRef.current === e.pointerId) { ignoredPointerRef.current = null; return }
            pointerX(e); drop()
          }}
          onPointerCancel={() => { ignoredPointerRef.current = null }}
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
            <div className="text-lg text-indigo-200">Biggest planet: <strong className="text-white">{PLANETS[Math.min(9, Math.max(0, Number.isFinite(biggest) ? biggest : 0))].name}</strong></div>
            <div className="text-4xl font-bold text-amber-200">{fmt(score)} points</div>
            <div className="text-base text-indigo-200">Best: <strong className="text-amber-200">{fmt(Math.max(best, score))}</strong></div>
            <div className="text-sm text-indigo-300">{finalStats.drops} drops · longest chain ×{Math.max(1, finalStats.longestChain)} · {Math.floor(finalStats.seconds / 60)}:{String(finalStats.seconds % 60).padStart(2, "0")} min</div>
            {rank !== null && <div className="text-base font-semibold text-teal-300">Rank #{rank} all time</div>}
            <div className="mt-1 flex w-full max-w-[300px] gap-2">
              <input
                value={name}
                onChange={(e) => setName(e.target.value.slice(0, 16))}
                placeholder={guestName || "Your name"}
                aria-label="Your name for the leaderboard"
                className="h-11 min-w-0 flex-1 rounded-full bg-white/10 px-4 text-base text-white placeholder:text-indigo-300"
              />
              <button type="button" disabled={saveState === "saving" || name.trim() === (savedName || guestName)} className={`h-11 shrink-0 rounded-full px-4 font-bold ${saveState === "saved" && name.trim() === (savedName || guestName) ? "bg-[#2e7d32] text-white" : "bg-[#ffb340] text-[#2a1800]"} ${saveState === "saving" ? "opacity-70" : ""}`} onClick={() => void submitScore({ score, biggest: Math.max(0, biggest), nameInput: name })}>{saveState === "saving" ? "Saving…" : saveState === "saved" && name.trim() === (savedName || guestName) ? "Saved ✓" : "Update name"}</button>
            </div>
            <div className="flex h-6 items-center overflow-hidden text-sm text-indigo-200"><span className="truncate">{notice}</span></div>
            <div className="flex gap-2">
              <button type="button" className="rounded-full bg-[#ffb340] px-7 py-3 text-lg font-bold text-[#2a1800]" onClick={restart}>Play again</button>
              <button type="button" className="rounded-full bg-white/10 px-7 py-3 text-lg font-bold text-white" onClick={() => void share()}>Share</button>
            </div>
          </div>
        )}
        {panel !== "none" && (
          <div className="absolute inset-0 z-40 bg-[#070b18]/60" onClick={closePanel}>
          <div className="absolute inset-x-3 top-3 max-h-[92%] overflow-y-auto rounded-3xl bg-[#0d1330]/97 p-4 text-white shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <div className="text-xl font-bold">{panel === "board" ? "Leaderboard" : "How to play"}</div>
              <button type="button" className={`${btn} bg-[#121836]`} aria-label="Close" onClick={closePanel}>✕</button>
            </div>
            {panel === "info" ? (
              <div className="mt-2 text-[15px] leading-relaxed text-indigo-100">
                <p>Drag to aim, release to drop. Two planets of the same kind merge into the next bigger one. Make the Sun – but if a planet stays over the labelled danger line, a 5-second countdown runs and the game ends when it reaches zero. Merge or drop the pile back below the line to rescue the run. Your run is saved on this device and resumes after a reload, and every finished game saves automatically to the leaderboard under your name – or a guest name if you never picked one. You can change your name on the game-over screen.</p>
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
                <p className="mt-3">Tip: keep big planets low, sort same kinds together, and merge in chains – chain points grow up to ×2.5. Planets mostly stay where they land, so aim every drop.</p>
                <p className="mt-3 text-indigo-300">Bigger planets drop more often the longer a run lasts, so sort early. Keyboard: ← → aim (Shift = bigger step), Space drops, P pauses.</p>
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
                  {(savedName || guestName) ? <span className="text-indigo-300"> · playing as {savedName || guestName}</span> : null}
                </div>
                <div className="mt-1 text-[13px] text-indigo-300">Top 10 · one best score per player · scores save automatically after each game</div>
                {/* One name field only (on the game-over screen). Here
                    the player sees where their current best would
                    place; finished games save automatically. */}
                {entries.length > 0 && !entries.some((e) => e.mine && e.score >= Math.max(best, score)) && (
                  <div className="mt-2 rounded-2xl bg-teal-400/15 px-3 py-2 text-[15px] font-semibold text-teal-200">
                    Your best would be #{entries.filter((e) => e.score > Math.max(best, score)).length + 1} {tab === "all" ? "all time" : "this week"}
                  </div>
                )}
                {boardLoading ? (
                  <p className="mt-3 text-[15px] text-indigo-200">Loading leaderboard…</p>
                ) : boardOffline ? (
                  <p className="mt-3 text-[15px] text-indigo-200">The public leaderboard is offline right now. Your own best score is saved on this device.</p>
                ) : entries.length === 0 ? (
                  <p className="mt-3 text-[15px] text-indigo-200">No scores yet – be the first on the list!</p>
                ) : (
                  <ol className="mt-3 space-y-1.5">
                    {entries.slice(0, 10).map((e, i) => (
                      <li key={`${e.name}-${i}`} className={`flex items-center justify-between gap-2 rounded-2xl px-3 py-2 ${e.mine ? "bg-teal-400/20" : "bg-white/5"}`}>
                        <span className="min-w-0 truncate font-semibold">{i + 1}. {e.name}{e.mine ? " · YOU" : ""}</span>
                        <span className="shrink-0 text-indigo-200">{PLANETS[clampTier(e.biggest)].name} · <strong className="text-amber-200">{fmt(e.score)}</strong></span>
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
          <button type="button" disabled={over || paused || panel !== "none"} className="relative h-10 w-full min-w-0 max-w-[220px] justify-self-center overflow-hidden truncate rounded-full bg-[#ffb340] px-4 text-[15px] font-extrabold text-[#2a1800] disabled:opacity-40" onClick={drop} aria-label={cooldown ? "Drop planet, wait a moment" : "Drop planet"}>
            {cooldown && <span key={cooldownKey} className="orbidrop-cooldown-fill pointer-events-none absolute inset-y-0 left-0 bg-white/45" aria-hidden />}
            <span className="relative">Drop planet</span>
          </button>
          <button type="button" className="flex h-10 w-5 shrink-0 items-center justify-center justify-self-center text-xl leading-none text-[#9aa3c7] opacity-60" aria-label="Move right" disabled={over || paused || panel !== "none"} onClick={() => nudge(1)}>›</button>
          <button type="button" className="flex h-10 w-10 shrink-0 items-center justify-center justify-self-end rounded-full bg-[#121836] text-base leading-none text-[#f2f4ff]" aria-label="Leaderboard" onClick={() => (panel === "board" ? closePanel() : setPanel("board"))}>{icon(<><path d="M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 5H4a3 3 0 0 0 3 4M17 5h3a3 3 0 0 1-3 4M12 14v3M8.5 20h7M12 17v3"/></>)}</button>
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
