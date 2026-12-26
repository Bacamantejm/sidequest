"use client";

import * as React from "react";
import {
  Activity,
  Ban,
  Banknote,
  Check,
  KeyRound,
  Pencil,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  Trash2,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import type { AuditLogEntry, SystemSettings } from "@/lib/admin-store";
import type { DemoUser, UserRole } from "@/lib/demo-auth";
import type { AdminUserRecord } from "@/lib/demo-store";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { CustomSelect } from "@/components/ui/custom-select";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { UserAvatar } from "@/components/ui/user-avatar";
import { cn } from "@/lib/utils";

import { AdminPayoutsPanel } from "@/components/admin-payouts-panel";

type AdminTab = "approvals" | "users" | "payouts" | "settings" | "audit";

interface AdminDashboardClientProps {
  actor: DemoUser;
  initialUsers: AdminUserRecord[];
  initialSettings: SystemSettings;
  initialAuditLogs: AuditLogEntry[];
}

const ROLE_LABELS: Record<UserRole, string> = {
  super_admin: "Super Admin",
  admin: "Admin",
  user: "User",
};

export function AdminDashboardClient({
  actor,
  initialUsers,
  initialSettings,
  initialAuditLogs,
}: AdminDashboardClientProps) {
  const isSuperAdmin = actor.role === "super_admin";
  const [tab, setTab] = React.useState<AdminTab>("approvals");
  const [users, setUsers] = React.useState<AdminUserRecord[]>(initialUsers);
  const [settings, setSettings] = React.useState<SystemSettings>(initialSettings);
  const [auditLogs, setAuditLogs] = React.useState<AuditLogEntry[]>(initialAuditLogs);

  const [search, setSearch] = React.useState("");
  const [roleFilter, setRoleFilter] = React.useState<UserRole | "all">("all");
  const [statusFilter, setStatusFilter] = React.useState<
    "all" | "approved" | "pending" | "rejected" | "suspended"
  >("all");

  const [busy, setBusy] = React.useState(false);
  const [notice, setNotice] = React.useState<{ text: string; isError: boolean } | null>(null);

  // Edit User Modal state
  const [editingUser, setEditingUser] = React.useState<AdminUserRecord | null>(null);
  const [editName, setEditName] = React.useState("");
  const [editEmail, setEditEmail] = React.useState("");
  const [editCampus, setEditCampus] = React.useState("");
  const [editBio, setEditBio] = React.useState("");

  // Force Password Reset inside Edit Modal
  const [newPassword, setNewPassword] = React.useState("");

  // Suspend Account Modal state
  const [suspendTarget, setSuspendTarget] = React.useState<AdminUserRecord | null>(null);
  const [suspendReason, setSuspendReason] = React.useState("");
  const [suspendOther, setSuspendOther] = React.useState(false);

  // Remove Account Modal state
  const [removeTarget, setRemoveTarget] = React.useState<AdminUserRecord | null>(null);
  const [removeReason, setRemoveReason] = React.useState("");
  const [removeOther, setRemoveOther] = React.useState(false);

  // Settings draft state
  const [maintenanceMode, setMaintenanceMode] = React.useState(initialSettings.maintenanceMode);
  const [maintenanceMessage, setMaintenanceMessage] = React.useState(
    initialSettings.maintenanceMessage,
  );
  const [registrationEnabled, setRegistrationEnabled] = React.useState(
    initialSettings.registrationEnabled,
  );
  const [requireApproval, setRequireApproval] = React.useState(initialSettings.requireApproval);

  const refreshAll = React.useCallback(async (silent = false) => {
    try {
      const res = await fetch("/api/admin/overview", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as {
        users?: AdminUserRecord[];
        settings?: SystemSettings;
        auditLogs?: AuditLogEntry[];
      };
      if (data.users) setUsers(data.users);
      if (data.settings) {
        setSettings(data.settings);
        if (!silent) {
          setMaintenanceMode(data.settings.maintenanceMode);
          setMaintenanceMessage(data.settings.maintenanceMessage);
          setRegistrationEnabled(data.settings.registrationEnabled);
          setRequireApproval(data.settings.requireApproval);
        }
      }
      if (data.auditLogs) setAuditLogs(data.auditLogs);
    } catch {
      // ignore transient poll errors
    }
  }, []);

  // Real-time polling every 8 seconds for approvals & audit log
  React.useEffect(() => {
    const id = window.setInterval(() => {
      void refreshAll(true);
    }, 8000);
    return () => window.clearInterval(id);
  }, [refreshAll]);

  const runUserAction = async (payload: Record<string, unknown>, successMsg: string) => {
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as {
        error?: string;
        users?: AdminUserRecord[];
        auditLogs?: AuditLogEntry[];
      };
      if (!res.ok) {
        setNotice({ text: data.error || "Action failed.", isError: true });
        return false;
      }
      if (data.users) setUsers(data.users);
      if (data.auditLogs) setAuditLogs(data.auditLogs);
      setNotice({ text: successMsg, isError: false });
      return true;
    } finally {
      setBusy(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          maintenanceMode,
          maintenanceMessage,
          registrationEnabled,
          requireApproval,
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        settings?: SystemSettings;
        auditLogs?: AuditLogEntry[];
      };
      if (!res.ok || !data.settings) {
        setNotice({ text: data.error || "Failed to update settings.", isError: true });
        return;
      }
      setSettings(data.settings);
      if (data.auditLogs) setAuditLogs(data.auditLogs);
      setNotice({ text: "Global system settings updated.", isError: false });
    } finally {
      setBusy(false);
    }
  };

  // Live auto-refresh so newly signed-up users appear automatically in the Approval Queue
  React.useEffect(() => {
    let active = true;
    const refreshOverview = async () => {
      try {
        const res = await fetch("/api/admin/overview", { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as {
          users?: AdminUserRecord[];
          auditLogs?: AuditLogEntry[];
        };
        if (!active) return;
        if (data.users) setUsers(data.users);
        if (data.auditLogs) setAuditLogs(data.auditLogs);
      } catch {
        // ignore transient network errors
      }
    };

    const timer = window.setInterval(refreshOverview, 5000);
    window.addEventListener("focus", refreshOverview);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener("focus", refreshOverview);
    };
  }, []);

  const pendingUsers = React.useMemo(
    () => users.filter((u) => u.approvalStatus === "pending"),
    [users],
  );

  const filteredUsers = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== "all" && u.role !== roleFilter) return false;
      if (statusFilter === "suspended" && !u.isSuspended) return false;
      if (
        statusFilter !== "all" &&
        statusFilter !== "suspended" &&
        u.approvalStatus !== statusFilter
      ) {
        return false;
      }
      if (q) {
        const hay = `${u.displayName} ${u.username} ${u.email} ${u.campusName ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [users, search, roleFilter, statusFilter]);

  const openEditModal = (u: AdminUserRecord) => {
    setEditingUser(u);
    setEditName(u.displayName);
    setEditEmail(u.email);
    setEditCampus(u.campusName ?? "");
    setEditBio(u.bio ?? "");
    setNewPassword("");
  };

  const generateStrongPassword = () => {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789!@#$";
    let out = "";
    const bytes = new Uint8Array(12);
    crypto.getRandomValues(bytes);
    for (const b of bytes) out += chars[b % chars.length];
    setNewPassword(out);
  };

  return (
    <div className="flex flex-col gap-6">
      {notice ? (
        <div
          role="status"
          aria-live="polite"
          className={cn(
            "sq-drawer-in flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm font-medium",
            notice.isError
              ? "border-destructive/30 bg-destructive/10 text-destructive"
              : "border-emerald-500/30 bg-emerald-500/10 text-emerald-900 dark:text-emerald-200",
          )}
        >
          <span>{notice.text}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            aria-label="Dismiss notice"
            className="rounded-lg p-1 hover:bg-black/5"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      ) : null}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
        <Card className="p-4">
          <p className="text-xs font-medium text-muted-foreground">Pending Approvals</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-primary">
            {pendingUsers.length}
          </p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">Awaiting review</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-medium text-muted-foreground">Total Accounts</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums">{users.length}</p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            {users.filter((u) => u.isSuspended).length} suspended
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-medium text-muted-foreground">Admin &amp; Super Admin</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums">
            {users.filter((u) => u.role !== "user").length}
          </p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">Staff accounts</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-medium text-muted-foreground">System Status</p>
          <p
            className={cn(
              "mt-1 font-mono text-lg font-bold",
              settings.maintenanceMode ? "text-destructive" : "text-emerald-600",
            )}
          >
            {settings.maintenanceMode ? "MAINTENANCE" : "OPERATIONAL"}
          </p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            Sign-ups: {settings.registrationEnabled ? "Open" : "Closed"}
          </p>
        </Card>
      </div>

      {/* Navigation Tabs + Refresh */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <div className="no-scrollbar -mx-1 flex items-center gap-1.5 overflow-x-auto px-1 pb-0.5">
          {(
            [
              { id: "approvals", label: `Approvals (${pendingUsers.length})`, icon: UserCheck },
              { id: "users", label: "Users", icon: Users },
              { id: "payouts", label: "Cash-Outs", icon: Banknote },
              ...(isSuperAdmin
                ? [{ id: "settings" as const, label: "Settings", icon: Settings }]
                : []),
              { id: "audit", label: "Activity Log", icon: Activity },
            ] as const
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={cn(
                "inline-flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border px-3.5 text-xs font-semibold transition-colors",
                tab === id
                  ? "sq-chip-active border-primary bg-primary text-primary-foreground shadow-sm"
                  : "border-input bg-card text-foreground hover:border-primary/40 hover:bg-muted",
              )}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        <Button
          size="sm"
          variant="outline"
          onClick={() => void refreshAll(false)}
          className="self-start gap-1.5 rounded-xl sm:self-auto"
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Sync Now</span>
        </Button>
      </div>

      {/* TAB 1: APPROVAL QUEUE */}
      {tab === "approvals" ? (
        <Card>
          <CardHeader className="border-b">
            <CardTitle>Registration Approval Queue</CardTitle>
            <CardDescription>
              New user sign-ups remain in pending state until approved or rejected.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            {pendingUsers.length === 0 ? (
              <p className="p-8 text-center text-sm text-muted-foreground">
                No pending registrations right now. New sign-ups will appear here automatically.
              </p>
            ) : (
              <div className="divide-y">
                {pendingUsers.map((u) => (
                  <div
                    key={u.id}
                    className="flex flex-col justify-between gap-4 p-4 sm:flex-row sm:items-center sm:px-6"
                  >
                    <div className="flex min-w-0 flex-1 items-start gap-3">
                      <UserAvatar name={u.displayName} className="h-10 w-10 shrink-0 text-xs" />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="break-words font-bold">{u.displayName}</span>
                          <span className="text-xs text-muted-foreground">@{u.username}</span>
                          <Badge variant="secondary">Pending</Badge>
                        </div>
                        <p className="break-words text-xs text-muted-foreground [overflow-wrap:anywhere]">
                          {u.email}
                          {u.campusName ? ` • ${u.campusName}` : ""}
                        </p>
                        {u.bio ? (
                          <p className="mt-1 break-words text-xs text-foreground/85">{u.bio}</p>
                        ) : null}
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <Button
                        size="sm"
                        disabled={busy}
                        onClick={() =>
                          void runUserAction(
                            { action: "approve", userId: u.id },
                            `Approved ${u.displayName} (@${u.username}).`,
                          )
                        }
                        className="gap-1.5 rounded-xl"
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Approve</span>
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busy}
                        onClick={() =>
                          void runUserAction(
                            { action: "reject", userId: u.id },
                            `Rejected ${u.displayName} (@${u.username}).`,
                          )
                        }
                        className="gap-1.5 rounded-xl text-destructive hover:bg-destructive/10"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Reject</span>
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      ) : null}

      {/* TAB 2: USER DIRECTORY */}
      {tab === "users" ? (
        <Card className="overflow-hidden">
          <CardHeader className="flex flex-col gap-3 border-b">
            <div>
              <CardTitle>User Directory</CardTitle>
              <CardDescription>
                Edit details, assign RBAC roles, suspend accounts, or force-reset passwords.
              </CardDescription>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <div className="relative min-w-0 flex-1">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <Input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search name, @username, email, campus..."
                  className="h-9 rounded-xl pl-9 pr-3 text-xs"
                />
              </div>
              <div className="flex flex-wrap gap-2">
                <CustomSelect
                  id="admin-role-filter"
                  variant="pill"
                  ariaLabel="Filter by role"
                  value={roleFilter}
                  onChange={(v) => setRoleFilter(v as UserRole | "all")}
                  options={[
                    { value: "all", label: "All roles" },
                    { value: "super_admin", label: "Super Admin" },
                    { value: "admin", label: "Admin" },
                    { value: "user", label: "User" },
                  ]}
                />
                <CustomSelect
                  id="admin-status-filter"
                  variant="pill"
                  ariaLabel="Filter by status"
                  value={statusFilter}
                  onChange={(v) =>
                    setStatusFilter(
                      v as "all" | "approved" | "pending" | "rejected" | "suspended",
                    )
                  }
                  options={[
                    { value: "all", label: "All statuses" },
                    { value: "approved", label: "Approved" },
                    { value: "pending", label: "Pending" },
                    { value: "rejected", label: "Rejected" },
                    { value: "suspended", label: "Suspended" },
                  ]}
                />
              </div>
            </div>
          </CardHeader>

          <CardContent className="p-0">
            {/* Mobile & Tablet Card List (zero clipping) */}
            <div className="divide-y md:hidden">
              {filteredUsers.map((u) => (
                <div key={u.id} className="flex flex-col gap-3 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-3">
                      <UserAvatar name={u.displayName} className="h-10 w-10 shrink-0 text-xs" />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold">{u.displayName}</p>
                        <p className="truncate text-xs text-muted-foreground">
                          @{u.username} • {u.email}
                        </p>
                      </div>
                    </div>
                    <Badge
                      variant={u.role === "super_admin" ? "default" : "secondary"}
                      className="shrink-0 whitespace-nowrap"
                    >
                      {ROLE_LABELS[u.role]}
                    </Badge>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge
                      variant={
                        u.approvalStatus === "approved"
                          ? "accent"
                          : u.approvalStatus === "pending"
                            ? "secondary"
                            : "outline"
                      }
                    >
                      {u.approvalStatus}
                    </Badge>
                    {u.isSuspended ? (
                      <Badge variant="outline" className="border-destructive text-destructive">
                        Suspended
                      </Badge>
                    ) : null}
                    {u.isSuspended && u.suspendReason ? (
                      <span className="break-words text-[11px] text-destructive/90 [overflow-wrap:anywhere]">
                        Reason: {u.suspendReason}
                      </span>
                    ) : null}
                  </div>

                  {isSuperAdmin ? (
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-muted-foreground">Role:</span>
                      <CustomSelect
                        id={`mobile-role-${u.id}`}
                        variant="pill"
                        ariaLabel={`Role for ${u.displayName}`}
                        value={u.role}
                        onChange={(val) =>
                          void runUserAction(
                            { action: "assign_role", userId: u.id, role: val },
                            `Assigned ${ROLE_LABELS[val as UserRole]} role to ${u.displayName}.`,
                          )
                        }
                        options={[
                          { value: "user", label: "User" },
                          { value: "admin", label: "Admin" },
                          { value: "super_admin", label: "Super Admin" },
                        ]}
                      />
                    </div>
                  ) : null}

                  {isSuperAdmin || u.role === "user" ? (
                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => openEditModal(u)}
                        className="h-9 flex-1 gap-1.5 rounded-xl text-xs"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Edit</span>
                      </Button>
                      {u.id !== actor.id &&
                      u.email.toLowerCase() !== actor.email.toLowerCase() &&
                      u.role !== "super_admin" ? (
                        <>
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={busy}
                            onClick={() => {
                              if (u.isSuspended) {
                                void runUserAction(
                                  {
                                    action: "toggle_suspend",
                                    userId: u.id,
                                    isSuspended: false,
                                  },
                                  `Unsuspended ${u.displayName}.`,
                                );
                              } else {
                                setSuspendTarget(u);
                                setSuspendReason("");
                              }
                            }}
                            className={cn(
                              "h-9 flex-1 gap-1.5 rounded-xl text-xs",
                              !u.isSuspended && "text-amber-700 hover:bg-amber-500/10",
                            )}
                          >
                            <Ban className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{u.isSuspended ? "Unsuspend" : "Suspend"}</span>
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={busy}
                            onClick={() => {
                              setRemoveTarget(u);
                              setRemoveReason("");
                            }}
                            className="h-9 flex-1 gap-1.5 rounded-xl text-xs text-destructive hover:bg-destructive/10"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Remove</span>
                          </Button>
                        </>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              ))}
            </div>

            {/* Desktop Table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[680px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b bg-muted/50 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    <th className="px-4 py-3 sm:px-5">User</th>
                    <th className="px-4 py-3 sm:px-5">Role</th>
                    <th className="px-4 py-3 sm:px-5">Status</th>
                    <th className="px-4 py-3 text-right sm:px-5">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {filteredUsers.map((u) => (
                    <tr key={u.id} className="hover:bg-muted/30">
                      <td className="px-4 py-3.5 sm:px-5">
                        <div className="flex items-center gap-3">
                          <UserAvatar name={u.displayName} className="h-9 w-9 shrink-0 text-xs" />
                          <div className="min-w-0">
                            <p className="font-semibold">{u.displayName}</p>
                            <p className="text-xs text-muted-foreground">
                              @{u.username} • {u.email}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 sm:px-5">
                        {isSuperAdmin ? (
                          <CustomSelect
                            id={`role-${u.id}`}
                            variant="pill"
                            ariaLabel={`Role for ${u.displayName}`}
                            value={u.role}
                            onChange={(val) =>
                              void runUserAction(
                                { action: "assign_role", userId: u.id, role: val },
                                `Assigned ${ROLE_LABELS[val as UserRole]} role to ${u.displayName}.`,
                              )
                            }
                            options={[
                              { value: "user", label: "User" },
                              { value: "admin", label: "Admin" },
                              { value: "super_admin", label: "Super Admin" },
                            ]}
                          />
                        ) : (
                          <Badge
                            variant={u.role === "super_admin" ? "default" : "secondary"}
                            className="whitespace-nowrap"
                          >
                            {ROLE_LABELS[u.role]}
                          </Badge>
                        )}
                      </td>
                      <td className="px-4 py-3.5 sm:px-5">
                        <div className="flex flex-col gap-1">
                          <div className="flex flex-wrap gap-1">
                            <Badge
                              variant={
                                u.approvalStatus === "approved"
                                  ? "accent"
                                  : u.approvalStatus === "pending"
                                    ? "secondary"
                                    : "outline"
                              }
                            >
                              {u.approvalStatus}
                            </Badge>
                            {u.isSuspended ? (
                              <Badge
                                variant="outline"
                                className="border-destructive text-destructive"
                              >
                                Suspended
                              </Badge>
                            ) : null}
                          </div>
                          {u.isSuspended && u.suspendReason ? (
                            <p className="max-w-[200px] truncate text-[11px] text-destructive/90" title={u.suspendReason}>
                              Reason: {u.suspendReason}
                            </p>
                          ) : null}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-right sm:px-5">
                        {isSuperAdmin || u.role === "user" ? (
                          <div className="flex flex-wrap items-center justify-end gap-1.5">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => openEditModal(u)}
                              className="h-8 gap-1 whitespace-nowrap rounded-xl px-2.5 text-xs"
                            >
                              <Pencil className="h-3 w-3" aria-hidden="true" />
                              <span>Edit</span>
                            </Button>
                            {u.id !== actor.id &&
                            u.email.toLowerCase() !== actor.email.toLowerCase() &&
                            u.role !== "super_admin" ? (
                              <>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  disabled={busy}
                                  onClick={() => {
                                    if (u.isSuspended) {
                                      void runUserAction(
                                        {
                                          action: "toggle_suspend",
                                          userId: u.id,
                                          isSuspended: false,
                                        },
                                        `Unsuspended ${u.displayName}.`,
                                      );
                                    } else {
                                      setSuspendTarget(u);
                                      setSuspendReason("");
                                    }
                                  }}
                                  className={cn(
                                    "h-8 gap-1 whitespace-nowrap rounded-xl px-2.5 text-xs",
                                    !u.isSuspended && "text-amber-700 hover:bg-amber-500/10",
                                  )}
                                >
                                  <Ban className="h-3 w-3" aria-hidden="true" />
                                  <span>{u.isSuspended ? "Unsuspend" : "Suspend"}</span>
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  disabled={busy}
                                  onClick={() => {
                                    setRemoveTarget(u);
                                    setRemoveReason("");
                                  }}
                                  className="h-8 gap-1 whitespace-nowrap rounded-xl px-2.5 text-xs text-destructive hover:bg-destructive/10"
                                >
                                  <Trash2 className="h-3 w-3" aria-hidden="true" />
                                  <span>Remove</span>
                                </Button>
                              </>
                            ) : null}
                          </div>
                        ) : (
                          <span className="text-xs text-muted-foreground">Protected</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {tab === "payouts" ? <AdminPayoutsPanel /> : null}

      {/* TAB 3: GLOBAL SYSTEM SETTINGS */}
      {tab === "settings" ? (
        <Card>
          <CardHeader className="border-b">
            <div className="flex items-center justify-between gap-2">
              <div>
                <CardTitle>Global System Settings</CardTitle>
                <CardDescription>
                  Platform-wide toggles controlled exclusively by Super Admin.
                </CardDescription>
              </div>
              <Badge variant={isSuperAdmin ? "accent" : "outline"}>
                {isSuperAdmin ? "Super Admin Authority" : "Read-Only (Super Admin Only)"}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="pt-6">
            <form onSubmit={handleSaveSettings} className="flex flex-col gap-5">
              <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border p-4">
                <div>
                  <p className="text-sm font-bold">Maintenance Mode</p>
                  <p className="text-xs text-muted-foreground">
                    Blocks non-admin users from signing in or using the platform during updates.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={maintenanceMode}
                  disabled={!isSuperAdmin}
                  onChange={(e) => setMaintenanceMode(e.target.checked)}
                  className="h-5 w-5 accent-[hsl(var(--primary))]"
                />
              </label>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="maintenance-msg" className="text-sm font-semibold">
                  Maintenance Banner Message
                </label>
                <Textarea
                  id="maintenance-msg"
                  value={maintenanceMessage}
                  disabled={!isSuperAdmin}
                  onChange={(e) => setMaintenanceMessage(e.target.value)}
                  rows={2}
                />
              </div>

              <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border p-4">
                <div>
                  <p className="text-sm font-bold">Allow New User Registrations</p>
                  <p className="text-xs text-muted-foreground">
                    When disabled, new sign-ups are blocked platform-wide.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={registrationEnabled}
                  disabled={!isSuperAdmin}
                  onChange={(e) => setRegistrationEnabled(e.target.checked)}
                  className="h-5 w-5 accent-[hsl(var(--primary))]"
                />
              </label>

              <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border p-4">
                <div>
                  <p className="text-sm font-bold">Require Super Admin Approval for Sign-Ups</p>
                  <p className="text-xs text-muted-foreground">
                    Hold new registrations in Pending state until approved in the Approval Queue.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={requireApproval}
                  disabled={!isSuperAdmin}
                  onChange={(e) => setRequireApproval(e.target.checked)}
                  className="h-5 w-5 accent-[hsl(var(--primary))]"
                />
              </label>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
                <p className="text-xs text-muted-foreground">
                  Last updated {new Date(settings.updatedAt).toLocaleString()} by{" "}
                  <span className="font-semibold text-foreground">{settings.updatedBy}</span>
                </p>
                <Button
                  type="submit"
                  disabled={busy || !isSuperAdmin}
                  className="rounded-xl"
                >
                  Save System Settings
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}

      {/* TAB 4: ACTIVITY LOG */}
      {tab === "audit" ? (
        <Card className="overflow-hidden">
          <CardHeader className="flex flex-row items-center justify-between border-b">
            <CardTitle>Activity Log</CardTitle>
            <Badge variant="secondary" className="font-mono">
              {auditLogs.length} events
            </Badge>
          </CardHeader>
          <CardContent className="p-0">
            {auditLogs.length === 0 ? (
              <p className="p-8 text-center text-sm text-muted-foreground">
                No administrative events recorded yet.
              </p>
            ) : (
              <div className="divide-y">
                {auditLogs.map((log) => (
                  <div
                    key={log.id}
                    className="flex flex-col justify-between gap-2 p-4 sm:flex-row sm:items-center sm:px-6"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="outline" className="font-mono text-[11px]">
                          {log.action}
                        </Badge>
                        <span className="text-xs font-semibold text-foreground">
                          {log.actorEmail}
                        </span>
                        <span className="text-[11px] text-muted-foreground">
                          ({ROLE_LABELS[log.actorRole]})
                        </span>
                      </div>
                      <p className="mt-1 break-words text-xs text-muted-foreground [overflow-wrap:anywhere]">{log.details}</p>
                    </div>
                    <span className="shrink-0 font-mono text-[11px] text-muted-foreground">
                      {new Date(log.timestamp).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      ) : null}

      {/* Edit User Details & Password Modal */}
      {editingUser ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/35 p-0 backdrop-blur-sm sm:items-center sm:p-4"
          onClick={() => setEditingUser(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
            className="sq-drawer-in max-h-[88dvh] w-full max-w-md overflow-y-auto overscroll-contain rounded-t-2xl border bg-card p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-elevated sm:rounded-2xl sm:pb-5"
          >
            <div
              aria-hidden="true"
              className="mx-auto mb-3 h-1 w-10 rounded-full bg-border sm:hidden"
            />
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="text-lg font-bold">Edit User &amp; Security</h3>
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="rounded-lg p-1 text-muted-foreground hover:bg-muted"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const ok = await runUserAction(
                  {
                    action: "update_details",
                    userId: editingUser.id,
                    displayName: editName,
                    email: editEmail,
                    campusName: editCampus || null,
                    bio: editBio || null,
                  },
                  `Updated details for ${editName}.`,
                );
                if (!ok) return;

                if (newPassword.trim().length > 0) {
                  const pwOk = await runUserAction(
                    {
                      action: "force_reset_password",
                      userId: editingUser.id,
                      newPassword: newPassword.trim(),
                    },
                    `Updated details and reset password for @${editingUser.username}.`,
                  );
                  if (!pwOk) return;
                }
                setEditingUser(null);
              }}
              className="mt-4 flex flex-col gap-3"
            >
              <div className="flex flex-col gap-1">
                <label className="text-xs font-semibold">Full Name</label>
                <Input value={editName} onChange={(e) => setEditName(e.target.value)} required />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-xs font-semibold">Email</label>
                <Input
                  type="email"
                  value={editEmail}
                  onChange={(e) => setEditEmail(e.target.value)}
                  required
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-xs font-semibold">Campus / Organization</label>
                <Input value={editCampus} onChange={(e) => setEditCampus(e.target.value)} />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-xs font-semibold">Bio</label>
                <Textarea value={editBio} onChange={(e) => setEditBio(e.target.value)} rows={2} />
              </div>

              <div className="mt-1 flex flex-col gap-1.5 rounded-xl border bg-muted/30 p-3">
                <div className="flex items-center gap-1.5">
                  <KeyRound className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                  <label htmlFor="edit-force-pw" className="text-xs font-bold">
                    Reset Password (optional)
                  </label>
                </div>
                <p className="text-[11px] text-muted-foreground">
                  Leave blank to keep the current password, or enter at least 8 characters.
                </p>
                <div className="flex gap-2">
                  <Input
                    id="edit-force-pw"
                    type="text"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    minLength={newPassword.length > 0 ? 8 : undefined}
                    placeholder="New password (optional)"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    onClick={generateStrongPassword}
                    className="shrink-0 rounded-xl text-xs"
                  >
                    Generate
                  </Button>
                </div>
              </div>

              <div className="mt-2 flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setEditingUser(null)}
                  className="rounded-xl"
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={busy} className="rounded-xl">
                  Save Changes
                </Button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* Suspend Account Reason Modal */}
      {suspendTarget ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/35 p-0 backdrop-blur-sm sm:items-center sm:p-4"
          onClick={() => setSuspendTarget(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
            className="sq-drawer-in max-h-[88dvh] w-full max-w-md overflow-y-auto overscroll-contain rounded-t-2xl border bg-card p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-elevated sm:rounded-2xl sm:pb-5"
          >
            <div
              aria-hidden="true"
              className="mx-auto mb-3 h-1 w-10 rounded-full bg-border sm:hidden"
            />
            <div className="flex items-center justify-between border-b pb-3">
              <div className="flex items-center gap-2">
                <Ban className="h-5 w-5 text-amber-600" aria-hidden="true" />
                <h3 className="text-lg font-bold">Suspend Account</h3>
              </div>
              <button
                type="button"
                onClick={() => setSuspendTarget(null)}
                className="rounded-lg p-1 text-muted-foreground hover:bg-muted"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const ok = await runUserAction(
                  {
                    action: "toggle_suspend",
                    userId: suspendTarget.id,
                    isSuspended: true,
                    reason: suspendReason,
                  },
                  `Suspended @${suspendTarget.username}: ${suspendReason}`,
                );
                if (ok) setSuspendTarget(null);
              }}
              className="mt-4 flex flex-col gap-3"
            >
              <p className="text-xs text-muted-foreground">
                Provide a clear reason for suspending{" "}
                <span className="font-bold text-foreground">
                  {suspendTarget.displayName} (@{suspendTarget.username})
                </span>
                . This is saved to Activity Log and shown if they try to sign in.
              </p>
              <div className="flex flex-wrap gap-1.5">
                {[
                  "Fraud / scam attempt",
                  "Repeated no-shows",
                  "Harassment / abuse",
                  "Fake campus details",
                ].map((preset) => {
                  const selected = !suspendOther && suspendReason === preset;
                  return (
                    <button
                      key={preset}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => {
                        setSuspendOther(false);
                        setSuspendReason(preset);
                      }}
                      className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                        selected
                          ? "border-amber-700 bg-amber-600 font-semibold text-white shadow-sm"
                          : "bg-muted/50 text-foreground hover:bg-muted"
                      }`}
                    >
                      {preset}
                    </button>
                  );
                })}
                <button
                  type="button"
                  aria-pressed={suspendOther}
                  onClick={() => {
                    setSuspendOther(true);
                    setSuspendReason("");
                    document.getElementById("suspend-reason")?.focus();
                  }}
                  className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                    suspendOther
                      ? "border-amber-700 bg-amber-600 text-white shadow-sm"
                      : "border-primary/30 bg-primary/10 text-primary hover:bg-primary/15"
                  }`}
                >
                  Others
                </button>
              </div>
              <div className="flex flex-col gap-1">
                <label htmlFor="suspend-reason" className="text-xs font-semibold">
                  Suspension Reason *
                </label>
                <Textarea
                  id="suspend-reason"
                  value={suspendReason}
                  onChange={(e) => setSuspendReason(e.target.value)}
                  minLength={3}
                  required
                  rows={3}
                  placeholder="Explain why this account is being suspended..."
                />
              </div>
              <div className="mt-2 flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setSuspendTarget(null)}
                  className="rounded-xl"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={busy || suspendReason.trim().length < 3}
                  className="rounded-xl bg-amber-600 text-white hover:bg-amber-700"
                >
                  Confirm Suspend
                </Button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* Remove Account Reason Modal */}
      {removeTarget ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/35 p-0 backdrop-blur-sm sm:items-center sm:p-4"
          onClick={() => setRemoveTarget(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
            className="sq-drawer-in max-h-[88dvh] w-full max-w-md overflow-y-auto overscroll-contain rounded-t-2xl border bg-card p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-elevated sm:rounded-2xl sm:pb-5"
          >
            <div
              aria-hidden="true"
              className="mx-auto mb-3 h-1 w-10 rounded-full bg-border sm:hidden"
            />
            <div className="flex items-center justify-between border-b pb-3">
              <div className="flex items-center gap-2">
                <Trash2 className="h-5 w-5 text-destructive" aria-hidden="true" />
                <h3 className="text-lg font-bold text-destructive">Remove Account</h3>
              </div>
              <button
                type="button"
                onClick={() => setRemoveTarget(null)}
                className="rounded-lg p-1 text-muted-foreground hover:bg-muted"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const ok = await runUserAction(
                  {
                    action: "remove_user",
                    userId: removeTarget.id,
                    reason: removeReason,
                  },
                  `Removed account @${removeTarget.username}: ${removeReason}`,
                );
                if (ok) setRemoveTarget(null);
              }}
              className="mt-4 flex flex-col gap-3"
            >
              <p className="text-xs text-muted-foreground">
                Permanently remove{" "}
                <span className="font-bold text-foreground">
                  {removeTarget.displayName} (@{removeTarget.username})
                </span>{" "}
                from the platform. Enter the reason for removal.
              </p>
              <div className="flex flex-wrap gap-1.5">
                {[
                  "Confirmed scammer / fraud",
                  "Duplicate / spam account",
                  "User requested deletion",
                  "Severe policy violation",
                ].map((preset) => {
                  const selected = !removeOther && removeReason === preset;
                  return (
                    <button
                      key={preset}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => {
                        setRemoveOther(false);
                        setRemoveReason(preset);
                      }}
                      className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                        selected
                          ? "border-destructive bg-destructive font-semibold text-destructive-foreground shadow-sm"
                          : "bg-muted/50 text-foreground hover:bg-muted"
                      }`}
                    >
                      {preset}
                    </button>
                  );
                })}
                <button
                  type="button"
                  aria-pressed={removeOther}
                  onClick={() => {
                    setRemoveOther(true);
                    setRemoveReason("");
                    document.getElementById("remove-reason")?.focus();
                  }}
                  className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                    removeOther
                      ? "border-destructive bg-destructive text-destructive-foreground shadow-sm"
                      : "border-destructive/30 bg-destructive/10 text-destructive hover:bg-destructive/15"
                  }`}
                >
                  Others
                </button>
              </div>
              <div className="flex flex-col gap-1">
                <label htmlFor="remove-reason" className="text-xs font-semibold">
                  Removal Reason *
                </label>
                <Textarea
                  id="remove-reason"
                  value={removeReason}
                  onChange={(e) => setRemoveReason(e.target.value)}
                  minLength={3}
                  required
                  rows={3}
                  placeholder="Explain why this account is being permanently removed..."
                />
              </div>
              <div className="mt-2 flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setRemoveTarget(null)}
                  className="rounded-xl"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="destructive"
                  disabled={busy || removeReason.trim().length < 3}
                  className="rounded-xl"
                >
                  Permanently Remove
                </Button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
