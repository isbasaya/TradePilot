export function SiteFooter() {
  return (
    <footer className="border-t-2 border-ink bg-paper">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-6 py-10 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="font-display text-xl font-black uppercase tracking-tight text-ink">
            TradePilot<span className="text-signal">.</span>
          </p>
          <p className="mt-1 max-w-sm font-mono text-xs text-muted-foreground">
            Built for South African importers, exporters, and manufacturers. Not affiliated with SARS.
          </p>
        </div>
        <div className="font-mono text-xs text-muted-foreground">
          <p>SOURCES: WITS/TRAINS · UN COMTRADE · FRANKFURTER FX</p>
          <p className="mt-1">Tariff figures are indicative — confirm with a licensed customs broker before filing.</p>
        </div>
      </div>
    </footer>
  );
}
