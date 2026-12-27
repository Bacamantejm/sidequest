import { NextResponse } from "next/server";
import { adminUserActionSchema } from "@sidequest/shared";
import { getAdminActorFromRequest } from "@/lib/admin-auth";
import { getAuditLogs, getAuditLogsAsync } from "@/lib/admin-store";
import { normalizeRole } from "@/lib/demo-auth";
import {
  adminUpdateDemoAccount,
  approveDemoAccount,
  assignDemoAccountRole,
  forceResetDemoPassword,
  listAllDemoAccounts,
  rejectDemoAccount,
  removeDemoAccount,
  toggleSuspendDemoAccount,
} from "@/lib/demo-store";
import { enforceRateLimit } from "@/lib/rate-limit";
import { isSupabaseConfigured } from "@/lib/supabase/client";
import { listSupabaseAdminUsers, runSupabaseAdminUserAction } from "@/lib/supabase/admin-users";

export async function POST(request: Request) {
  const actor = await getAdminActorFromRequest(request);
  if (!actor) {
    return NextResponse.json({ error: "Forbidden: Administrator access required." }, { status: 403 });
  }

  const limited = enforceRateLimit(request, "admin-users", 40, 60 * 1000, actor.id);
  if (limited) return limited;

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = adminUserActionSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Unsupported admin action." },
      { status: 400 },
    );
  }

  const data = parsed.data;
  const targetUserId = data.userId;

  if (data.action === "assign_role" && actor.role !== "super_admin") {
    return NextResponse.json(
      { error: "Forbidden: Only Super Admin can assign roles." },
      { status: 403 },
    );
  }

  if (isSupabaseConfigured()) {
    const mappedAction =
      data.action === "approve"
        ? "approve_user"
        : data.action === "reject"
          ? "reject_user"
          : data.action === "assign_role"
            ? "update_role"
            : data.action === "update_details"
              ? "edit_user"
              : data.action;
    const res = await runSupabaseAdminUserAction(actor, {
      action: mappedAction,
      targetUserId,
      role: data.action === "assign_role" ? data.role : undefined,
      reason:
        data.action === "toggle_suspend" || data.action === "remove_user" ? data.reason : undefined,
      newPassword: data.action === "force_reset_password" ? data.newPassword : undefined,
      displayName: data.action === "update_details" ? data.displayName : undefined,
      email: data.action === "update_details" ? data.email : undefined,
      campusName: data.action === "update_details" ? data.campusName ?? undefined : undefined,
      bio: data.action === "update_details" ? data.bio ?? undefined : undefined,
    });
    if (res.error) return NextResponse.json({ error: res.error }, { status: 400 });
    return NextResponse.json({
      ok: true,
      users: await listSupabaseAdminUsers(),
      auditLogs: await getAuditLogsAsync(100),
    });
  }

  if (data.action === "approve") {
    const res = approveDemoAccount(actor, targetUserId);
    if (res.error) return NextResponse.json({ error: res.error }, { status: 400 });
    return NextResponse.json({ users: listAllDemoAccounts(), auditLogs: getAuditLogs(100) });
  }

  if (data.action === "reject") {
    const res = rejectDemoAccount(actor, targetUserId);
    if (res.error) return NextResponse.json({ error: res.error }, { status: 400 });
    return NextResponse.json({ users: listAllDemoAccounts(), auditLogs: getAuditLogs(100) });
  }

  if (data.action === "update_details") {
    const res = adminUpdateDemoAccount(actor, targetUserId, {
      displayName: data.displayName,
      email: data.email,
      campusName: data.campusName,
      bio: data.bio,
    });
    if (res.error) return NextResponse.json({ error: res.error }, { status: 400 });
    return NextResponse.json({ users: listAllDemoAccounts(), auditLogs: getAuditLogs(100) });
  }

  if (data.action === "assign_role") {
    const role = normalizeRole(data.role);
    const res = assignDemoAccountRole(actor, targetUserId, role);
    if (res.error) return NextResponse.json({ error: res.error }, { status: 400 });
    return NextResponse.json({ users: listAllDemoAccounts(), auditLogs: getAuditLogs(100) });
  }

  if (data.action === "toggle_suspend") {
    const res = toggleSuspendDemoAccount(actor, targetUserId, data.isSuspended, data.reason ?? "");
    if (res.error) return NextResponse.json({ error: res.error }, { status: 400 });
    return NextResponse.json({ users: listAllDemoAccounts(), auditLogs: getAuditLogs(100) });
  }

  if (data.action === "remove_user") {
    const res = removeDemoAccount(actor, targetUserId, data.reason ?? "");
    if (res.error) return NextResponse.json({ error: res.error }, { status: 400 });
    return NextResponse.json({ users: listAllDemoAccounts(), auditLogs: getAuditLogs(100) });
  }

  const res = forceResetDemoPassword(actor, targetUserId, data.newPassword);
  if (res.error) return NextResponse.json({ error: res.error }, { status: 400 });
  return NextResponse.json({
    ok: true,
    users: listAllDemoAccounts(),
    auditLogs: await getAuditLogsAsync(100),
  });
}
