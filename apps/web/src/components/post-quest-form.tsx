"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  PROMISE_DURATION_PRESETS,
  QUEST_CATEGORIES,
  REWARD_TYPE_LABELS,
  calculateNetPayout,
  calculatePlatformFee,
  createQuestSchema,
  type QuestCategoryId,
  type RewardType,
} from "@sidequest/shared";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

export function PostQuestForm({ canPostCampusOnly = false }: { canPostCampusOnly?: boolean }) {
  const router = useRouter();
  const [title, setTitle] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [category, setCategory] = React.useState<QuestCategoryId>("game_buddies");
  const [rewardType, setRewardType] = React.useState<RewardType>("skill_swap");
  const [rewardCredits, setRewardCredits] = React.useState(25);
  const [rewardDetails, setRewardDetails] = React.useState("");
  const [durationMinutes, setDurationMinutes] = React.useState(30);
  const [maxHelpers, setMaxHelpers] = React.useState(1);
  const [isCampusOnly, setIsCampusOnly] = React.useState(false);

  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [statusMessage, setStatusMessage] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  const validateSingleField = (field: string) => {
    const parsed = createQuestSchema.safeParse({
      title,
      description,
      category,
      reward_type: rewardType,
      reward_credits: rewardType === "credits" ? Number(rewardCredits) : 0,
      reward_details: rewardDetails,
      promised_duration_minutes: Number(durationMinutes),
      max_helpers: Number(maxHelpers),
      is_campus_only: isCampusOnly,
    });
    if (parsed.success) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
      return;
    }
    const issue = parsed.error.issues.find((i) => i.path[0] === field);
    setErrors((prev) => {
      const next = { ...prev };
      if (issue) next[field] = issue.message;
      else delete next[field];
      return next;
    });
  };

  const clearFieldError = (field: string) => {
    if (!errors[field]) return;
    setErrors((prev) => {
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMessage(null);

    const parsed = createQuestSchema.safeParse({
      title,
      description,
      category,
      reward_type: rewardType,
      reward_credits: rewardType === "credits" ? Number(rewardCredits) : 0,
      reward_details: rewardDetails,
      promised_duration_minutes: Number(durationMinutes),
      max_helpers: Number(maxHelpers),
      is_campus_only: isCampusOnly,
    });

    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? "form");
        if (!fieldErrors[key]) fieldErrors[key] = issue.message;
      }
      setErrors(fieldErrors);
      const firstKey = Object.keys(fieldErrors)[0];
      if (firstKey) {
        document.getElementById(`field-${firstKey}`)?.focus();
      }
      return;
    }

    setSubmitting(true);
    try {
      const supabase = createClient();
      if (!supabase) {
        const res = await fetch("/api/quests", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(parsed.data),
        });
        const data = (await res.json()) as { error?: string; quest?: { id: string } };
        if (!res.ok || !data.quest) {
          setStatusMessage(data.error || "Please sign in first to publish a SideQuest.");
          return;
        }
        router.push(`/quests/${data.quest.id}`);
        router.refresh();
        return;
      }

      const { data: questId, error } = await supabase.rpc("create_quest_with_escrow", {
        p_title: parsed.data.title,
        p_description: parsed.data.description,
        p_category: parsed.data.category,
        p_reward_type: parsed.data.reward_type,
        p_reward_credits: parsed.data.reward_credits,
        p_reward_details: parsed.data.reward_details,
        p_promised_duration_minutes: parsed.data.promised_duration_minutes,
        p_max_helpers: parsed.data.max_helpers,
        p_is_campus_only: parsed.data.is_campus_only,
      });

      if (error) {
        setStatusMessage(error.message);
        return;
      }

      router.push(`/quests/${questId}`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Create a SideQuest</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-5">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="field-title" className="text-sm font-semibold">
              Quest Title <span aria-hidden="true">*</span>
            </label>
            <Input
              id="field-title"
              name="title"
              required
              minLength={5}
              maxLength={100}
              value={title}
              aria-invalid={Boolean(errors.title)}
              aria-describedby="hint-title"
              onChange={(e) => {
                setTitle(e.target.value);
                clearFieldError("title");
              }}
              onBlur={() => validateSingleField("title")}
              placeholder="e.g., Need MLBB Tank Duo for 2 Stars or Canva Slide Polish"
            />
            <p id="hint-title" className="text-xs text-muted-foreground">
              {errors.title ? (
                <span className="font-medium text-destructive">{errors.title}</span>
              ) : (
                "5 to 100 characters. Keep it friendly and clear!"
              )}
            </p>
          </div>

          <fieldset className="flex flex-col gap-2">
            <legend className="text-sm font-semibold">Category</legend>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" role="radiogroup" aria-label="Quest category">
              {QUEST_CATEGORIES.map((cat) => {
                const active = category === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setCategory(cat.id as QuestCategoryId)}
                    className={
                      active
                        ? "rounded-xl bg-primary px-3 py-2.5 text-left text-xs font-semibold text-primary-foreground shadow-sm"
                        : "rounded-xl border border-input bg-card px-3 py-2.5 text-left text-xs font-semibold text-foreground hover:bg-muted"
                    }
                  >
                    <span className="block truncate">{cat.shortLabel}</span>
                  </button>
                );
              })}
            </div>
          </fieldset>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="field-description" className="text-sm font-semibold">
              What do you need help with? <span aria-hidden="true">*</span>
            </label>
            <Textarea
              id="field-description"
              name="description"
              required
              minLength={15}
              maxLength={1500}
              value={description}
              aria-invalid={Boolean(errors.description)}
              aria-describedby="hint-description"
              onChange={(e) => {
                setDescription(e.target.value);
                clearFieldError("description");
              }}
              onBlur={() => validateSingleField("description")}
              placeholder="Explain the goal, timing, and any helpful context (never share passwords or private home addresses!)."
            />
            <p id="hint-description" className="text-xs text-muted-foreground">
              {errors.description ? (
                <span className="font-medium text-destructive">{errors.description}</span>
              ) : (
                "At least 15 characters."
              )}
            </p>
          </div>

          <fieldset className="flex flex-col gap-2">
            <legend className="text-sm font-semibold">Reward Type (Hold-the-Treat Jar)</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {(Object.keys(REWARD_TYPE_LABELS) as RewardType[]).map((type) => (
                <label
                  key={type}
                  className="flex min-h-[48px] cursor-pointer items-center gap-2.5 rounded-xl border p-3 text-sm font-medium hover:bg-muted/60"
                >
                  <input
                    type="radio"
                    name="reward_type"
                    value={type}
                    checked={rewardType === type}
                    onChange={() => setRewardType(type)}
                    className="h-4 w-4 accent-[hsl(var(--primary))]"
                  />
                  <span>{REWARD_TYPE_LABELS[type]}</span>
                </label>
              ))}
            </div>
          </fieldset>

          {rewardType === "credits" ? (
            <div className="flex flex-col gap-1.5">
              <label htmlFor="field-reward_credits" className="text-sm font-semibold">
                Treat Jar Credits (held in escrow until completion)
              </label>
              <Input
                id="field-reward_credits"
                name="reward_credits"
                type="text"
                inputMode="numeric"
                value={String(rewardCredits)}
                aria-invalid={Boolean(errors.reward_credits)}
                aria-describedby="hint-credits"
                onChange={(e) => {
                  const digits = e.target.value.replace(/\D/g, "");
                  setRewardCredits(digits ? Number(digits) : 0);
                  clearFieldError("reward_credits");
                }}
                onBlur={() => validateSingleField("reward_credits")}
              />
              <p id="hint-credits" className="text-xs text-muted-foreground">
                {errors.reward_credits ? (
                  <span className="font-medium text-destructive">{errors.reward_credits}</span>
                ) : (
                  <>
                    Suggested: Tiny 15m (5–15) • Standard (15–40) • Team-Up (40–120).{" "}
                    {rewardCredits >= 5 ? (
                      <span className="font-semibold text-foreground">
                        {rewardCredits} held now • helper receives{" "}
                        {calculateNetPayout(rewardCredits)} (5% fee:{" "}
                        {calculatePlatformFee(rewardCredits)}).
                      </span>
                    ) : null}
                  </>
                )}
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-1.5">
              <label htmlFor="field-reward_details" className="text-sm font-semibold">
                Reward / Swap Details
              </label>
              <Input
                id="field-reward_details"
                name="reward_details"
                value={rewardDetails}
                aria-invalid={Boolean(errors.reward_details)}
                aria-describedby="hint-reward_details"
                onChange={(e) => {
                  setRewardDetails(e.target.value);
                  clearFieldError("reward_details");
                }}
                onBlur={() => validateSingleField("reward_details")}
                placeholder={
                  rewardType === "skill_swap"
                    ? "e.g., I will design your presentation slides or draw a doodle"
                    : "e.g., ₱50 milktea treat at campus gate or free community karma"
                }
              />
              {errors.reward_details ? (
                <p id="hint-reward_details" className="text-xs font-medium text-destructive">
                  {errors.reward_details}
                </p>
              ) : (
                <p id="hint-reward_details" className="text-xs text-muted-foreground">
                  Let helpers know what they get in return.
                </p>
              )}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="field-duration" className="text-sm font-semibold">
                Promise Timer
              </label>
              <select
                id="field-duration"
                name="promised_duration_minutes"
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Number(e.target.value))}
                className="sq-field-control rounded-lg border border-input bg-card px-3 text-sm"
              >
                {PROMISE_DURATION_PRESETS.map((preset) => (
                  <option key={preset.minutes} value={preset.minutes}>
                    {preset.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="field-max_helpers" className="text-sm font-semibold">
                Helpers Needed (Team-Up)
              </label>
              <select
                id="field-max_helpers"
                name="max_helpers"
                value={maxHelpers}
                onChange={(e) => setMaxHelpers(Number(e.target.value))}
                className="sq-field-control rounded-lg border border-input bg-card px-3 text-sm"
              >
                {[1, 2, 3, 4, 5].map((count) => (
                  <option key={count} value={count}>
                    {count === 1 ? "1 Helper (Solo Quest)" : `${count} Helpers (Team-Up Quest)`}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              className={
                canPostCampusOnly
                  ? "flex min-h-[48px] cursor-pointer items-center gap-3 rounded-xl bg-accent p-4 text-sm font-semibold text-accent-foreground"
                  : "flex min-h-[48px] cursor-not-allowed items-center gap-3 rounded-xl border bg-muted/60 p-4 text-sm font-semibold text-muted-foreground"
              }
            >
              <input
                type="checkbox"
                name="is_campus_only"
                checked={canPostCampusOnly ? isCampusOnly : false}
                disabled={!canPostCampusOnly}
                onChange={(e) => setIsCampusOnly(e.target.checked)}
                className="h-4 w-4 accent-[hsl(var(--success))]"
              />
              <span>
                Campus Verified Only (only verified .edu students can see &amp; apply)
              </span>
            </label>
            {!canPostCampusOnly ? (
              <p className="text-xs text-muted-foreground">
                Requires a school/education email (.edu / .edu.ph) to post Campus-Only quests.
              </p>
            ) : null}
          </div>

          {statusMessage ? (
            <div role="status" aria-live="polite" className="rounded-xl border bg-muted p-3 text-sm">
              {statusMessage}
            </div>
          ) : null}

          <div className="flex justify-end border-t pt-4">
            <Button type="submit" size="lg" disabled={submitting} className="w-full sm:w-auto">
              {submitting ? "Publishing Quest..." : "Launch SideQuest"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
