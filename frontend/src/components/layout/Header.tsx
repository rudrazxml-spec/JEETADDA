"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Trophy, Dice5 } from "lucide-react";
import { useAuthStore } from "@/store/auth-store";
import { Button } from "@/components/ui/button";
import { AuthNavBar } from "./AuthNavBar";

export function Header() {
  const pathname = usePathname();
  const { isAuthenticated } = useAuthStore();

  if (isAuthenticated) {
    return <AuthNavBar />;
  }

  return (
    <header className="sticky top-0 z-50 w-full border-b border-border bg-background/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="font-display text-3xl leading-none text-foreground"
          >
            JeetAdda
          </Link>
          <span className="hidden h-6 w-px bg-border sm:block" />
          <nav className="hidden items-center gap-2 sm:flex">
            <Link href="/dashboard/sports">
              <Button
                variant={pathname?.startsWith("/dashboard/sports") ? "default" : "ghost"}
                size="sm"
                className="gap-2"
              >
                <Trophy className="h-4 w-4" />
                Sports
              </Button>
            </Link>
            <Link href="/dashboard/games">
              <Button
                variant={pathname?.startsWith("/dashboard/games") ? "default" : "ghost"}
                size="sm"
                className="gap-2"
              >
                <Dice5 className="h-4 w-4" />
                Casino
              </Button>
            </Link>
          </nav>
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden items-center gap-1 rounded-full border border-border bg-muted/60 px-3 py-1 text-xs font-semibold text-muted-foreground md:flex">
            <span className="h-2 w-4 rounded-sm bg-[#FF9933]" />
            <span className="h-2 w-4 rounded-sm bg-white" />
            <span className="h-2 w-4 rounded-sm bg-[#138808]" />
            Made in India
          </div>

          <Link href="/sign-in">
            <Button variant="outline" size="sm" className="font-semibold">
              Sign In
            </Button>
          </Link>
          <Link href="/join">
            <Button size="sm" className="font-semibold">
              Register
            </Button>
          </Link>
        </div>
      </div>
    </header>
  );
}
