import { z } from "zod";
import { ECONOMY_CONFIG, type ShopItemId } from "../constants/economy";

const SHOP_ITEM_IDS = [
  "streak_freeze",
  "boost_24h",
  "spotlight_48h",
  "sticker_pack_campus",
  "frame_violet_glow",
  "frame_mint_spark",
  "frame_gold_hero",
] as const satisfies readonly ShopItemId[];

export const paymongoCheckoutSchema = z.object({
  packageId: z.string().trim().min(1, "Please select a top-up package.").max(64),
});

export const paymongoWebhookPayloadSchema = z
  .object({
    data: z
      .object({
        id: z.string().optional(),
        attributes: z
          .object({
            type: z.string().optional(),
            data: z
              .object({
                id: z.string().optional(),
                attributes: z
                  .object({
                    metadata: z.record(z.string(), z.string()).optional(),
                  })
                  .passthrough()
                  .optional(),
              })
              .passthrough()
              .optional(),
          })
          .passthrough()
          .optional(),
      })
      .passthrough()
      .optional(),
  })
  .passthrough();

export const payoutReviewSchema = z.object({
  action: z.literal("review"),
  payoutId: z.string().trim().min(1, "Invalid payout ID.").max(128),
  status: z.enum(["approved", "paid", "rejected"]),
  adminNote: z.string().trim().max(500, "Admin note is too long.").optional(),
});

export const payoutCreateSchema = z.object({
  creditsAmount: z
    .number()
    .int("Credits amount must be a whole number.")
    .min(50, "Minimum cash-out is 50 credits.")
    .max(100000, "Maximum cash-out is 100,000 credits."),
  payoutMethod: z.enum(["gcash", "maya", "bank"]),
  accountName: z.string().trim().min(2, "Enter the account holder name.").max(120),
  accountNumber: z.string().trim().min(4, "Enter a valid account number.").max(64),
});

export const payoutRequestSchema = z.union([payoutReviewSchema, payoutCreateSchema]);

export const walletActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("checkin") }),
  z.object({ action: z.literal("complete_profile") }),
  z.object({ action: z.literal("refill") }),
  z.object({
    action: z.literal("spend"),
    item: z.enum(SHOP_ITEM_IDS),
  }),
  z.object({
    action: z.literal("equip_frame"),
    frameId: z.enum(SHOP_ITEM_IDS).nullable(),
  }),
  z.object({
    action: z.literal("donate"),
    amount: z.coerce
      .number()
      .int("Donation amount must be a whole number.")
      .min(1, "Minimum donation is 1 credit.")
      .max(10000, "Maximum donation is 10,000 credits."),
  }),
  z.object({
    action: z.literal("tip"),
    recipient: z.string().trim().min(1, "Enter a helper username.").max(64),
    amount: z.coerce
      .number()
      .int("Tip amount must be a whole number.")
      .min(ECONOMY_CONFIG.MIN_TIP, `Minimum tip is ${ECONOMY_CONFIG.MIN_TIP} credits.`)
      .max(ECONOMY_CONFIG.MAX_TIP, `Maximum tip is ${ECONOMY_CONFIG.MAX_TIP} credits.`),
  }),
]);

export const supportChatActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("send"),
    threadId: z.string().trim().min(1).max(128).optional(),
    targetUserId: z.string().trim().min(1).max(128).optional(),
    subject: z.string().trim().max(120).optional(),
    content: z
      .string()
      .trim()
      .min(1, "Message cannot be empty.")
      .max(2000, "Message must be 2,000 characters or fewer."),
  }),
  z.object({
    action: z.literal("mark_read"),
    threadId: z.string().trim().min(1, "threadId is required.").max(128),
  }),
  z.object({
    action: z.literal("mark_unread"),
    threadId: z.string().trim().min(1, "threadId is required.").max(128),
  }),
  z.object({
    action: z.literal("toggle_archive"),
    threadId: z.string().trim().min(1, "threadId is required.").max(128),
  }),
  z.object({
    action: z.literal("toggle_mute"),
    threadId: z.string().trim().min(1, "threadId is required.").max(128),
  }),
  z.object({
    action: z.literal("delete_thread"),
    threadId: z.string().trim().min(1, "threadId is required.").max(128),
  }),
  z.object({
    action: z.literal("set_status"),
    threadId: z.string().trim().min(1, "threadId is required.").max(128),
    status: z.enum(["open", "resolved"]),
  }),
]);

