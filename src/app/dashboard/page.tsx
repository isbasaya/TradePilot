import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentOrgAndUser, NoActiveOrgError, UnauthenticatedError } from "@/lib/auth";
import { UserMenu } from "@/components/auth/user-menu";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { TariffWorkspace } from "@/components/tariff-workspace";
import { WatchlistWorkspace } from "@/components/watchlist-workspace";
import { NlQueryWorkspace } from "@/components/nl-query-workspace";

export default async function DashboardPage() {
  let email: string;
  try {
    const { user } = await getCurrentOrgAndUser();
    email = user.email;
  } catch (err) {
    if (err instanceof UnauthenticatedError) redirect("/sign-in");
    if (err instanceof NoActiveOrgError) redirect("/onboarding");
    throw err;
  }

  return (
    <div className="flex min-h-full flex-1 flex-col bg-paper">
      <header className="flex items-center justify-between border-b-2 border-ink bg-paper px-6 py-4">
        <div>
          <Link href="/" className="font-display text-2xl font-black uppercase tracking-tight text-ink">
            TradePilot<span className="text-signal">.</span>
          </Link>
          <p className="font-mono text-xs uppercase tracking-widest text-ink/60">
            Manifest // Tariffs · Landed Cost · Watchlist · Query
          </p>
        </div>
        <UserMenu email={email} />
      </header>
      <main className="flex-1 px-6 py-10">
        <Tabs defaultValue="tariffs" className="mx-auto w-full max-w-2xl">
          <TabsList className="self-center">
            <TabsTrigger value="tariffs">Tariffs &amp; costs</TabsTrigger>
            <TabsTrigger value="watchlist">Watchlist &amp; alerts</TabsTrigger>
            <TabsTrigger value="ask">Ask TradePilot</TabsTrigger>
          </TabsList>
          <TabsContent value="tariffs">
            <TariffWorkspace />
          </TabsContent>
          <TabsContent value="watchlist">
            <WatchlistWorkspace />
          </TabsContent>
          <TabsContent value="ask">
            <NlQueryWorkspace />
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}
