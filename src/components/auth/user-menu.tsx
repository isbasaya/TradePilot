"use client";

import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";

interface UserMenuProps {
  email: string;
}

// Takes the already-resolved email as a prop rather than calling
// authClient.useSession() itself — that hook's client-side-only session
// store can resolve before hydration reconciles against the server-rendered
// (session-less) HTML, causing a hydration mismatch. The server already
// knows who's signed in (getCurrentOrgAndUser() gated this whole page), so
// there's nothing to redundantly re-fetch client-side.
export function UserMenu({ email }: UserMenuProps) {
  const router = useRouter();

  async function handleSignOut() {
    await authClient.signOut();
    router.push("/sign-in");
  }

  return (
    <div className="flex items-center gap-3">
      <span className="text-sm text-muted-foreground">{email}</span>
      <Button variant="outline" size="sm" onClick={handleSignOut}>
        Sign out
      </Button>
    </div>
  );
}
