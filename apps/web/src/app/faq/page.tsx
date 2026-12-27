import type { Metadata } from "next";
import Link from "next/link";
import { HelpCircle, MessageCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Frequently Asked Questions | SideQuest",
  description:
    "Quick answers about Treat Jar credits, posting quests, Campus Verified accounts, cash-outs, and staying safe on SideQuest.",
};

const FAQS = [
  {
    q: "How does Treat Jar protection work?",
    a: "When you post a quest that pays in credits, the reward is moved to On Hold right away. Once the helper finishes and you confirm completion, the credits release to the helper automatically. If you cancel before completion, the credits return to your balance.",
  },
  {
    q: "How do I get Campus Verified?",
    a: "Open your Profile & Settings and verify your school email address (.edu or .edu.ph) with the verification code sent to your inbox. Campus Verified members can post and join campus-only quests.",
  },
  {
    q: "How can I earn or add Treat Credits?",
    a: "You start with welcome credits, and you can earn more by completing quests, claiming daily check-ins, keeping a 7-day streak, or receiving tips. You can also top up credits in your wallet using supported payment methods when enabled.",
  },
  {
    q: "How do helper cash-outs work?",
    a: "Go to your wallet and submit a cash-out request of at least 50 credits to GCash, Maya, or a bank account. The small service fee and net peso amount are shown clearly before you submit. Our team reviews requests before sending payouts.",
  },
  {
    q: "What if a helper or poster stops replying or acts unfairly?",
    a: "Never pay outside the platform or share private passwords. Use the Help-Me-Now button inside your quest chat to alert our safety moderators. Credits stay paused until the situation is reviewed.",
  },
  {
    q: "What is the difference between credit quests, skill swaps, and handoffs?",
    a: "Credit quests use protected Treat Jar credits. Skill swaps let you trade favors like design help for tutoring. Handoff quests let you agree on a simple snack or in-person treat between peers.",
  },
];

export default function FaqPage() {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <header className="flex flex-col gap-2 border-b pb-5">
        <Badge variant="accent" className="self-start gap-1.5 px-3 py-1">
          <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Help Center</span>
        </Badge>
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
          Frequently Asked Questions
        </h1>
        <p className="text-sm text-muted-foreground">
          Quick answers about quests, Treat Jar credits, verification, and safety.
        </p>
      </header>

      <div className="flex flex-col gap-4">
        {FAQS.map((item) => (
          <Card key={item.q}>
            <CardHeader className="pb-2">
              <CardTitle className="text-base sm:text-lg">{item.q}</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm leading-relaxed text-muted-foreground">{item.a}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card className="border-primary/20 bg-primary/5">
        <CardContent className="flex flex-wrap items-center justify-between gap-3 py-4">
          <div>
            <p className="text-sm font-semibold text-foreground">Still need help?</p>
            <p className="text-xs text-muted-foreground">
              Chat directly with our team or review our community guidelines.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link href="/support">
              <Button size="sm" className="gap-1.5 rounded-xl">
                <MessageCircle className="h-4 w-4" aria-hidden="true" />
                <span>Support Chat</span>
              </Button>
            </Link>
            <Link href="/terms">
              <Button size="sm" variant="outline" className="rounded-xl">
                Terms
              </Button>
            </Link>
            <Link href="/privacy">
              <Button size="sm" variant="outline" className="rounded-xl">
                Privacy
              </Button>
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
