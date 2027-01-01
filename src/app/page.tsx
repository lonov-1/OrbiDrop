import type { Metadata } from "next"
import Link from "next/link"
import PlanetGame from "./components/PlanetGame"
import { PLANETS } from "@/lib/planets"
import PlanetIcon from "./components/PlanetIcon"

const title = "Orbidrop – Free Planet Merge Game: Drop Planets, Make the Sun"
const description =
  "Play Orbidrop free in your browser: drop planets, merge two of a kind into the next bigger planet – from the Moon to the Sun. Endless planet merge game with leaderboard, no download, no account."

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "https://orbidrop.com",
    siteName: "Orbidrop",
    title,
    description,
    images: [{ url: "/opengraph-image?v=planet-merge-2", width: 1200, height: 630, alt: title }],
  },
  twitter: { card: "summary_large_image", title, description, images: ["/opengraph-image?v=planet-merge-2"] },
}

export default function Home() {
  return (
    <main
      className="box-border bg-[#070b1e] text-white"
      style={{
        height: "100dvh",
        overflowY: "auto",
        WebkitOverflowScrolling: "touch",
        fontFamily: "var(--font-fredoka), Fredoka, sans-serif",
        paddingTop: "env(safe-area-inset-top)",
        paddingBottom: "env(safe-area-inset-bottom)",
      }}
    >
      <section className="flex h-[100dvh] flex-col justify-start">
        <h1 className="sr-only">Orbidrop – free planet merge game</h1>
        <PlanetGame />
        <footer className="flex shrink-0 justify-center pb-2 pt-1">
          <nav className="flex flex-wrap items-center justify-center gap-x-1 text-[11px] text-indigo-300/70" aria-label="Site links">
            <Link href="/links" className="rounded px-1.5 py-1 hover:underline">How to play &amp; tips</Link>
            <span aria-hidden>·</span>
            <Link href="/imprint" className="rounded px-1.5 py-1 hover:underline">Imprint</Link>
            <span aria-hidden>·</span>
            <Link href="/privacy" className="rounded px-1.5 py-1 hover:underline">Privacy Policy</Link>
            <span aria-hidden>·</span>
            <Link href="/terms" className="rounded px-1.5 py-1 hover:underline">Terms of Use</Link>
          </nav>
        </footer>
      </section>

      <details className="mx-auto w-full max-w-[700px] px-5 pb-16 pt-6 leading-relaxed text-indigo-100">
        <summary className="cursor-pointer text-center text-sm font-semibold text-indigo-300">About Orbidrop &amp; how to play</summary>
        <h2 className="mt-8 text-2xl font-bold text-white">How to play Orbidrop, the planet merge game</h2>
        <p className="mt-3">
          Orbidrop is a free planet merge game you play right in your browser. Drag to aim and
          release to drop a planet into the container. When two planets of the same kind touch,
          they merge into the next bigger planet. Keep merging, plan your drops and try to create
          the Sun – but if your planets pile up above the danger line for too long, the game is over.
        </p>
        <h3 className="mt-8 text-xl font-bold text-white">Planet order – from the Moon to the Sun</h3>
        <p className="mt-2">
          The order is always the same, smallest first, so you learn the real sizes along the way:
        </p>
        <ul className="mt-3 space-y-1.5">
          {PLANETS.map((p, i) => (
            <li key={p.name} className="flex items-center justify-between gap-3">
              <span className="flex items-center gap-2.5">
                <PlanetIcon tier={i} size={22} />
                <strong className="text-white">{p.name}</strong>
              </span>
              <span className="text-indigo-300">⌀ {p.diameterKm.toLocaleString("en-US")} km</span>
            </li>
          ))}
        </ul>
        <h3 className="mt-8 text-xl font-bold text-white">Tips to make the Sun</h3>
        <ul className="mt-3 list-disc space-y-2 pl-5">
          <li>Keep your biggest planets low and leave room – planets roll and slide, so a straight tower will not stand.</li>
          <li>Drop small planets next to matching ones so merges chain together – chains multiply your points up to ×3.</li>
          <li>Watch the “Next” planet and leave a gap for it instead of filling every space.</li>
          <li>Two Suns merge into a supernova worth 5,000 points.</li>
        </ul>
        <h3 className="mt-8 text-xl font-bold text-white">Free, endless, no account</h3>
        <p className="mt-2">
          Orbidrop is an endless drop-and-merge game: no daily limit, no download and no account.
          Save your score with a name of your choice and compare it on the all-time and weekly
          leaderboard. It works on phone and desktop – just open orbidrop.com and drop your first
          planet.
        </p>
      </details>
    </main>
  )
}
