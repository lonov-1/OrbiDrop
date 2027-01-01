import type { Metadata, Viewport } from "next"
import { Fredoka } from "next/font/google"
import { Analytics } from "@vercel/analytics/react"
import "./globals.css"

const fredoka = Fredoka({
  variable: "--font-fredoka",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
})

const siteUrl = "https://orbidrop.com"
const defaultTitle = "Orbidrop – Free Planet Merge Game: Drop Planets, Make the Sun"
const defaultDescription =
  "Play Orbidrop free in your browser: drop planets, merge two of a kind into the next bigger planet – from the Moon to the Sun. Endless planet merge game with leaderboard, no download, no account."

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: defaultTitle, template: "%s | Orbidrop" },
  description: defaultDescription,
  keywords: [
    "planet merge game",
    "drop planets game",
    "merge game",
    "planet game",
    "free browser game",
    "physics game",
    "Orbidrop",
  ],
  authors: [{ name: "Orbidrop", url: siteUrl }],
  creator: "Orbidrop",
  category: "game",
  applicationName: "Orbidrop",
  openGraph: {
    type: "website",
    locale: "en_US",
    url: siteUrl,
    siteName: "Orbidrop",
    title: defaultTitle,
    description: defaultDescription,
    images: [{ url: "/opengraph-image?v=planet-merge-3", width: 1200, height: 630, alt: "Orbidrop – free planet merge game" }],
  },
  twitter: { card: "summary_large_image", title: defaultTitle, description: defaultDescription, images: ["/opengraph-image?v=planet-merge-3"] },
  manifest: "/manifest.json",
  appleWebApp: { capable: true, title: "Orbidrop", statusBarStyle: "black-translucent" },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 },
  },
  icons: {
    icon: [{ url: "/favicon.svg", type: "image/svg+xml" }],
    apple: "/icon-192.png",
  },
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#070b18",
}

const structuredDataJsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": `${siteUrl}/#website`,
      name: "Orbidrop",
      url: siteUrl,
      inLanguage: "en",
      description: defaultDescription,
    },
    {
      "@type": "VideoGame",
      "@id": `${siteUrl}/#game`,
      name: "Orbidrop",
      url: siteUrl,
      description: defaultDescription,
      applicationCategory: "Game",
      operatingSystem: "Any (web browser)",
      gamePlatform: "Web browser",
      genre: ["Merge game", "Physics game", "Puzzle game"],
      playMode: "SinglePlayer",
      inLanguage: "en",
      isAccessibleForFree: true,
      offers: { "@type": "Offer", price: "0", priceCurrency: "EUR", availability: "https://schema.org/InStock" },
      image: `${siteUrl}/opengraph-image?v=planet-merge-3`,
    },
  ],
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" data-theme="dark" className="dark" suppressHydrationWarning>
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredDataJsonLd) }}
        />
      </head>
      <body className={`${fredoka.variable} antialiased`} style={{ fontFamily: "var(--font-fredoka), Fredoka, sans-serif" }}>
        {children}
        <Analytics />
      </body>
    </html>
  )
}
