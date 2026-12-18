import { NextResponse } from "next/server";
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
import { isSupabaseConfigured } from "@/lib/supabase/client";
import { listSupabaseAdminUsers, runSupabaseAdminUserAction } from "@/lib/supabase/admin-users";

export async function POST(request: Request) {
  const actor = await getAdminActorFromRequest(request);
  if (!actor) {
    return NextResponse.json({ error: "Forbidden: Administrator access required." }, { status: 403 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const action = body.action;
  const targetUserId = typeof body.userId === "string" ? body.userId : "";
  if (!targetUserId) {
    return NextResponse.json({ error: "Target userId is required." }, { status: 400 });
  }

  if (isSupabaseConfigured()) {
    const mappedAction =
      action === "approve"
        ? "approve_user"
        : action === "reject"
          ? "reject_user"
          : action === "assign_role"
            ? "update_role"
            : action === "update_details"
              ? "edit_user"
              : typeof action === "string"
                ? action
                : "";
    const res = await runSupabaseAdminUserAction(actor, {
      action: mappedAction,
      targetUserId,
      role: typeof body.role === "string" ? body.role : undefined,
      reason: typeof body.reason === "string" ? body.reason : undefined,
      newPassword: typeof body.newPassword === "string" ? body.newPassword : undefined,
      displayName: typeof body.displayName === "string" ? body.displayName : undefined,
      email: typeof body.email === "string" ? body.email : undefined,
      campusName: typeof body.campusName === "string" ? body.campusName : undefined,
      bio: typeof body.bio === "string" ? body.bio : undefined,
    });
    if (res.error) return NextResponse.json({ error: res.error }, { status: 400 });
    return NextResponse.json({
      ok: true,
      users: await listSupabaseAdminUsers(),
      auditLogs: await getAuditLogsAsync(100),
    });
  }

  if (action === "approve") {
    const res = approveDemoAccount(actor, targetUserId);
    if (res.error) return NextResponse.json({ error: res.error }, { status: 400 });
    return NextResponse.json({ users: listAllDemoAccounts(), auditLogs: getAuditLogs(100) });
  }

  if (action === "reject") {
    const res = rejectDemoAccount(actor, targetUserId);
    if (res.error) return NextResponse.json({ error: res.error }, { status: 400 });
    return NextResponse.json({ users: listAllDemoAccounts(), auditLogs: getAuditLogs(100) });
  }

  if (action === "update_details") {
    const res = adminUpdateDemoAccount(actor, targetUserId, {
      displayName: typeof body.displayName === "string" ? body.displayName : undefined,
      email: typeof body.email === "string" ? body.email : undefined,
      campusName:
        body.campusName === null || typeof body.campusName === "string"
          ? body.campusName
          : undefined,
      bio: body.bio === null || typeof body.bio === "string" ? body.bio : undefined,
    });
    if (res.error) return NextResponse.json({ error: res.error }, { status: 400 });
    return NextResponse.json({ users: listAllDemoAccounts(), auditLogs: getAuditLogs(100) });
  }

  if (action === "assign_role") {
    if (actor.role !== "super_admin") {
      return NextResponse.json(
        { error: "Forbidden: Only Super Admin can assign roles." },
        { status: 403 },
      );
    }
    const role = normalizeRole(typeof body.role === "string" ? body.role : "");
    const res = assignDemoAccountRole(actor, targetUserId, role);
    if (res.error) return NextResponse.json({ error: res.error }, { status: 400 });
    return NextResponse.json({ users: listAllDemoAccounts(), auditLogs: getAuditLogs(100) });
  }

  if (action === "toggle_suspend") {
    const isSuspended = Boolean(body.isSuspended);
    const reason = typeof body.reason === "string" ? body.reason : "";
    const res = toggleSuspendDemoAccount(actor, targetUserId, isSuspended, reason);
    if (res.error) return NextResponse.json({ error: res.error }, { status: 400 });
    return NextResponse.json({ users: listAllDemoAccounts(), auditLogs: getAuditLogs(100) });
  }

  if (action === "remove_user") {
    const reason = typeof body.reason === "string" ? body.reason : "";
    const res = removeDemoAccount(actor, targetUserId, reason);
    if (res.error) return NextResponse.json({ error: res.error }, { status: 400 });
    return NextResponse.json({ users: listAllDemoAccounts(), auditLogs: getAuditLogs(100) });
  }

  if (action === "force_reset_password") {
    const newPassword = typeof body.newPassword === "string" ? body.newPassword : "";
    const res = forceResetDemoPassword(actor, targetUserId, newPassword);
    if (res.error) return NextResponse.json({ error: res.error }, { status: 400 });
    return NextResponse.json({
      ok: true,
      users: listAllDemoAccounts(),
      auditLogs: await getAuditLogsAsync(100),
    });
  }

  return NextResponse.json({ error: "Unsupported admin action." }, { status: 400 });
}
