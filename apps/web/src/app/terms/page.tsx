import type { Metadata } from "next";
import Link from "next/link";
import { FileText, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Terms of Service | SideQuest",
  description:
    "Clear ground rules for posting quests, helping peers, using Treat Jar credits, and staying safe on SideQuest.",
};

const SECTIONS = [
  {
    title: "1. Using SideQuest",
    body: "SideQuest connects students and neighbors for everyday favors, study help, game duos, and quick tasks. By creating an account, you agree to provide accurate details, use your own identity, and treat everyone with respect.",
  },
  {
    title: "2. Accounts and Eligibility",
    body: "Campus-only quests require a verified school email address (.edu or .edu.ph). Do not share your password, verification code, or account access with anyone else. Accounts involved in fraud, spam, or harassment may be paused or removed.",
  },
  {
    title: "3. Quests and Fair Conduct",
    body: "Quest descriptions must be honest, lawful, and safe to complete. Do not post requests for academic cheating, illegal items, passwords, private financial details, or off-platform payment scams. Keep quest planning inside Safe Talk Box.",
  },
  {
    title: "4. Treat Jar Credits and Payments",
    body: "When you post a credit quest, the promised credits are placed On Hold until both sides confirm the quest is done. If a quest is cancelled before completion, held credits return to your balance. Cash-outs and top-ups are subject to applicable platform fees shown before you confirm.",
  },
  {
    title: "5. Disputes and Help-Me-Now",
    body: "If something goes wrong during a quest, use the Help-Me-Now button inside the quest chat. Credits stay paused while a moderator reviews the conversation and activity history to decide whether to release or refund them.",
  },
  {
    title: "6. Changes to These Terms",
    body: "We may update these terms as SideQuest grows. Continued use of the platform after an update means you accept the revised terms. If you have questions, reach out anytime through Support Chat.",
  },
];

export default function TermsPage() {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <header className="flex flex-col gap-2 border-b pb-5">
        <Badge variant="accent" className="self-start gap-1.5 px-3 py-1">
          <FileText className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Community Rules</span>
        </Badge>
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Terms of Service</h1>
        <p className="text-sm text-muted-foreground">
          Last updated December 2026. Plain rules that keep SideQuest fair and safe for everyone.
        </p>
      </header>

      <div className="flex flex-col gap-4">
        {SECTIONS.map((section) => (
          <Card key={section.title}>
            <CardHeader className="pb-2">
              <CardTitle className="text-lg">{section.title}</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm leading-relaxed text-muted-foreground">{section.body}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card className="border-primary/20 bg-primary/5">
        <CardContent className="flex flex-wrap items-center justify-between gap-3 py-4">
          <div className="flex items-center gap-2 text-sm font-medium text-foreground">
            <ShieldCheck className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            <span>Need help understanding a rule or reporting a problem?</span>
          </div>
          <div className="flex flex-wrap gap-3 text-xs font-semibold">
            <Link href="/privacy" className="text-primary hover:underline">
              Privacy Policy
            </Link>
            <Link href="/faq" className="text-primary hover:underline">
              FAQ
            </Link>
            <Link href="/support" className="text-primary hover:underline">
              Support Chat
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
