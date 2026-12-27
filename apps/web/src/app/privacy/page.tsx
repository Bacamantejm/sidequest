import type { Metadata } from "next";
import Link from "next/link";
import { Lock, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Privacy Policy | SideQuest",
  description:
    "How SideQuest collects, protects, and uses your account details, quest messages, and payment information.",
};

const SECTIONS = [
  {
    title: "1. What We Collect",
    body: "We collect the information you give us when you sign up and use SideQuest: your name, username, email address, optional school email for Campus Verified status, profile bio, avatar, quests, messages, reviews, and Treat Jar activity history.",
  },
  {
    title: "2. How We Use Your Information",
    body: "We use your details to run your account, match posters with helpers, show your Neighbor Hero progress, hold and release Treat Jar credits safely, send helpful notifications, and prevent fraud or abuse.",
  },
  {
    title: "3. Payment and Cash-Out Details",
    body: "When you top up credits through GCash, Maya, GrabPay, or card, payments are handled by our payment partner. We do not store your full card number. For cash-outs, we only collect the payout method, account name, and account number needed to send your funds.",
  },
  {
    title: "4. Keeping Chats Private and Safe",
    body: "Safe Talk Box messages are visible only to the quest poster and accepted helpers. If someone files a Help-Me-Now report, our safety moderators may review the relevant messages to protect users and resolve held credits fairly.",
  },
  {
    title: "5. What We Never Do",
    body: "We do not sell your personal information to advertisers. We never ask for your school portal password, bank PIN, or one-time sign-in codes in chat.",
  },
  {
    title: "6. Your Choices and Deletion",
    body: "You can update your profile name, bio, and avatar anytime in Profile & Settings. If you want to download your details or request account removal, send a message to our team in Support Chat.",
  },
];

export default function PrivacyPage() {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <header className="flex flex-col gap-2 border-b pb-5">
        <Badge variant="accent" className="self-start gap-1.5 px-3 py-1">
          <Lock className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Your Privacy</span>
        </Badge>
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Privacy Policy</h1>
        <p className="text-sm text-muted-foreground">
          Last updated December 2026. A straightforward look at how we protect your information.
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
            <span>Questions about your data or account safety?</span>
          </div>
          <div className="flex flex-wrap gap-3 text-xs font-semibold">
            <Link href="/terms" className="text-primary hover:underline">
              Terms of Service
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
