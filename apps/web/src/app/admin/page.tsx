import type { Metadata } from "next";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { getAdminActorFromSupabase, getCurrentSession } from "@/lib/supabase/server";
import { isAdminRole } from "@/lib/demo-auth";
import { getAuditLogsAsync, getSystemSettingsAsync } from "@/lib/admin-store";
import { listAllDemoAccounts } from "@/lib/demo-store";
import { isSupabaseConfigured } from "@/lib/supabase/client";
import { listSupabaseAdminUsers } from "@/lib/supabase/admin-users";
import { AdminDashboardClient } from "@/components/admin-dashboard-client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Super Admin Console | SideQuest",
};

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const session = await getCurrentSession();
  const actor = session.demoUser ?? (await getAdminActorFromSupabase());

  if (!actor || !isAdminRole(actor.role)) {
    return (
      <div className="mx-auto max-w-xl py-10">
        <Card className="p-8 text-center">
          <p className="font-mono text-xs font-bold uppercase tracking-wider text-destructive">
            403 • Access Restricted
          </p>
          <h1 className="mt-2 text-2xl font-bold">Administrator Access Required</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Only Super Admins and Admins can access user approvals, role management, system
            settings, and audit logs.
          </p>
          <div className="mt-5 flex justify-center gap-2">
            <Link href="/auth/login">
              <Button className="rounded-xl">Sign In as Admin</Button>
            </Link>
            <Link href="/">
              <Button variant="outline" className="rounded-xl">
                Back to Home
              </Button>
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-5">
        <div>
          <div className="flex items-center gap-2">
            <Badge variant="accent" className="gap-1 px-2.5 py-0.5">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              {actor.role === "super_admin" ? "Super Admin" : "Admin"}
            </Badge>
            <span className="font-mono text-xs text-muted-foreground">RBAC Active</span>
          </div>
          <h1 className="mt-2 text-3xl font-bold tracking-tight">
            {actor.role === "super_admin" ? "Super Admin Control Center" : "Admin Console"}
          </h1>
          <p className="text-sm text-muted-foreground">
            {actor.role === "super_admin"
              ? "Approve new registrations, manage user roles & passwords, configure Maintenance Mode, and inspect real-time audit logs."
              : "Approve new registrations, support users, and review audit logs."}
          </p>
        </div>
      </div>

      <AdminDashboardClient
        actor={actor}
        initialUsers={
          isSupabaseConfigured() ? await listSupabaseAdminUsers() : listAllDemoAccounts()
        }
        initialSettings={await getSystemSettingsAsync()}
        initialAuditLogs={await getAuditLogsAsync(100)}
      />
    </div>
  );
}