export const registerPendingSchema = z.object({
  userId: z.string().uuid("Invalid user ID."),
  email: z.string().trim().email("Invalid email address.").max(254).optional(),
  displayName: z.string().trim().min(1).max(80).optional(),
  username: z.string().trim().min(1).max(40).optional(),
});

export const adminSettingsSchema = z.object({
  maintenanceMode: z.boolean().optional(),
  maintenanceMessage: z.string().trim().min(1).max(500).optional(),
  registrationEnabled: z.boolean().optional(),
  requireApproval: z.boolean().optional(),
});

export const adminUserActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("approve"),
    userId: z.string().trim().min(1, "Target userId is required.").max(128),
  }),
  z.object({
    action: z.literal("reject"),
    userId: z.string().trim().min(1, "Target userId is required.").max(128),
  }),
  z.object({
    action: z.literal("update_details"),
    userId: z.string().trim().min(1, "Target userId is required.").max(128),
    displayName: z.string().trim().min(2).max(80).optional(),
    email: z.string().trim().email("Invalid email address.").max(254).optional(),
    campusName: z.string().trim().max(120).nullable().optional(),
    bio: z.string().trim().max(400).nullable().optional(),
  }),
  z.object({
    action: z.literal("assign_role"),
    userId: z.string().trim().min(1, "Target userId is required.").max(128),
    role: z.enum(["user", "admin", "super_admin", "moderator"]),
  }),
  z.object({
    action: z.literal("toggle_suspend"),
    userId: z.string().trim().min(1, "Target userId is required.").max(128),
    isSuspended: z.boolean(),
    reason: z.string().trim().max(500).optional(),
  }),
  z.object({
    action: z.literal("remove_user"),
    userId: z.string().trim().min(1, "Target userId is required.").max(128),
    reason: z.string().trim().max(500).optional(),
  }),
  z.object({
    action: z.literal("force_reset_password"),
    userId: z.string().trim().min(1, "Target userId is required.").max(128),
    newPassword: z
      .string()
      .min(8, "New password must be at least 8 characters.")
      .max(128, "New password is too long."),
  }),
]);

export const NOTIFICATION_KINDS = [
  "quest_apply",
  "safe_talk",
  "help_me_now",
  "signup_pending",
  "safety_report",
  "payout",
  "system",
] as const;

const safeRelativeHrefSchema = z
  .string()
  .trim()
  .max(256)
  .refine(
    (val) => val.startsWith("/") && !val.startsWith("//") && !val.includes("\\"),
    "Notification link must be a safe relative path.",
  );

export const notificationActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("emit"),
    targetUserId: z.string().trim().min(1, "targetUserId is required.").max(128),
    kind: z.enum(NOTIFICATION_KINDS).default("quest_apply"),
    title: z.string().trim().min(1, "Title is required.").max(160),
    body: z.string().trim().min(1, "Message is required.").max(500),
    href: safeRelativeHrefSchema.optional(),
  }),
  z.object({
    action: z.literal("respond_approval"),
    targetUserId: z.string().trim().min(1, "targetUserId is required.").max(128),
    decision: z.enum(["approved", "rejected"]),
  }),
  z.object({
    action: z.literal("mark_all_read"),
  }),
  z.object({
    action: z.literal("mark_read"),
    notificationId: z.string().trim().min(1, "notificationId is required.").max(128),
  }),
  z.object({
    action: z.literal("respond_connect"),
    notificationId: z.string().trim().min(1, "notificationId is required.").max(128),
    decision: z.enum(["accepted", "declined"]),
  }),
]);

