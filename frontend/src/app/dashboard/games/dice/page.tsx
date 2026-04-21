"use client";

import { useState, useEffect, useMemo } from "react";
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
  outcome: { roll?: number; target?: number; direction?: string; multiplier?: number } | null;
  created_at: string;
}

const DEMO_START_BALANCE = 10000;

export default function DicePage() {
  const { isAuthenticated } = useAuthStore();
  const [balances, setBalances] = useState<BalanceItem[]>([]);
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState("USDT");
  const [direction, setDirection] = useState<"over" | "under">("over");
  const [target, setTarget] = useState("50");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [lastBet, setLastBet] = useState<BetResult | null>(null);
  const [mode, setMode] = useState<"demo" | "real">("demo");
  const [demoBalance, setDemoBalance] = useState<number>(DEMO_START_BALANCE);

  const amountNum = Number.parseFloat(amount || "0");
  const targetNum = Number.parseFloat(target || "0");
  const isValidTarget = targetNum >= 1 && targetNum <= 99;

  const previewMultiplier = useMemo(() => {
    if (!isValidTarget) return 0;
    const base = direction === "over" ? 99 / (100 - targetNum) : 99 / targetNum;
    return Number((base * 0.99).toFixed(4));
  }, [direction, isValidTarget, targetNum]);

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
      localStorage.setItem("jeetadda-demo-balance", demoBalance.toFixed(2));
    } catch {
      // ignore localStorage write issues
    }
  }, [demoBalance]);

  function runDemoBet() {
    if (!amountNum || amountNum <= 0) {
      setError("Enter a valid amount");
      return;
    }
    if (!isValidTarget) {
      setError("Target must be between 1 and 99");
      return;
    }
    if (amountNum > demoBalance) {
      setError("Insufficient demo balance");
      return;
    }

    const roll = Number((Math.random() * 100).toFixed(2));
    const won = direction === "over" ? roll > targetNum : roll < targetNum;
    const payoutAmount = won ? Number((amountNum * previewMultiplier).toFixed(4)) : 0;
    const nextBalance = won
      ? demoBalance - amountNum + payoutAmount
      : demoBalance - amountNum;

    setDemoBalance(Number(nextBalance.toFixed(2)));
    setLastBet({
      id: Date.now(),
      game_type: "DICE",
      currency_code: "DEMO",
      amount: amountNum.toString(),
      status: won ? "WON" : "LOST",
      payout: won ? payoutAmount.toString() : null,
      outcome: {
        roll,
        target: targetNum,
        direction,
        multiplier: previewMultiplier,
      },
      created_at: new Date().toISOString(),
    });
  }

  async function handleBet(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    if (mode === "demo") {
      runDemoBet();
      return;
    }

    if (!isAuthenticated) {
      setError("Sign in to place a real bet");
      return;
    }

    setLoading(true);
    try {
      const res = await games.diceBet(
        amountNum,
        currency,
        direction,
        targetNum
      );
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
        <h1 className="text-2xl font-bold">Dice</h1>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div>
          <Card className="mb-6">
            <CardHeader>
              <CardTitle>Place a bet</CardTitle>
              <CardDescription>
                Choose over or under a target (1-99). Roll 0.00-99.99. Win if your
                prediction is correct.
              </CardDescription>
            </CardHeader>
            <form onSubmit={handleBet}>
              <CardContent className="space-y-4">
                {error && (
                  <p className="text-sm text-destructive">{error}</p>
                )}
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
                  <Label>Direction</Label>
                  <div className="flex gap-4">
                    <label className="flex items-center gap-2">
                      <input
                        type="radio"
                        name="direction"
                        value="over"
                        checked={direction === "over"}
                        onChange={() => setDirection("over")}
                      />
                      Over
                    </label>
                    <label className="flex items-center gap-2">
                      <input
                        type="radio"
                        name="direction"
                        value="under"
                        checked={direction === "under"}
                        onChange={() => setDirection("under")}
                      />
                      Under
                    </label>
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="target">Target (1-99)</Label>
                  <Input
                    id="target"
                    type="number"
                    min="1"
                    max="99"
                    value={target}
                    onChange={(e) => setTarget(e.target.value)}
                    required
                  />
                </div>
                <Button type="submit" disabled={loading || !amount} className="w-full">
                  {loading ? "Rolling..." : mode === "demo" ? "Roll Dice (Demo)" : "Roll Dice"}
                </Button>
              </CardContent>
            </form>
          </Card>

          {lastBet && (
            <Card>
              <CardHeader>
                <CardTitle>
                  {lastBet.status === "WON" ? "You won!" : "You lost"}
                </CardTitle>
                <CardDescription>
                  Roll: {lastBet.outcome?.roll ?? "—"} | Target: {lastBet.outcome?.target ?? "—"} (
                  {lastBet.outcome?.direction ?? "—"})
                </CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-lg">
                  {lastBet.status === "WON"
                    ? `Payout: ${lastBet.payout ?? "—"} ${lastBet.currency_code}`
                    : `Lost: ${lastBet.amount} ${lastBet.currency_code}`}
                </p>
              </CardContent>
            </Card>
          )}
        </div>

        <aside className="h-fit rounded-xl border border-border bg-card p-4 lg:sticky lg:top-20">
          <h2 className="text-lg font-semibold">Play Mode</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Use free demo money or switch to real wallet play.
          </p>

          <div className="mt-3 grid grid-cols-2 gap-2">
            <Button
              type="button"
              variant={mode === "demo" ? "default" : "outline"}
              onClick={() => setMode("demo")}
            >
              Demo
            </Button>
            <Button
              type="button"
              variant={mode === "real" ? "default" : "outline"}
              onClick={() => setMode("real")}
            >
              Real
            </Button>
          </div>

          <div className="mt-4 rounded-lg border border-border/70 bg-background/60 p-3">
            <p className="text-xs uppercase tracking-[0.14em] text-muted-foreground">
              Demo Balance
            </p>
            <p className="mt-1 text-xl font-bold">{demoBalance.toFixed(2)} DEMO</p>
            <Button
              type="button"
              variant="ghost"
              className="mt-2 px-0 text-primary"
              onClick={() => setDemoBalance(DEMO_START_BALANCE)}
            >
              Reset Demo Funds
            </Button>
          </div>

          <div className="mt-4">
            <p className="text-sm font-medium">Quick stake</p>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {[10, 50, 100, 500, 1000, 2500].map((chip) => (
                <Button
                  key={chip}
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setAmount(String(chip))}
                >
                  {chip}
                </Button>
              ))}
            </div>
          </div>

          <div className="mt-4 rounded-lg border border-border/70 bg-background/60 p-3">
            <p className="text-xs uppercase tracking-[0.14em] text-muted-foreground">
              Potential Multiplier
            </p>
            <p className="mt-1 text-lg font-semibold">{previewMultiplier}x</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Direction: {direction.toUpperCase()} | Target: {target || "—"}
            </p>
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
