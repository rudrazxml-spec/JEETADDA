"use client";

import { useState, useEffect, useCallback, useRef } from "react";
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
import { useCrashSocket } from "@/hooks/useCrashSocket";

interface BalanceItem {
  currency: string;
  balance: string;
  balance_display: string;
}

interface CrashRound {
  round_id: string;
  server_seed_hash: string;
  status: string;
  crash_point: string | null;
  started_at: string | null;
  crashed_at: string | null;
  created_at: string;
}

const DEMO_START_BALANCE = 10000;

export default function CrashPage() {
  const { isAuthenticated } = useAuthStore();
  const [balances, setBalances] = useState<BalanceItem[]>([]);
  const [rounds, setRounds] = useState<CrashRound[]>([]);
  const [currentRoundId, setCurrentRoundId] = useState<string | null>(null);
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState("USDT");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [activeBet, setActiveBet] = useState<{ id: number; amount: string; currency_code: string } | null>(null);
  const [lastResult, setLastResult] = useState<{ status: string; payout: string | null; amount: string } | null>(null);
  const [mode, setMode] = useState<"demo" | "real">("demo");
  const [demoBalance, setDemoBalance] = useState<number>(DEMO_START_BALANCE);
  const [demoStatus, setDemoStatus] = useState<"betting" | "running" | "crashed">("betting");
  const [demoMultiplier, setDemoMultiplier] = useState(1);
  const [demoCrashPoint, setDemoCrashPoint] = useState<number | null>(null);
  const [demoRoundId, setDemoRoundId] = useState<string | null>(null);

  const crashSocket = useCrashSocket(mode === "real" ? currentRoundId : null);
  const multiplier = mode === "demo" ? demoMultiplier : crashSocket.multiplier;
  const status = mode === "demo" ? demoStatus : crashSocket.status;
  const crashPoint = mode === "demo" ? demoCrashPoint : crashSocket.crashPoint;
  const connected = mode === "demo" ? true : crashSocket.connected;

  const demoStartTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const demoRunIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const demoNextRoundTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const activeBetRef = useRef<{ id: number; amount: string; currency_code: string } | null>(null);

  useEffect(() => {
    activeBetRef.current = activeBet;
  }, [activeBet]);

  const clearDemoTimers = useCallback(() => {
    if (demoStartTimeoutRef.current) clearTimeout(demoStartTimeoutRef.current);
    if (demoRunIntervalRef.current) clearInterval(demoRunIntervalRef.current);
    if (demoNextRoundTimeoutRef.current) clearTimeout(demoNextRoundTimeoutRef.current);
    demoStartTimeoutRef.current = null;
    demoRunIntervalRef.current = null;
    demoNextRoundTimeoutRef.current = null;
  }, []);

  const startDemoRound = useCallback(() => {
    clearDemoTimers();

    const crashAt = Number((1.2 + Math.random() * 6.8).toFixed(2));
    setDemoRoundId(`demo-${Date.now()}`);
    setDemoStatus("betting");
    setDemoMultiplier(1);
    setDemoCrashPoint(null);

    demoStartTimeoutRef.current = setTimeout(() => {
      setDemoStatus("running");
      demoRunIntervalRef.current = setInterval(() => {
        setDemoMultiplier((prev) => {
          const next = Number((prev + 0.04 + prev * 0.015).toFixed(2));
          if (next >= crashAt) {
            if (demoRunIntervalRef.current) {
              clearInterval(demoRunIntervalRef.current);
              demoRunIntervalRef.current = null;
            }

            setDemoStatus("crashed");
            setDemoCrashPoint(crashAt);

            if (activeBetRef.current) {
              setLastResult({
                status: "LOST",
                payout: null,
                amount: activeBetRef.current.amount,
              });
              setActiveBet(null);
            }

            demoNextRoundTimeoutRef.current = setTimeout(() => {
              startDemoRound();
            }, 2200);

            return crashAt;
          }
          return next;
        });
      }, 120);
    }, 1800);
  }, [clearDemoTimers]);

  useEffect(() => {
    if (mode !== "real" || !isAuthenticated) return;

    wallets.getBalances().then(async (res) => {
      if (res.ok) {
        const data = await res.json();
        setBalances(data.balances || []);
      }
    });
  }, [isAuthenticated, mode]);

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

  useEffect(() => {
    if (mode !== "demo") {
      clearDemoTimers();
      return;
    }

    startDemoRound();
    return () => clearDemoTimers();
  }, [clearDemoTimers, mode, startDemoRound]);

  const refetchRounds = useCallback(() => {
    games.getCrashRounds(10).then(async (res) => {
      if (res.ok) {
        const data = await res.json();
        setRounds(data);
        const betting = data.find((r: CrashRound) => r.status === "BETTING");
        if (betting) {
          setCurrentRoundId(betting.round_id);
        }
      }
    });
  }, []);

  useEffect(() => {
    if (mode !== "real" || !isAuthenticated) return;
    refetchRounds();
  }, [isAuthenticated, lastResult, mode, refetchRounds, status]);

  // When round crashes, refetch after a short delay to pick up the new round
  useEffect(() => {
    if (mode !== "real") return;
    if (status === "crashed") {
      const t = setTimeout(refetchRounds, 400);
      return () => clearTimeout(t);
    }
  }, [mode, status, refetchRounds]);

  async function handleBet(e: React.FormEvent) {
    e.preventDefault();
    const amountNum = Number.parseFloat(amount || "0");
    if (!amountNum || amountNum <= 0) {
      setError("Enter a valid amount");
      return;
    }

    if (mode === "demo") {
      if (demoStatus !== "betting") {
        setError("Demo round is not in betting phase");
        return;
      }
      if (amountNum > demoBalance) {
        setError("Insufficient demo balance");
        return;
      }
      setError("");
      setDemoBalance((prev) => Number((prev - amountNum).toFixed(4)));
      setActiveBet({ id: Date.now(), amount: amountNum.toString(), currency_code: "DEMO" });
      return;
    }

    if (!isAuthenticated) {
      setError("Sign in to place a real bet");
      return;
    }

    if (!currentRoundId) {
      setError("No round available for betting");
      return;
    }
    setError("");
    setLoading(true);
    try {
      const res = await games.crashBet(amountNum, currency, currentRoundId);
      const data = await res.json();
      if (!res.ok) {
        setError(data.detail || "Bet failed");
        return;
      }
      setActiveBet({ id: data.id, amount: data.amount, currency_code: data.currency_code });
    } catch {
      setError("Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  async function handleCashout() {
    if (!activeBet) return;

    if (mode === "demo") {
      if (demoStatus !== "running") {
        setError("Can only cash out while multiplier is running");
        return;
      }
      const payout = Number((Number.parseFloat(activeBet.amount) * demoMultiplier).toFixed(8));
      setDemoBalance((prev) => Number((prev + payout).toFixed(4)));
      setLastResult({
        status: "CASHED_OUT",
        payout: payout.toString(),
        amount: activeBet.amount,
      });
      setActiveBet(null);
      return;
    }

    setError("");
    setLoading(true);
    try {
      const res = await games.crashCashout(activeBet.id, multiplier);
      const data = await res.json();
      if (!res.ok) {
        setError(data.detail || "Cashout failed");
        return;
      }
      setLastResult({
        status: data.status,
        payout: data.payout,
        amount: data.amount,
      });
      setActiveBet(null);
    } catch {
      setError("Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (mode !== "real") return;
    if (status === "crashed" && activeBet) {
      setLastResult({
        status: "LOST",
        payout: null,
        amount: activeBet.amount,
      });
      setActiveBet(null);
    }
  }, [mode, status, activeBet]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <div className="mb-6 flex items-center gap-4">
        <Link href="/dashboard/games">
          <Button variant="ghost" size="sm">
            Back
          </Button>
        </Link>
        <h1 className="text-2xl font-bold">Crash</h1>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div>
          <Card className="mb-6">
            <CardHeader>
              <CardTitle>Live multiplier</CardTitle>
              <CardDescription>
                {connected ? "Connected" : "Connecting..."} | Round:{" "}
                {mode === "demo"
                  ? demoRoundId
                    ? demoRoundId.slice(0, 8) + "..."
                    : "—"
                  : currentRoundId
                    ? currentRoundId.slice(0, 8) + "..."
                    : "—"}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex flex-col items-center gap-4">
                <div
                  className={`text-4xl font-bold ${
                    status === "crashed"
                      ? "text-destructive"
                      : status === "running"
                        ? "text-green-600"
                        : "text-muted-foreground"
                  }`}
                >
                  {status === "crashed" && crashPoint
                    ? `${crashPoint.toFixed(2)}x`
                    : `${multiplier.toFixed(2)}x`}
                </div>
                <p className="text-sm text-muted-foreground">
                  {status === "betting" && "Place your bet"}
                  {status === "running" && "Multiplier growing..."}
                  {status === "crashed" && "Crashed!"}
                </p>
              </div>
            </CardContent>
          </Card>

          {!activeBet ? (
            <Card className="mb-6">
              <CardHeader>
                <CardTitle>Place bet</CardTitle>
                <CardDescription>
                  Bet before the round starts. Cash out before it crashes.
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
                      step="0.00000001"
                      placeholder="0.001"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      required
                    />
                  </div>
                  <Button
                    type="submit"
                    disabled={
                      loading ||
                      !amount ||
                      status !== "betting" ||
                      (mode === "real" && !currentRoundId)
                    }
                    className="w-full"
                  >
                    {loading ? "Placing..." : mode === "demo" ? "Place Demo Bet" : "Place Bet"}
                  </Button>
                </CardContent>
              </form>
            </Card>
          ) : (
            <Card className="mb-6">
              <CardHeader>
                <CardTitle>Active bet</CardTitle>
                <CardDescription>
                  {activeBet.amount} {activeBet.currency_code} | Cash out at current
                  multiplier
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Button
                  onClick={handleCashout}
                  disabled={loading || status !== "running"}
                  className="w-full"
                >
                  Cashout at {multiplier.toFixed(2)}x
                </Button>
              </CardContent>
            </Card>
          )}

          {lastResult && (
            <Card className="mb-6">
              <CardHeader>
                <CardTitle>
                  {lastResult.status === "CASHED_OUT" ? "Cashed out!" : "Lost"}
                </CardTitle>
                <CardDescription>
                  {lastResult.status === "CASHED_OUT"
                    ? `Payout: ${lastResult.payout}`
                    : `Lost: ${lastResult.amount}`}
                </CardDescription>
              </CardHeader>
            </Card>
          )}

          {mode === "real" && (
            <div className="mt-6">
              <p className="text-sm text-muted-foreground">Recent rounds</p>
              <div className="mt-2 space-y-1">
                {rounds.slice(0, 5).map((r) => (
                  <div key={r.round_id} className="flex justify-between text-sm">
                    <span>{r.round_id.slice(0, 8)}...</span>
                    <span>{r.status}</span>
                    <span>{r.crash_point ? `${r.crash_point}x` : "—"}</span>
                  </div>
                ))}
              </div>
            </div>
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
