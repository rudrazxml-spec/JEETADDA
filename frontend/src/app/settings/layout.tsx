"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Shield, Lock } from "lucide-react";
import { PrivateRoute } from "@/components/auth/PrivateRoute";

export default function SettingsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const isKyc = pathname.startsWith("/settings/kyc");
  const isSecurity = pathname.startsWith("/settings/security");

  return (
    <PrivateRoute>
      <div className="flex min-h-[calc(100vh-3.5rem)]">
        <aside className="w-48 shrink-0 border-r border-border bg-card">
          <nav className="flex flex-col gap-1 p-4">
            <Link
              href="/settings/kyc"
              className={`flex items-center gap-2 rounded-lg px-4 py-3 text-sm font-medium transition-colors ${
                isKyc
                  ? "bg-primary/10 text-primary"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              <Shield className="h-4 w-4" />
              KYC
            </Link>
            <Link
              href="/settings/security"
              className={`flex items-center gap-2 rounded-lg px-4 py-3 text-sm font-medium transition-colors ${
                isSecurity
                  ? "bg-primary/10 text-primary"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              <Lock className="h-4 w-4" />
              Security
            </Link>
          </nav>
        </aside>
        <main className="flex-1 overflow-auto">{children}</main>
      </div>
    </PrivateRoute>
  );
}
