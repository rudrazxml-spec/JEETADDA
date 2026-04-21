"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { useAuthStore } from "@/store/auth-store";
import { wallets } from "@/lib/api";
import {
  ChevronRight,
  Trophy,
  Dice5,
  Mail,
  Users,
  MessageSquareText,
  Star,
  History,
  Flame,
  SquareStack,
  Headset,
} from "lucide-react";

type BalanceItem = {
  currency: string;
  balance_display: string;
};

type TransactionItem = {
  id: number;
  type: string;
  amount: string;
  currency: string;
  created_at: string;
};

const sportsBanners = [
  {
    src: "/banners/ipl-coming-soon.svg",
    href: "/dashboard/sports/cricket_ipl",
    cta: "Book IPL Bet",
    alt: "IPL betting banner",
  },
  {
    src: "/banners/cricket-frenzy.svg",
    href: "/dashboard/sports",
    cta: "Open Cricket",
    alt: "Cricket betting banner",
  },
  {
    src: "/banners/football-night.svg",
    href: "/dashboard/sports",
    cta: "Open Football",
    alt: "Football betting banner",
  },
  {
    src: "/banners/kabaddi-cup.svg",
    href: "/dashboard/sports",
    cta: "Open Kabaddi",
    alt: "Kabaddi betting banner",
  },
  {
    src: "/banners/multi-sport-weekend.svg",
    href: "/dashboard/sports",
    cta: "Browse Sports",
    alt: "Multi-sport betting banner",
  },
];

const casinoBanners = [
  {
    src: "/banners/casino-crash.svg",
    title: "Crash Arena",
    subtitle: "High-speed multiplier rounds with instant cashout.",
    href: "/dashboard/games/crash",
    cta: "Play Crash",
  },
  {
    src: "/banners/casino-mines.svg",
    title: "Mines Master",
    subtitle: "Choose your path and cash out before the mine.",
    href: "/dashboard/games/mines",
    cta: "Play Mines",
  },
  {
    src: "/banners/casino-dice.svg",
    title: "Dice Duel",
    subtitle: "Set your target and roll for precision wins.",
    href: "/dashboard/games/dice",
    cta: "Play Dice",
  },
  {
    src: "/banners/casino-plinko.svg",
    title: "Plinko Drops",
    subtitle: "Low, medium, high risk boards with live drops.",
    href: "/dashboard/games/plinko",
    cta: "Play Plinko",
  },
];

