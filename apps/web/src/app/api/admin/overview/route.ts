import { NextResponse } from "next/server";
import { getAdminActorFromRequest } from "@/lib/admin-auth";
import { getAuditLogs, getSystemSettings } from "@/lib/admin-store";
import { listAllDemoAccounts } from "@/lib/demo-store";

export async function GET(request: Request) {
  const actor = await getAdminActorFromRequest(request);
  if (!actor) {
    return NextResponse.json({ error: "Forbidden: Administrator access required." }, { status: 403 });
  }

  return NextResponse.json({
    actor,
    users: listAllDemoAccounts(),
    settings: getSystemSettings(),
    auditLogs: getAuditLogs(100),
  });
}
