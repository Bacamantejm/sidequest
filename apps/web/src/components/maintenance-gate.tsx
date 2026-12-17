"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import { isAdminRole } from "@/lib/demo-auth";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export function MaintenanceGate({
  maintenanceMode,
  maintenanceMessage,
  userRole,
  children,
}: {
  maintenanceMode: boolean;
  maintenanceMessage: string;
  userRole?: string | null;
  children: React.ReactNode;
}) {
  const pathname = usePathname() ?? "/";
  const allowBypass =
    !maintenanceMode ||
    isAdminRole(userRole) ||
    pathname.startsWith("/auth") ||
    pathname.startsWith("/admin");

  if (allowBypass) {
    return <>{children}</>;
  }

  return (
    <div className="mx-auto max-w-lg py-16">
      <Card className="p-8 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-600">
          <ShieldAlert className="h-6 w-6" aria-hidden="true" />
        </div>
        <h1 className="mt-4 text-2xl font-bold tracking-tight">Maintenance Mode</h1>
        <p className="mt-2 text-sm text-muted-foreground">{maintenanceMessage}</p>
        <div className="mt-6 flex justify-center">
          <Link href="/auth/login">
            <Button variant="outline" className="rounded-xl">
              Administrator Sign In
            </Button>
          </Link>
        </div>
      </Card>
    </div>
  );
}
