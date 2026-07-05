const ROWS = [
  { hs: "870323", desc: "Motor cars, 1.5–3.0L", rate: "23.33%", delta: "+3.1pp", alert: true },
  { hs: "710812", desc: "Gold, unwrought", rate: "0.00%", delta: "—", alert: false },
  { hs: "271019", desc: "Refined petroleum", rate: "5.00%", delta: "NEW", alert: true },
] as const;

export function ManifestCard() {
  return (
    <div className="relative w-full max-w-md -rotate-2 animate-stamp-in border-2 border-ink bg-card p-5 shadow-[8px_8px_0_0_var(--ink)]">
      <div
        aria-hidden
        className="absolute -top-5 -right-5 flex h-[4.5rem] w-[4.5rem] rotate-12 flex-col items-center justify-center rounded-full border-2 border-signal bg-paper text-center font-display text-[10px] leading-tight font-black tracking-wide text-signal"
      >
        <span>ALERT</span>
        <span>ISSUED</span>
      </div>

      <div className="flex items-center justify-between border-b-2 border-ink pb-2 font-mono text-[11px] tracking-widest text-muted-foreground uppercase">
        <span>Manifest No. SA-2026-0614</span>
        <span>ZA → WLD</span>
      </div>

      <table className="mt-3 w-full border-collapse text-sm">
        <thead>
          <tr className="font-mono text-[10px] tracking-widest text-muted-foreground uppercase">
            <th className="py-1 text-left font-normal">HS Code</th>
            <th className="py-1 text-left font-normal">Description</th>
            <th className="py-1 text-right font-normal">MFN Rate</th>
            <th className="py-1 text-right font-normal">Δ</th>
          </tr>
        </thead>
        <tbody>
          {ROWS.map((row) => (
            <tr key={row.hs} className="border-t border-ink/15">
              <td className="py-2 font-mono text-ink">{row.hs}</td>
              <td className="py-2 text-ink/80">{row.desc}</td>
              <td className="py-2 text-right font-mono text-ink">{row.rate}</td>
              <td className={`py-2 text-right font-mono font-semibold ${row.alert ? "text-signal" : "text-muted-foreground"}`}>
                {row.delta}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="mt-3 flex items-center gap-2 border-t-2 border-ink pt-2 font-mono text-[11px] text-ink">
        <span className="inline-block h-2 w-2 shrink-0 rounded-full bg-signal" />
        Watchlist match — HS 870323 changed today
      </div>
    </div>
  );
}
