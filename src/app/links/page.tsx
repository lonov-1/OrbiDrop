import type { Metadata } from "next"
import Link from "next/link"
import { LegalBackLink } from "@/app/components/LegalBackLink"
import { ScrollToHash } from "@/app/components/ScrollToHash"

const guideTitle = "How to Play Orbidrop – Rules, Tips & Daily Challenge Guide"
const guideDescription =
  "How Orbidrop works: drop the orbs, stop close to the daily target, best of 3 tries counts. Rules, scoring, practice mode, streaks and tips for a smaller diff."

export const metadata: Metadata = {
  title: guideTitle,
  description: guideDescription,
  alternates: {
    canonical: "/links",
  },
  openGraph: {
    type: "article",
    locale: "en_US",
    url: "https://orbidrop.com/links",
    siteName: "Orbidrop",
    title: guideTitle,
    description: guideDescription,
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: "Orbidrop – free daily orb dropping game",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: guideTitle,
    description: guideDescription,
    images: ["/og-image.png"],
  },
}

const faqs = [
  {
    question: "What is Orbidrop?",
    answer:
      "Orbidrop is a free daily browser game. Colorful orbs rain into a jar and you stop the flow as close to the day's target number as possible. Everyone gets the same target each day.",
  },
  {
    question: "How many tries do I get each day?",
    answer:
      "Three attempts per daily challenge. Your best result counts: the smallest difference (diff) between your orb count and the target.",
  },
  {
    question: "Do orbs still count after I press STOP?",
    answer:
      "Yes. Orbs that are already falling when you tap STOP still land in the jar and count, so it pays to stop a little early.",
  },
  {
    question: "Is Orbidrop free? Do I need an account or download?",
    answer:
      "Orbidrop is free and runs directly in your browser on phone or desktop. No download and no account are needed to play.",
  },
  {
    question: "What is practice mode?",
    answer:
      "Practice mode is unlimited play with random targets. It does not use up your daily attempts and does not affect your streak, so it is ideal for getting a feel for the jar.",
  },
  {
    question: "How does the daily streak work?",
    answer:
      "Finish the daily challenge on consecutive days to build your streak. A new target appears every day.",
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
      style={{
        maxWidth: "700px",
        margin: "0 auto",
        padding: "40px 20px 48px",
        lineHeight: 1.6,
      }}
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />
      <ScrollToHash />
      <LegalBackLink />

      <header className="text-center">
        <h1 className="text-balance text-2xl font-semibold tracking-tight sm:text-3xl">
          How to play Orbidrop – the daily orb dropping game
        </h1>
        <p className="mx-auto mt-4 max-w-xl text-pretty text-sm leading-relaxed text-black/75 dark:text-white/75">
          Orbidrop is a free browser-based skill game where you drop orbs into the container and stop as close to the daily target number as possible. Easy to play, hard to master.
        </p>
      </header>

      <nav
        className="mt-8 flex flex-wrap justify-center gap-x-4 gap-y-2 text-sm"
        aria-label="On this page"
      >
        <a href="#how-to-play" className="text-[#2a9d8f] underline-offset-4 hover:underline">
          How to play
        </a>
        <a href="#tips" className="text-[#2a9d8f] underline-offset-4 hover:underline">
          Tips
        </a>
        <a href="#faq" className="text-[#2a9d8f] underline-offset-4 hover:underline">
          FAQ
        </a>
        <Link href="/imprint" className="text-[#2a9d8f] underline-offset-4 hover:underline">
          Imprint
        </Link>
        <Link href="/privacy" className="text-[#2a9d8f] underline-offset-4 hover:underline">
          Privacy Policy
        </Link>
        <Link href="/terms" className="text-[#2a9d8f] underline-offset-4 hover:underline">
          Terms of Use
        </Link>
      </nav>

      <section id="how-to-play" className="mt-12 scroll-mt-8">
        <h2 className="text-xl font-semibold">How to play Orbidrop</h2>
        <p className="mt-3">
          Tap DROP to start the orbs, then tap STOP when you think you will land on the target
          number. Orbs already falling still count, so stop a little early. You have three
          attempts per day and your best diff counts. Practice mode is unlimited with random
          targets.
        </p>
        <p className="mt-3">
          Orbidrop is a{" "}
          <Link href="/" className="text-[#2a9d8f] underline-offset-4 hover:underline">
            free browser skill game
          </Link>{" "}
          built around careful aiming the target number. Each day gives you a
          new target number and three attempts.
        </p>
        
        <p className="mt-3">
          For quick improvement, read the{" "}
          <a href="#tips" className="text-[#2a9d8f] underline-offset-4 hover:underline">
            tips for a high score
          </a>{" "}
          below, then return to the{" "}
          <Link href="/" className="text-[#2a9d8f] underline-offset-4 hover:underline">
            Orbidrop game
          </Link>
          .
        </p>
      </section>

      <section id="tips" className="mt-12 scroll-mt-8">
        <h2 className="text-xl font-semibold">Tips to get a high score in Orbidrop</h2>
        <h3 className="mt-6 text-lg font-semibold">Quick tips</h3>
        <ul className="mt-2 list-disc space-y-1 pl-6">
          <li>
            Prioritize the feeling for the glass filling up.
          </li>
          <li>
            Watch the jar height early.
          </li>
          <li>
            Save your last attempt for a attempt trying to count the orbs and feeling the glass filling up.
          </li>
        </ul>
        <p className="mt-6">
          A strong Orbidrop round is about feeling and timing.
        </p>
        <p className="mt-3">
          Treat your attempts like a small budget. 
        </p>
        <p className="mt-3">
          When you are ready to apply this, jump back to the{" "}
          <Link href="/" className="text-[#2a9d8f] underline-offset-4 hover:underline">
            Orbidrop game
          </Link>
          . New to the rules? See{" "}
          <a href="#how-to-play" className="text-[#2a9d8f] underline-offset-4 hover:underline">
            how to play
          </a>{" "}
          above.
        </p>
      </section>

      <section id="faq" className="mt-12 scroll-mt-8">
        <h2 className="text-xl font-semibold">Orbidrop FAQ</h2>
        {faqs.map((faq) => (
          <div key={faq.question} className="mt-6">
            <h3 className="text-lg font-semibold">{faq.question}</h3>
            <p className="mt-2">{faq.answer}</p>
          </div>
        ))}
        <p className="mt-6">
          Ready?{" "}
          <Link href="/" className="text-[#2a9d8f] underline-offset-4 hover:underline">
            Play today&apos;s Orbidrop daily challenge
          </Link>{" "}
          – it takes less than a minute.
        </p>
      </section>

      <footer
        className="mt-14 border-t border-black/10 pt-8 text-center text-xs opacity-60 dark:border-white/10"
      >
        <Link href="/" className="hover:opacity-100">
          Play
        </Link>
        {" · "}
        <Link href="/imprint" className="hover:opacity-100">
          Imprint
        </Link>
        {" · "}
        <Link href="/privacy" className="hover:opacity-100">
          Privacy Policy
        </Link>
        {" · "}
        <Link href="/terms" className="hover:opacity-100">
          Terms of Use
        </Link>
      </footer>
    </main>
  )
}
