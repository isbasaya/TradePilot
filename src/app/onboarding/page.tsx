import { redirect } from "next/navigation";
import { getCurrentOrgAndUser, NoActiveOrgError, UnauthenticatedError } from "@/lib/auth";
import { CreateOrganizationForm } from "@/components/auth/create-organization-form";

export default async function OnboardingPage() {
  try {
    await getCurrentOrgAndUser();
    redirect("/dashboard");
  } catch (err) {
    if (err instanceof UnauthenticatedError) {
      redirect("/sign-in");
    }
    if (!(err instanceof NoActiveOrgError)) {
      throw err;
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <CreateOrganizationForm />
    </div>
  );
}
