import { z } from "zod";
import { QUEST_CATEGORY_IDS } from "../constants/categories";
import { SAFETY_REPORT_REASONS, STICKER_IDS } from "../constants/badges";
import { MAX_TEAM_UP_HELPERS, QUEST_STATUSES, REWARD_TYPES } from "../constants/quest";

export const createQuestSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(5, "Title must be at least 5 characters")
      .max(100, "Title must be 100 characters or fewer"),
    description: z
      .string()
      .trim()
      .min(15, "Describe what help you need (at least 15 characters)")
      .max(1500, "Description must be 1500 characters or fewer"),
    category: z.enum(QUEST_CATEGORY_IDS),
    reward_type: z.enum(REWARD_TYPES),
    reward_credits: z.number().int().min(0).max(5000).default(0),
    reward_details: z
      .string()
      .trim()
      .max(300, "Reward details must be 300 characters or fewer")
      .optional()
      .default(""),
    promised_duration_minutes: z
      .number()
      .int()
      .min(5, "Duration must be at least 5 minutes")
      .max(10080, "Duration cannot exceed 7 days"),
    max_helpers: z
      .number()
      .int()
      .min(1, "At least 1 helper required")
      .max(MAX_TEAM_UP_HELPERS, `Team-Up Quests support up to ${MAX_TEAM_UP_HELPERS} helpers`)
      .default(1),
    is_campus_only: z.boolean().default(false),
  })
  .superRefine((data, ctx) => {
    if (data.reward_type === "credits" && data.reward_credits < 5) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["reward_credits"],
        message: "Credit quests must offer at least 5 Treat Jar credits.",
      });
    }
    if (data.reward_type === "skill_swap" && data.reward_details.trim().length < 5) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["reward_details"],
        message: "Describe what skill or favor you are offering to swap.",
      });
    }
    if (data.reward_type === "cash_handoff" && data.reward_details.trim().length < 3) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["reward_details"],
        message: "Specify the peer-to-peer handoff arrangement (e.g., ₱50 snack treat).",
      });
    }
  });

export type CreateQuestInput = z.infer<typeof createQuestSchema>;

export const questFilterSchema = z.object({
  search: z.string().trim().max(100).optional(),
  category: z.enum(QUEST_CATEGORY_IDS).optional(),
  reward_type: z.enum(REWARD_TYPES).optional(),
  status: z.enum(QUEST_STATUSES).optional(),
  campus_only: z.boolean().optional(),
  team_up_only: z.boolean().optional(),
  max_duration_minutes: z.number().int().positive().optional(),
});

export type QuestFilterInput = z.infer<typeof questFilterSchema>;

export const applyToQuestSchema = z.object({
  quest_id: z.string().uuid("Invalid quest ID"),
  pitch: z
    .string()
    .trim()
    .min(5, "Write a short friendly pitch (at least 5 characters)")
    .max(400, "Pitch must be 400 characters or fewer"),
});

export type ApplyToQuestInput = z.infer<typeof applyToQuestSchema>;

export const sendMessageSchema = z.object({
  quest_id: z.string().uuid("Invalid quest ID"),
  content: z
    .string()
    .trim()
    .min(1, "Message cannot be empty")
    .max(1000, "Message must be 1000 characters or fewer"),
});

export type SendMessageInput = z.infer<typeof sendMessageSchema>;

export const createReviewSchema = z.object({
  quest_id: z.string().uuid("Invalid quest ID"),
  reviewee_id: z.string().uuid("Invalid helper ID"),
  rating: z.number().int().min(1).max(5),
  sticker: z.enum(STICKER_IDS).nullable().optional(),
  comment: z.string().trim().max(400, "Comment must be 400 characters or fewer").default(""),
});

export type CreateReviewInput = z.infer<typeof createReviewSchema>;

export const safetyReportSchema = z.object({
  quest_id: z.string().uuid().nullable().optional(),
  reported_user_id: z.string().uuid().nullable().optional(),
  message_id: z.string().uuid().nullable().optional(),
  reason: z.enum(SAFETY_REPORT_REASONS),
  details: z
    .string()
    .trim()
    .min(10, "Please share a few details so moderators can help quickly")
    .max(1000, "Details must be 1000 characters or fewer"),
  evidence_url: z.string().url().nullable().optional(),
});

export type SafetyReportInput = z.infer<typeof safetyReportSchema>;

export const campusVerificationSchema = z.object({
  school_email: z.string().trim().email("Enter a valid school email address"),
  campus_name: z
    .string()
    .trim()
    .min(2, "Enter your school or university name")
    .max(120, "Campus name too long"),
});

export type CampusVerificationInput = z.infer<typeof campusVerificationSchema>;

export const profileUpdateSchema = z.object({
  display_name: z.string().trim().min(2).max(50),
  username: z
    .string()
    .trim()
    .min(3)
    .max(24)
    .regex(/^[a-zA-Z0-9_]+$/, "Username can only contain letters, numbers, and underscores"),
  bio: z.string().trim().max(240).default(""),
});

export type ProfileUpdateInput = z.infer<typeof profileUpdateSchema>;
