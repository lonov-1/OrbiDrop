import type { Metadata, Viewport } from "next"
import { Geist, Geist_Mono } from "next/font/google"
import { Analytics } from "@vercel/analytics/react"
import "./globals.css"

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
})

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
})

const siteUrl = "https://orbidrop.com"
const defaultTitle = "Orbidrop – Free Daily Orb Dropping Game"
const defaultDescription =
  "Play Orbidrop free in your browser: drop the orbs, stop as close to today's target number as you can, and beat your friends. New daily challenge, 3 tries, no download."

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: defaultTitle,
    template: "%s | Orbidrop",
  },
  description: defaultDescription,
  keywords: [
    "daily game",
    "daily browser game",
    "orb dropping game",
    "free browser game",
    "skill game",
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
    title: defaultTitle,
    description: defaultDescription,
    images: ["/og-image.png"],
  },
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    title: "Orbidrop",
    statusBarStyle: "default",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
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
  themeColor: "#2a9d8f",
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
      genre: ["Skill game", "Physics game", "Daily game"],
      playMode: "SinglePlayer",
      inLanguage: "en",
      isAccessibleForFree: true,
      offers: {
        "@type": "Offer",
        price: "0",
        priceCurrency: "EUR",
        availability: "https://schema.org/InStock",
      },
      image: `${siteUrl}/og-image.png`,
    },
  ],
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" data-theme="dark" className="dark" suppressHydrationWarning>
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(structuredDataJsonLd),
          }}
        />
        {/* Dark mode is the default for everyone, regardless of the system
            setting; only a manually stored "light" choice opts out. Runs
            before first paint so there is no flash of the wrong theme. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){var t=null;try{t=localStorage.getItem("orbifallDarkMode");}catch(e){}var dark=t!=="light";document.documentElement.dataset.theme=dark?"dark":"light";document.documentElement.classList.toggle("dark",dark);document.documentElement.style.colorScheme=dark?"dark":"light";try{var today=new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Vienna",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());if(today>="2026-12-01"&&today<="2027-01-01"){document.documentElement.dataset.christmas="true";}}catch(e){}})();`,
          }}
        />
      </head>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        {children}
        <Analytics />
      </body>
    </html>
  )
}
