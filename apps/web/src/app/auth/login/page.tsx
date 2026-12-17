import type { Metadata } from "next";
import { AuthForm } from "@/components/auth-form";

export const metadata: Metadata = {
  title: "Sign In | SideQuest",
};

const NOTICES: Record<string, string> = {
  "post-quest": "Sign in or create an account to post a SideQuest.",
  "auth-required": "Please sign in to continue.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[]; reason?: string | string[]; mode?: string | string[] }>;
}) {
  const params = await searchParams;
  const pick = (v?: string | string[]) => (Array.isArray(v) ? v[0] : v);
  const next = pick(params.next);
  const reason = pick(params.reason);
  const mode = pick(params.mode) === "signup" ? "signup" : "signin";

  return (
    <div className="py-8">
      <AuthForm
        key={`${mode}-${next ?? ""}`}
        next={next}
        notice={reason ? NOTICES[reason] : undefined}
        initialMode={mode}
      />
    </div>
  );
}
