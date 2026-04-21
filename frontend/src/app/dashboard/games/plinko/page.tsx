"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useAuthStore } from "@/store/auth-store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { wallets, games } from "@/lib/api";

interface BalanceItem {
  currency: string;
  balance: string;
  balance_display: string;
}

interface BetResult {
  id: number;
  game_type: string;
  currency_code: string;
  amount: string;
  status: string;
  payout: string | null;
  outcome: { column?: number; multiplier?: number; risk?: string } | null;
  created_at: string;
}

const DEMO_START_BALANCE = 10000;

function getDemoMultiplier(risk: "low" | "medium" | "high") {
  const tables: Record<"low" | "medium" | "high", number[]> = {
    low: [0.5, 0.8, 1, 1.2, 1.5, 2],
    medium: [0, 0.3, 0.8, 1.2, 2, 5],
    high: [0, 0, 0.2, 0.7, 2, 8, 20],
  };
  const values = tables[risk];
  return values[Math.floor(Math.random() * values.length)];
}

export default function PlinkoPage() {
  const { isAuthenticated } = useAuthStore();
  const [balances, setBalances] = useState<BalanceItem[]>([]);
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState("USDT");
  const [risk, setRisk] = useState<"low" | "medium" | "high">("medium");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [lastBet, setLastBet] = useState<BetResult | null>(null);
  const [mode, setMode] = useState<"demo" | "real">("demo");
  const [demoBalance, setDemoBalance] = useState<number>(DEMO_START_BALANCE);

  useEffect(() => {
    if (mode !== "real" || !isAuthenticated) return;

    wallets.getBalances().then(async (res) => {
      if (res.ok) {
        const data = await res.json();
        setBalances(data.balances || []);
      }
    });
  }, [isAuthenticated, mode, lastBet]);

  useEffect(() => {
    try {
      const stored = localStorage.getItem("jeetadda-demo-balance");
      if (!stored) return;
      const parsed = Number.parseFloat(stored);
      if (Number.isFinite(parsed) && parsed >= 0) {
        setDemoBalance(parsed);
      }
    } catch {
      // ignore localStorage read issues
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem("jeetadda-demo-balance", demoBalance.toFixed(4));
    } catch {
      // ignore localStorage write issues
    }
  }, [demoBalance]);

  async function handleBet(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    const amountNum = Number.parseFloat(amount || "0");
    if (!amountNum || amountNum <= 0) {
      setError("Enter a valid amount");
      return;
    }

    if (mode === "demo") {
      if (amountNum > demoBalance) {
        setError("Insufficient demo balance");
        return;
      }
      const multiplier = getDemoMultiplier(risk);
      const payout = Number((amountNum * multiplier).toFixed(8));
      const nextBalance = demoBalance - amountNum + payout;
      setDemoBalance(Number(nextBalance.toFixed(4)));
      setLastBet({
        id: Date.now(),
        game_type: "PLINKO",
        currency_code: "DEMO",
        amount: amountNum.toString(),
        status: payout > 0 ? "WON" : "LOST",
        payout: payout > 0 ? payout.toString() : null,
        outcome: {
          multiplier,
          risk,
          column: Math.floor(Math.random() * 16),
        },
        created_at: new Date().toISOString(),
      });
      return;
    }

    if (!isAuthenticated) {
      setError("Sign in to place a real bet");
      return;
    }

    setLoading(true);
    try {
      const res = await games.plinkoBet(amountNum, currency, risk);
      const data = await res.json();
      if (!res.ok) {
        setError(data.detail || "Bet failed");
        return;
      }
      setLastBet(data);
    } catch {
      setError("Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <div className="mb-6 flex items-center gap-4">
        <Link href="/dashboard/games">
          <Button variant="ghost" size="sm">
            Back
          </Button>
        </Link>
        <h1 className="text-2xl font-bold">Plinko</h1>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div>
          <Card className="mb-6">
            <CardHeader>
              <CardTitle>Place a bet</CardTitle>
              <CardDescription>
                Drop the ball. Risk level affects the payout table. Low: safer,
                medium: balanced, high: bigger multipliers.
              </CardDescription>
            </CardHeader>
            <form onSubmit={handleBet}>
              <CardContent className="space-y-4">
                {error && <p className="text-sm text-destructive">{error}</p>}
                <div className="space-y-2">
                  <Label>Currency</Label>
                  <select
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                    value={mode === "demo" ? "DEMO" : currency}
                    onChange={(e) => setCurrency(e.target.value)}
                    disabled={mode === "demo"}
                  >
                    {mode === "demo" ? (
                      <option value="DEMO">DEMO</option>
                    ) : (
                      <>
                        <option value="BTC">BTC</option>
                        <option value="ETH">ETH</option>
                        <option value="USDT">USDT</option>
                        <option value="USD">USD</option>
                      </>
                    )}
                  </select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="amount">Amount</Label>
                  <Input
                    id="amount"
                    type="number"
                    min="0"
                    step="any"
                    placeholder="0.001"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label>Risk level</Label>
                  <select
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                    value={risk}
                    onChange={(e) => setRisk(e.target.value as "low" | "medium" | "high")}
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                  </select>
                </div>
                <Button type="submit" disabled={loading || !amount} className="w-full">
                  {loading ? "Dropping..." : mode === "demo" ? "Drop Ball (Demo)" : "Drop Ball"}
                </Button>
              </CardContent>
            </form>
          </Card>

          {lastBet && (
            <Card>
              <CardHeader>
                <CardTitle>
                  {lastBet.status === "WON" && parseFloat(lastBet.payout || "0") > 0
                    ? "You won!"
                    : "Result"}
                </CardTitle>
                <CardDescription>
                  Multiplier: {lastBet.outcome?.multiplier ?? "—"}x | Risk:{" "}
                  {lastBet.outcome?.risk ?? "—"}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-lg">
                  {parseFloat(lastBet.payout || "0") > 0
                    ? `Payout: ${lastBet.payout} ${lastBet.currency_code}`
                    : `Lost: ${lastBet.amount} ${lastBet.currency_code}`}
                </p>
              </CardContent>
            </Card>
          )}
        </div>

        <aside className="h-fit rounded-xl border border-border bg-card p-4 lg:sticky lg:top-20">
          <h2 className="text-lg font-semibold">Play Mode</h2>
          <p className="mt-1 text-sm text-muted-foreground">Use free demo money or your real wallet.</p>

          <div className="mt-3 grid grid-cols-2 gap-2">
            <Button type="button" variant={mode === "demo" ? "default" : "outline"} onClick={() => setMode("demo")}>Demo</Button>
            <Button type="button" variant={mode === "real" ? "default" : "outline"} onClick={() => setMode("real")}>Real</Button>
          </div>

          <div className="mt-4 rounded-lg border border-border/70 bg-background/60 p-3">
            <p className="text-xs uppercase tracking-[0.14em] text-muted-foreground">Demo Balance</p>
            <p className="mt-1 text-xl font-bold">{demoBalance.toFixed(4)} DEMO</p>
            <Button type="button" variant="ghost" className="mt-2 px-0 text-primary" onClick={() => setDemoBalance(DEMO_START_BALANCE)}>
              Reset Demo Funds
            </Button>
          </div>

          <div className="mt-4">
            <p className="text-sm font-medium">Quick stake</p>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {[10, 50, 100, 500, 1000, 2500].map((chip) => (
                <Button key={chip} type="button" variant="outline" size="sm" onClick={() => setAmount(String(chip))}>
                  {chip}
                </Button>
              ))}
            </div>
          </div>

          <div className="mt-4 rounded-lg border border-border/70 bg-background/60 p-3">
            <p className="text-xs uppercase tracking-[0.14em] text-muted-foreground">Risk Preview</p>
            <p className="mt-1 text-sm">Current risk: <span className="font-semibold uppercase">{risk}</span></p>
          </div>

          {mode === "real" && (
            <div className="mt-4 rounded-lg border border-border/70 bg-background/60 p-3">
              <p className="text-xs uppercase tracking-[0.14em] text-muted-foreground">Wallet Balances</p>
              {!isAuthenticated ? (
                <p className="mt-2 text-sm text-muted-foreground">Sign in to use real wallet balance.</p>
              ) : (
                <div className="mt-2 space-y-1 text-sm">
                  {balances.map((b) => (
                    <p key={b.currency}>{b.currency}: {b.balance_display}</p>
                  ))}
                </div>
              )}
            </div>
          )}
        </aside>
      </div>

      {mode === "demo" && (
        <p className="mt-6 text-sm text-muted-foreground">
          Demo mode is simulated locally for practice and does not affect your real wallet.
        </p>
      )}

      {mode === "real" && isAuthenticated && (
        <div className="mt-6">
          <p className="text-sm text-muted-foreground">Balances</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {balances.map((b) => (
              <span key={b.currency} className="text-sm">
                {b.currency}: {b.balance_display}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
