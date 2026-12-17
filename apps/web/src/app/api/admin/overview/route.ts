import { NextResponse } from "next/server";
import { getAdminActorFromRequest } from "@/lib/admin-auth";
import { getAuditLogs, getSystemSettings } from "@/lib/admin-store";
import { listAllDemoAccounts } from "@/lib/demo-store";
import { isSupabaseConfigured } from "@/lib/supabase/client";
import { listSupabaseAdminUsers } from "@/lib/supabase/admin-users";

export async function GET(request: Request) {
  const actor = await getAdminActorFromRequest(request);
  if (!actor) {
    return NextResponse.json({ error: "Forbidden: Administrator access required." }, { status: 403 });
  }

  return NextResponse.json({
    actor,
    users: isSupabaseConfigured() ? await listSupabaseAdminUsers() : listAllDemoAccounts(),
    settings: getSystemSettings(),
    auditLogs: getAuditLogs(100),
  });
}
