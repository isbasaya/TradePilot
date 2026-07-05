import Link from "next/link";
import { Button } from "@/components/ui/button";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-50 border-b-2 border-ink bg-paper/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
        <Link href="/" className="font-display text-2xl font-black uppercase tracking-tight text-ink">
          TradePilot<span className="text-signal">.</span>
        </Link>
        <nav className="flex items-center gap-2">
          <Button variant="ghost" nativeButton={false} render={<Link href="/sign-in">Sign in</Link>} />
          <Button nativeButton={false} render={<Link href="/sign-up">Get started</Link>} />
        </nav>
      </div>
    </header>
  );
}
