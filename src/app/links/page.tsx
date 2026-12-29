import type { Metadata } from "next"
import Link from "next/link"
import { LegalBackLink } from "@/app/components/LegalBackLink"
import { ScrollToHash } from "@/app/components/ScrollToHash"
import { PLANETS } from "@/lib/planets"

const guideTitle = "How to Play Orbidrop – Planet Merge Game Rules & Tips"
const guideDescription =
  "How Orbidrop works: drop planets, merge two of a kind into the next bigger planet, from the Moon to the Sun. Rules, planet order with real diameters, scoring and tips."

export const metadata: Metadata = {
  title: guideTitle,
  description: guideDescription,
  alternates: { canonical: "/links" },
  openGraph: {
    type: "article",
    locale: "en_US",
    url: "https://orbidrop.com/links",
    siteName: "Orbidrop",
    title: guideTitle,
    description: guideDescription,
    images: [{ url: "/og-image.png", width: 1200, height: 630, alt: "Orbidrop – free planet merge game" }],
  },
  twitter: { card: "summary_large_image", title: guideTitle, description: guideDescription, images: ["/og-image.png"] },
}

const faqs = [
  {
    question: "What is Orbidrop?",
    answer:
      "Orbidrop is a free planet merge game in your browser. You drop planets into a container and two planets of the same kind merge into the next bigger one – from the Moon all the way to the Sun.",
  },
  {
    question: "What is the planet order in Orbidrop?",
    answer:
      "Always smallest first: Moon, Mercury, Mars, Venus, Earth, Neptune, Uranus, Saturn, Jupiter and finally the Sun. The game shows each planet's real diameter, so you learn the sizes while you play.",
  },
  {
    question: "How does the game end?",
    answer:
      "If your planets pile up above the red line for too long, the game is over. Your score and biggest planet count, and you can save them to the public leaderboard with a name of your choice.",
  },
  {
    question: "Is Orbidrop free? Do I need an account or download?",
    answer:
      "Orbidrop is free and runs directly in your browser on phone or desktop. No download and no account are needed – for the leaderboard you only pick a name.",
  },
  {
    question: "How do chain reactions work?",
    answer:
      "When one merge triggers the next merge right away, your points multiply – up to five times. Two Suns even merge into a supernova worth 5,000 points.",
  },
]

const faqJsonLd = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: faqs.map((faq) => ({
    "@type": "Question",
    name: faq.question,
    acceptedAnswer: { "@type": "Answer", text: faq.answer },
  })),
}

export default function LinksPage() {
  return (
    <main
      className="orbifall-legal-main"
      style={{ maxWidth: "700px", margin: "0 auto", padding: "40px 20px 48px", lineHeight: 1.6 }}
    >
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }} />
      <ScrollToHash />
      <LegalBackLink />

      <header className="text-center">
        <h1 className="text-balance text-2xl font-semibold tracking-tight sm:text-3xl">
          How to play Orbidrop – the planet merge game
        </h1>
        <p className="mx-auto mt-4 max-w-xl text-pretty text-sm leading-relaxed text-black/75 dark:text-white/75">
          Drop planets, merge two of a kind into the next bigger planet and try to make the Sun.
          Easy to play, hard to master – free in your browser.
        </p>
      </header>

      <nav className="mt-8 flex flex-wrap justify-center gap-x-4 gap-y-2 text-sm" aria-label="On this page">
        <a href="#how-to-play" className="text-[#2a9d8f] underline-offset-4 hover:underline">How to play</a>
        <a href="#planets" className="text-[#2a9d8f] underline-offset-4 hover:underline">Planet order</a>
        <a href="#tips" className="text-[#2a9d8f] underline-offset-4 hover:underline">Tips</a>
        <a href="#faq" className="text-[#2a9d8f] underline-offset-4 hover:underline">FAQ</a>
        <Link href="/imprint" className="text-[#2a9d8f] underline-offset-4 hover:underline">Imprint</Link>
        <Link href="/privacy" className="text-[#2a9d8f] underline-offset-4 hover:underline">Privacy Policy</Link>
        <Link href="/terms" className="text-[#2a9d8f] underline-offset-4 hover:underline">Terms of Use</Link>
      </nav>

      <section id="how-to-play" className="mt-12 scroll-mt-8">
        <h2 className="text-xl font-semibold">How to play Orbidrop</h2>
        <p className="mt-3">
          Drag to aim, release to drop. Two planets of the same kind merge into the next bigger
          planet and earn points; merges that trigger further merges multiply your points up to
          five times. The game ends when planets stay above the red line for too long. Afterwards
          you can save your score to the all-time and weekly leaderboard with a name of your
          choice – no account needed.
        </p>
      </section>

      <section id="planets" className="mt-10 scroll-mt-8">
        <h2 className="text-xl font-semibold">Planet order and real diameters</h2>
        <ul className="mt-3 space-y-1.5">
          {PLANETS.map((p) => (
            <li key={p.name} className="flex items-center justify-between gap-3">
              <span className="flex items-center gap-2.5">
                <span
                  className="inline-block h-5 w-5 shrink-0 rounded-full"
                  style={{ background: `radial-gradient(circle at 35% 30%, ${p.c1}, ${p.base} 55%, ${p.c2})` }}
                />
                <strong>{p.name}</strong>
              </span>
              <span>⌀ {p.diameterKm.toLocaleString("en-US")} km</span>
            </li>
          ))}
        </ul>
      </section>

      <section id="tips" className="mt-10 scroll-mt-8">
        <h2 className="text-xl font-semibold">Tips to make the Sun</h2>
        <ul className="mt-3 list-disc space-y-2 pl-5">
          <li>Keep your biggest planets at the bottom and build in one corner.</li>
          <li>Set up chains: place planets so one merge drops the next pair together.</li>
          <li>Watch the next planet and leave a gap for it.</li>
          <li>Do not bury small planets under big ones – they block merges.</li>
        </ul>
      </section>

      <section id="faq" className="mt-10 scroll-mt-8">
        <h2 className="text-xl font-semibold">FAQ</h2>
        {faqs.map((faq) => (
          <div key={faq.question} className="mt-4">
            <h3 className="font-semibold">{faq.question}</h3>
            <p className="mt-1">{faq.answer}</p>
          </div>
        ))}
      </section>

      <p className="mt-12 text-center">
        <Link href="/" className="font-semibold text-[#2a9d8f] underline-offset-4 hover:underline">
          ▶ Play Orbidrop now
        </Link>
      </p>
    </main>
  )
}
