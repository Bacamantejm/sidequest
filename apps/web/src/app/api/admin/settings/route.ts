import { NextResponse } from "next/server";
import { getAdminActorFromRequest } from "@/lib/admin-auth";
import { getAuditLogs, updateSystemSettings } from "@/lib/admin-store";

export async function POST(request: Request) {
  const actor = await getAdminActorFromRequest(request);
  if (!actor || actor.role !== "super_admin") {
    return NextResponse.json(
      { error: "Forbidden: Only Super Admin can update global system settings." },
      { status: 403 },
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const settings = updateSystemSettings(actor, {
    maintenanceMode:
      typeof body.maintenanceMode === "boolean" ? body.maintenanceMode : undefined,
    maintenanceMessage:
      typeof body.maintenanceMessage === "string" ? body.maintenanceMessage : undefined,
    registrationEnabled:
      typeof body.registrationEnabled === "boolean" ? body.registrationEnabled : undefined,
    requireApproval:
      typeof body.requireApproval === "boolean" ? body.requireApproval : undefined,
  });

  return NextResponse.json({
    settings,
    auditLogs: getAuditLogs(100),
  });
}
