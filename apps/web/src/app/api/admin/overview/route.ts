import { NextResponse } from "next/server";
import { getAdminActorFromRequest } from "@/lib/admin-auth";
import { getAuditLogsAsync, getSystemSettingsAsync } from "@/lib/admin-store";
import { listAllDemoAccounts } from "@/lib/demo-store";
import { enforceRateLimit } from "@/lib/rate-limit";
import { isSupabaseConfigured } from "@/lib/supabase/client";
import { listSupabaseAdminUsers } from "@/lib/supabase/admin-users";

export async function GET(request: Request) {
  const actor = await getAdminActorFromRequest(request);
  if (!actor) {
    return NextResponse.json({ error: "Forbidden: Administrator access required." }, { status: 403 });
  }

  const limited = enforceRateLimit(request, "admin-overview", 90, 60 * 1000, actor.id);
  if (limited) return limited;

  return NextResponse.json({
    actor,
    users: isSupabaseConfigured() ? await listSupabaseAdminUsers() : listAllDemoAccounts(),
    settings: await getSystemSettingsAsync(),
    auditLogs: await getAuditLogsAsync(100),
  });
}
