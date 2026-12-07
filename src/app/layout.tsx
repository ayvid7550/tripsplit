import type { Metadata } from "next";
import { Suspense } from "react";
import { Instrument_Serif, Inter } from "next/font/google";
import "./globals.css";
import SiteHeader from "@/components/SiteHeader";
import NavigationProgress from "@/components/NavigationProgress";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const instrumentSerif = Instrument_Serif({
  weight: "400",
  style: ["normal", "italic"],
  subsets: ["latin"],
  variable: "--font-instrument-serif",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "TripSplit — Collaborative Group Trip Planner",
    template: "%s · TripSplit",
  },
  description:
    "Plan multi-stop group trips, split expenses fairly, and settle up in minutes.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      data-scroll-behavior="smooth"
      className={`${inter.variable} ${instrumentSerif.variable} h-full antialiased`}
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem("theme");var d=t==="dark"||(t===null&&window.matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.classList.toggle("dark",d)}catch(e){}})()`,
          }}
        />
        <noscript>
          <style>{`.reveal{opacity:1!important;transform:none!important}`}</style>
        </noscript>
      </head>
      <body className="flex min-h-dvh flex-col bg-canvas text-ink">
        <Suspense fallback={null}>
          <NavigationProgress />
        </Suspense>
        <SiteHeader />
        <main className="flex-1">{children}</main>
        <SiteFooter />
      </body>
    </html>
  );
}

function SiteFooter() {
  return (
    <footer className="border-t border-line bg-surface/60">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-5 px-4 py-8 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="flex items-center gap-2 text-sm font-semibold tracking-tight">
            <span aria-hidden className="h-2 w-2 rounded-full bg-lime" />
            TripSplit
          </span>
          <span className="text-xs text-muted">
            fair splits, minimal settlement
          </span>
        </div>
        <nav
          aria-label="Project links"
          className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-muted"
        >
          <a
            href="https://github.com/ayvid7550/tripsplit#readme"
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-11 items-center transition-colors hover:text-ink"
          >
            Readme
          </a>
          <a
            href="https://github.com/ayvid7550/tripsplit"
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-11 items-center transition-colors hover:text-ink"
          >
            GitHub
          </a>
          <a
            href="/demo"
            className="inline-flex min-h-11 items-center transition-colors hover:text-ink"
          >
            Demo
          </a>
        </nav>
      </div>
    </footer>
  );
}
