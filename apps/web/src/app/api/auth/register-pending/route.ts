import { NextResponse } from "next/server";
import { getSystemSettingsAsync, recordAuditLogAsync } from "@/lib/admin-store";
import { getSupabaseServiceConfig } from "@/lib/supabase/service-rest";

export async function POST(request: Request) {
  const cfg = getSupabaseServiceConfig();
  if (!cfg) {
    return NextResponse.json({ ok: true, skipped: true });
  }

  let body: { userId?: string; email?: string; displayName?: string; username?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }

  const userId = typeof body.userId === "string" ? body.userId : "";
  if (!userId) {
    return NextResponse.json({ error: "userId is required." }, { status: 400 });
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
