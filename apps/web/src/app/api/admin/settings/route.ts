import { NextResponse } from "next/server";
import { adminSettingsSchema } from "@sidequest/shared";
import { getAdminActorFromRequest } from "@/lib/admin-auth";
import { getAuditLogsAsync, updateSystemSettingsAsync } from "@/lib/admin-store";
import { enforceRateLimit } from "@/lib/rate-limit";

export async function POST(request: Request) {
  const actor = await getAdminActorFromRequest(request);
  if (!actor || actor.role !== "super_admin") {
    return NextResponse.json(
      { error: "Forbidden: Only Super Admin can update global system settings." },
      { status: 403 },
    );
  }

  const limited = enforceRateLimit(request, "admin-settings", 20, 60 * 1000, actor.id);
  if (limited) return limited;

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = adminSettingsSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid settings payload." },
      { status: 400 },
    );
  }

  const settings = await updateSystemSettingsAsync(actor, parsed.data);

  return NextResponse.json({
    settings,
    auditLogs: await getAuditLogsAsync(100),
  });
}