export default function Home() {
  const router = useRouter();
  const { isAuthenticated, user } = useAuthStore();
  const [balances, setBalances] = useState<BalanceItem[]>([]);
  const [recentTransactions, setRecentTransactions] = useState<TransactionItem[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isAuthenticated) return;

    const loadHomeData = async () => {
      setLoading(true);
      try {
        const [balancesRes, txRes] = await Promise.all([
          wallets.getBalances(),
          wallets.getTransactions({ page_size: "5" }),
        ]);

        if (balancesRes.ok) {
          const balanceData = await balancesRes.json();
          setBalances(balanceData.balances || []);
        }

        if (txRes.ok) {
          const txData = await txRes.json();
          setRecentTransactions(txData.results || []);
        }
      } finally {
        setLoading(false);
      }
    };

    void loadHomeData();
  }, [isAuthenticated]);

  const totalBalanceLabel = useMemo(() => {
    if (!balances.length) return "No balance yet";
    return balances.map((b) => `${b.currency}: ${b.balance_display}`).join("  |  ");
  }, [balances]);

  const sidebarTopLinks = [
    { label: "Favourites", href: "/dashboard/games", icon: Star },
    { label: "Recent", href: "/dashboard/transactions", icon: History },
    { label: "Challenges", href: "/dashboard/vip", icon: Trophy },
  ];

  const sidebarMainLinks = [
    { label: "Sports", href: "/dashboard/sports", icon: Trophy },
    { label: "Casino", href: "/dashboard/games", icon: Dice5 },
    { label: "New Releases", href: "/dashboard/games", icon: Flame },
    { label: "Table Games", href: "/dashboard/games", icon: SquareStack },
    { label: "Live Support", href: "/support", icon: Headset },
    { label: "Contact", href: "/support", icon: Mail },
    { label: "About Team JeetAdda", href: "/about-team", icon: Users },
    { label: "Feedback", href: "/feedback", icon: MessageSquareText },
  ];

  return (
    <div className="relative min-h-[calc(100vh-7rem)] overflow-hidden bg-background px-3 py-4 sm:px-4 md:px-6 lg:px-8 xl:px-10">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_25%_-10%,rgba(34,197,94,0.16),transparent_48%),radial-gradient(circle_at_80%_-20%,rgba(59,130,246,0.1),transparent_42%)]" />

      <div className="relative z-10 grid w-full gap-4 lg:grid-cols-[300px_minmax(0,1fr)] xl:gap-6 2xl:grid-cols-[320px_minmax(0,1fr)]">
        <aside className="overflow-hidden rounded-2xl border border-[#1f3f5c] bg-[#06233a]/95 text-slate-100 lg:sticky lg:top-4 lg:min-h-[calc(100vh-8.5rem)]">
          <div className="border-b border-[#1f3f5c] px-4 py-4">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-300">Casino</p>
          </div>

          <div className="space-y-1 px-2 py-3">
            {sidebarTopLinks.map((item) => (
              <Link
                key={item.label}
                href={item.href}
                className="flex items-center justify-between rounded-lg px-3 py-2 text-[15px] font-semibold text-slate-100 transition hover:bg-[#0d3553]"
              >
                <span className="flex items-center gap-2">
                  <item.icon className="h-4 w-4 text-slate-300" />
                  {item.label}
                </span>
                <ChevronRight className="h-4 w-4 text-slate-400" />
              </Link>
            ))}

            <div className="my-3 border-t border-[#1f3f5c]" />

            {sidebarMainLinks.map((item) => (
              <Link
                key={item.label}
                href={item.href}
                className="flex items-center justify-between rounded-lg px-3 py-2 text-[15px] font-semibold text-slate-100 transition hover:bg-[#0d3553]"
              >
                <span className="flex items-center gap-2">
                  <item.icon className="h-4 w-4 text-slate-300" />
                  {item.label}
                </span>
                <ChevronRight className="h-4 w-4 text-slate-400" />
              </Link>
            ))}
          </div>
        </aside>

        <main className="min-w-0 space-y-4 xl:space-y-5">

          <section className="rounded-2xl border border-border bg-card/80 p-4 sm:p-5">
            <div className="no-scrollbar flex snap-x snap-mandatory gap-4 overflow-x-auto pb-1">
              {sportsBanners.map((banner) => (
                <article
                  key={banner.src}
                  className="min-w-[96%] snap-start rounded-xl border border-border bg-background/60 p-2 sm:min-w-[88%] lg:min-w-[72%] xl:min-w-[64%] 2xl:min-w-[56%]"
                >
                  <div className="relative h-48 w-full overflow-hidden rounded-lg border border-border/70 sm:h-64">
                    <Image
                      src={banner.src}
                      alt={banner.alt}
                      fill
                      className="object-cover"
                      sizes="(max-width: 640px) 96vw, (max-width: 1024px) 88vw, (max-width: 1536px) 72vw, 56vw"
                      priority={banner.src.includes("ipl")}
                    />

                    <div className="pointer-events-none absolute inset-0 bg-linear-to-t from-black/55 via-black/20 to-transparent" />
                    <div className="absolute bottom-3 right-3">
                      <Button size="sm" onClick={() => router.push(banner.href)}>{banner.cta}</Button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </section>

          <section className="rounded-2xl border border-border bg-card/80 p-5 backdrop-blur sm:p-6">
            {isAuthenticated ? (
              <>
                <h1 className="font-display text-4xl sm:text-5xl">Welcome to JeetAdda, {user?.username || "Player"}</h1>
                <p className="mt-2 text-sm text-muted-foreground">
                  This landing page is now your main dashboard with sports fixtures and casino access.
                </p>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-border/70 bg-background/60 p-3">
                    <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">Wallet Snapshot</p>
                    <p className="mt-1 text-sm font-semibold">{totalBalanceLabel}</p>
                  </div>
                  <div className="rounded-xl border border-border/70 bg-background/60 p-3">
                    <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">Recent Activity</p>
                    <p className="mt-1 text-sm font-semibold">{loading ? "Refreshing..." : `${recentTransactions.length} recent transaction(s)`}</p>
                  </div>
                </div>
              </>
            ) : (
              <>
                <h1 className="font-display text-4xl sm:text-5xl">JeetAdda Landing</h1>
                <p className="mt-2 text-sm text-muted-foreground">
                  Browse upcoming fixtures and casino highlights. Sign in or register to start booking your bets.
                </p>
                <div className="mt-4 flex flex-wrap gap-3">
                  <Link href="/sign-in"><Button size="sm">Sign In</Button></Link>
                  <Link href="/join"><Button size="sm" variant="outline">Register</Button></Link>
                </div>
              </>
            )}
          </section>

          <section className="rounded-2xl border border-border bg-card/80 p-4 sm:p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-xl font-bold">Casino Games</h2>
              <Link href="/dashboard/games" className="text-sm font-semibold text-primary hover:underline">
                Open Casino
              </Link>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {casinoBanners.map((banner) => (
                <article
                  key={banner.src}
                  className="rounded-xl border border-border bg-background/60 p-3"
                >
                  <div className="relative h-32 w-full overflow-hidden rounded-lg border border-border/70">
                    <Image
                      src={banner.src}
                      alt={banner.title}
                      fill
                      className="object-cover"
                      sizes="(max-width: 640px) 92vw, (max-width: 1280px) 48vw, 24vw"
                    />
                  </div>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-base font-semibold">{banner.title}</h3>
                      <p className="text-xs text-muted-foreground">{banner.subtitle}</p>
                    </div>
                    <Button size="sm" onClick={() => router.push(banner.href)}>{banner.cta}</Button>
                  </div>
                </article>
              ))}
            </div>
          </section>

          {isAuthenticated && recentTransactions.length > 0 && (
            <section className="rounded-2xl border border-border bg-card/80 p-4 sm:p-5">
              <h2 className="mb-3 text-lg font-semibold">Recent Transactions</h2>
              <div className="grid gap-2">
                {recentTransactions.map((tx) => (
                  <div key={tx.id} className="flex items-center justify-between rounded-lg border border-border/70 bg-background/60 px-3 py-2 text-sm">
                    <span className="font-medium">{tx.type}</span>
                    <span className="text-muted-foreground">{tx.amount} {tx.currency}</span>
                    <span className="text-muted-foreground">{new Date(tx.created_at).toLocaleString()}</span>
                  </div>
                ))}
              </div>
            </section>
          )}
        </main>
      </div>
    </div>
  );
}
