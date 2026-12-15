import type { Metadata } from "next";
import { PostQuestForm } from "@/components/post-quest-form";

export const metadata: Metadata = {
  title: "Post a Quest | SideQuest",
};

export default function NewQuestPage() {
  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-6">
        <h1 className="text-3xl font-extrabold tracking-tight">Post a New SideQuest</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Pick a category, choose how to thank your helper (Skill Swap, Treat Jar Credits, or Free
          Favor), and set a Promise Timer.
        </p>
      </div>
      <PostQuestForm />
    </div>
  );
}
