import Link from "next/link";
import { Button } from "@/components/ui/button";
import { SiteHeader } from "@/components/marketing/site-header";
import { SiteFooter } from "@/components/marketing/site-footer";
import { ManifestCard } from "@/components/marketing/manifest-card";

const FEATURES = [
  {
    n: "01",
    title: "Tariff lookup",
    body: "Current South Africa MFN duty rates for the products you actually move, sourced from WITS/TRAINS — not a PDF from 2019.",
  },
  {
    n: "02",
    title: "Landed cost",
    body: "Duty and FX pulled live; freight estimated by mode. One number before you commit to a shipment, not after.",
  },
  {
    n: "03",
    title: "Watchlist alerts",
    body: "Tag an HS code or a partner country once. We message you the moment a rate or trade-volume swing crosses the line.",
  },
  {
    n: "04",
    title: "Ask TradePilot",
    body: "Plain-language answers over your actual data, every figure cited. If we don't have it, we say so — not a guess.",
  },
];

export default function LandingPage() {
  return (
    <div className="flex min-h-full flex-1 flex-col">
      <SiteHeader />

      <main className="flex-1">
        {/* Hero */}
        <section className="mx-auto grid max-w-6xl items-center gap-12 px-6 py-16 sm:py-24 lg:grid-cols-[1.1fr_0.9fr]">
          <div>
            <p className="font-mono text-xs tracking-widest text-signal uppercase">
              For SA importers · exporters · manufacturers
            </p>
            <h1 className="mt-3 font-display text-5xl leading-[0.95] font-black tracking-tight text-ink uppercase sm:text-6xl lg:text-7xl">
              We watch the manifest
              <br />
              so you don&apos;t have to.
            </h1>
            <p className="mt-6 max-w-lg text-lg text-ink/75">
              TradePilot tracks South Africa&apos;s tariff schedule and trade flows around the clock, and tells you
              the moment something on your watchlist moves. No dashboard to remember. No report to pull.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Button size="lg" className="font-display text-base uppercase" nativeButton={false} render={<Link href="/sign-up">Get started free</Link>} />
              <Button
                size="lg"
                variant="outline"
                className="font-display text-base uppercase"
                nativeButton={false} render={<Link href="#features">See what it does</Link>}
              />
            </div>
          </div>
          <div className="flex justify-center lg:justify-end">
            <ManifestCard />
          </div>
        </section>

        {/* Problem / solution */}
        <section className="border-t-2 border-ink bg-card">
          <div className="mx-auto max-w-6xl px-6 py-16">
            <h2 className="font-display text-3xl font-black tracking-tight text-ink uppercase sm:text-4xl">
              Incumbents give you a dashboard.
              <br />
              Dashboards have to be remembered.
            </h2>
            <div className="mt-10 grid gap-px overflow-hidden border-2 border-ink sm:grid-cols-2">
              <div className="bg-paper p-6">
                <p className="font-mono text-xs tracking-widest text-muted-foreground uppercase">The old way — pull</p>
                <ul className="mt-4 space-y-3 text-ink/80">
                  <li>— Log in and check the dashboard, on a schedule you set yourself</li>
                  <li>— Run the same report every week, hoping nothing slipped past</li>
                  <li>— Find out a tariff changed when a shipment gets stopped</li>
                </ul>
              </div>
              <div className="bg-ink p-6 text-paper">
                <p className="font-mono text-xs tracking-widest text-signal uppercase">TradePilot — push</p>
                <ul className="mt-4 space-y-3 text-paper/90">
                  <li>— Set a watchlist once: an HS code, a partner country</li>
                  <li>— A nightly watcher diffs the latest data against what you last saw</li>
                  <li>— A plain-language alert lands in your inbox the day it changes</li>
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* Features */}
        <section id="features" className="border-t-2 border-ink">
          <div className="mx-auto max-w-6xl px-6 py-16">
            <p className="font-mono text-xs tracking-widest text-signal uppercase">Cargo manifest · contents</p>
            <h2 className="mt-2 font-display text-3xl font-black tracking-tight text-ink uppercase sm:text-4xl">
              Four tools. One workspace.
            </h2>
            <dl className="mt-10 divide-y-2 divide-ink border-y-2 border-ink">
              {FEATURES.map((f) => (
                <div key={f.n} className="grid gap-4 py-6 sm:grid-cols-[5rem_1fr_2fr] sm:items-baseline">
                  <dt className="font-display text-3xl font-black text-signal">{f.n}</dt>
                  <dt className="font-display text-xl font-bold tracking-tight text-ink uppercase">{f.title}</dt>
                  <dd className="text-ink/75">{f.body}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        {/* CTA */}
        <section className="animate-rule-draw border-t-2 border-ink bg-ink">
          <div className="mx-auto max-w-6xl px-6 py-16 text-center">
            <h2 className="font-display text-4xl font-black tracking-tight text-paper uppercase sm:text-5xl">
              Get on the manifest.
            </h2>
            <p className="mx-auto mt-4 max-w-md text-paper/70">
              Free to start. No credit card. Your first watchlist alert is one tariff change away.
            </p>
            <Button
              size="lg"
              className="mt-8 bg-signal font-display text-base text-signal-foreground uppercase hover:bg-signal/90"
              nativeButton={false} render={<Link href="/sign-up">Create your account</Link>}
            />
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
