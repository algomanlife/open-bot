"use client";

/** Authenticated dashboard layout: owner session guard + shell + realtime socket. */
import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { DashboardShell } from "@/components/DashboardShell";
import { useWebSocket } from "@/hooks/useWebSocket";
import { useSession } from "@/lib/session";

export default function DashboardLayout({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { status } = useSession();
  const authenticated = status === "authenticated";
  useWebSocket(authenticated);

  useEffect(() => {
    if (status !== "checking" && status !== "signing" && !authenticated) router.replace("/login");
  }, [status, authenticated, router]);

  if (!authenticated) {
    return <div className="flex min-h-screen items-center justify-center text-sm text-muted">Checking your session…</div>;
  }
  return <DashboardShell>{children}</DashboardShell>;
}
