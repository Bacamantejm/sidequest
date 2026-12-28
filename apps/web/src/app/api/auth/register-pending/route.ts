import { NextResponse } from "next/server";
import { registerPendingSchema } from "@sidequest/shared";
import { getActorFromRequest } from "@/lib/admin-auth";
import { getSystemSettingsAsync, recordAuditLogAsync } from "@/lib/admin-store";
import { enforceRateLimit } from "@/lib/rate-limit";
import { getSupabaseServiceConfig } from "@/lib/supabase/service-rest";

export async function POST(request: Request) {
  const limited = enforceRateLimit(request, "register-pending", 10, 5 * 60 * 1000);
  if (limited) return limited;

  const cfg = getSupabaseServiceConfig();
  if (!cfg) {
    return NextResponse.json({ ok: true, skipped: true });
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }

  const parsed = registerPendingSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid registration details." },
      { status: 400 },
    );
  }

  const body = parsed.data;
  const userId = body.userId;

  const actor = await getActorFromRequest(request);
  if (!actor) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  if (actor.id !== userId) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  const settings = await getSystemSettingsAsync();
  const nextStatus = settings.requireApproval ? "pending" : "approved";

  const userRes = await fetch(`${cfg.url}/auth/v1/admin/users/${encodeURIComponent(userId)}`, {
    headers: {
      apikey: cfg.serviceKey,
      Authorization: `Bearer ${cfg.serviceKey}`,
    },
  });
  if (!userRes.ok) {
    return NextResponse.json({ error: "User not found." }, { status: 404 });
  }
  const userData = (await userRes.json()) as {
    email?: string;
    app_metadata?: Record<string, unknown>;
    user_metadata?: Record<string, unknown>;
  };

  await fetch(`${cfg.url}/auth/v1/admin/users/${encodeURIComponent(userId)}`, {
    method: "PUT",
    headers: {
      apikey: cfg.serviceKey,
      Authorization: `Bearer ${cfg.serviceKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      app_metadata: {
        ...(userData.app_metadata ?? {}),
        approval_status: nextStatus,
      },
    }),
  });

  if (nextStatus === "pending") {
    const email = userData.email || body.email || "";
    const username =
      body.username ||
      (typeof userData.user_metadata?.username === "string"
        ? userData.user_metadata.username
        : email.split("@")[0]) ||
      "user";
    const displayName =
      body.displayName ||
      (typeof userData.user_metadata?.display_name === "string"
        ? userData.user_metadata.display_name
        : username);

    await recordAuditLogAsync({
      actorId: userId,
      actorEmail: email,
      actorRole: "user",
      action: "USER_REGISTERED_PENDING",
      targetUserId: userId,
      targetEmail: email,
      details: `New registration ${displayName} (@${username}) queued for approval`,
    });
  }

  return NextResponse.json({ ok: true, approvalStatus: nextStatus });
}
