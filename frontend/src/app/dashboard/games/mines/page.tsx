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

interface Bet {
  id: number;
  status: string;
  amount: string;
  currency_code: string;
  payout: string | null;
  outcome: { revealed?: number[]; hit_mine?: number; multiplier?: number } | null;
  metadata: { mine_positions?: number[]; mine_count?: number; revealed?: number[] } | null;
}

type TileState = "hidden" | "gem" | "mine";

const DEMO_START_BALANCE = 10000;

export default function MinesPage() {
  const { isAuthenticated } = useAuthStore();
  const [balances, setBalances] = useState<BalanceItem[]>([]);
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState("USDT");
  const [mineCount, setMineCount] = useState(5);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [bet, setBet] = useState<Bet | null>(null);
  const [tiles, setTiles] = useState<TileState[]>(Array(25).fill("hidden"));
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
  }, [isAuthenticated, mode, bet?.status]);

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

  function randomMinePositions(count: number): number[] {
    const positions = new Set<number>();
    while (positions.size < count) {
      positions.add(Math.floor(Math.random() * 25));
    }
    return Array.from(positions);
  }

  function getDemoMultiplier(revealedCount: number, mines: number): number {
    const multiplier = 1 + revealedCount * ((mines / 25) * 0.6 + 0.08);
    return Number(multiplier.toFixed(4));
  }

  async function handleStart(e: React.FormEvent) {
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
      const positions = randomMinePositions(mineCount);
      setDemoBalance((prev) => Number((prev - amountNum).toFixed(4)));
      setBet({
        id: Date.now(),
        status: "PENDING",
        amount: amountNum.toString(),
        currency_code: "DEMO",
        payout: null,
        outcome: null,
        metadata: {
          mine_positions: positions,
          mine_count: mineCount,
          revealed: [],
        },
      });
      setTiles(Array(25).fill("hidden"));
      return;
    }

    if (!isAuthenticated) {
      setError("Sign in to play with real balance");
      return;
    }

    setLoading(true);
    try {
      const res = await games.minesStart(amountNum, currency, mineCount);
      const data = await res.json();
      if (!res.ok) {
        setError(data.detail || "Failed to start");
        return;
      }
      setBet(data);
      setTiles(Array(25).fill("hidden"));
    } catch {
      setError("Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  async function handleReveal(tileIndex: number) {
    if (!bet || bet.status !== "PENDING") return;

    if (mode === "demo") {
      const revealed = bet.metadata?.revealed || [];
      if (revealed.includes(tileIndex)) return;

      const minePositions = bet.metadata?.mine_positions || [];
      const isMine = minePositions.includes(tileIndex);
      const updatedRevealed = [...revealed, tileIndex];
      const newTiles = [...tiles];
      newTiles[tileIndex] = isMine ? "mine" : "gem";
      setTiles(newTiles);

      if (isMine) {
        setBet({
          ...bet,
          status: "LOST",
          metadata: { ...bet.metadata, revealed: updatedRevealed },
          outcome: {
            hit_mine: tileIndex,
            revealed: updatedRevealed,
            multiplier: getDemoMultiplier(updatedRevealed.length, mineCount),
          },
        });
      } else {
        setBet({
          ...bet,
          metadata: { ...bet.metadata, revealed: updatedRevealed },
          outcome: {
            revealed: updatedRevealed,
            multiplier: getDemoMultiplier(updatedRevealed.length, mineCount),
          },
        });
      }
      return;
    }

    setError("");
    setLoading(true);
    try {
      const res = await games.minesReveal(bet.id, tileIndex);
      const data = await res.json();
      if (!res.ok) {
        setError(data.detail || "Failed to reveal");
        return;
      }
      setBet(data.bet);
      const newTiles = [...tiles];
      newTiles[tileIndex] = data.is_mine ? "mine" : "gem";
      setTiles(newTiles);
      if (data.is_mine) {
        setLoading(false);
        return;
      }
    } catch {
      setError("Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  async function handleCashout() {
    if (!bet || bet.status !== "PENDING") return;

    if (mode === "demo") {
      const revealedCount = bet.metadata?.revealed?.length || 0;
      if (revealedCount <= 0) {
        setError("Reveal at least one tile before cashout");
        return;
      }
      const mult = getDemoMultiplier(revealedCount, mineCount);
      const payout = Number((Number.parseFloat(bet.amount) * mult).toFixed(8));
      setDemoBalance((prev) => Number((prev + payout).toFixed(4)));
      setBet({
        ...bet,
        status: "CASHED_OUT",
        payout: payout.toString(),
        outcome: {
          revealed: bet.metadata?.revealed || [],
          multiplier: mult,
        },
      });
      return;
    }

    setError("");
    setLoading(true);
    try {
      const res = await games.minesCashout(bet.id);
      const data = await res.json();
      if (!res.ok) {
        setError(data.detail || "Failed to cash out");
        return;
      }
      setBet(data);
    } catch {
      setError("Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  function handleNewGame() {
    setBet(null);
    setTiles(Array(25).fill("hidden"));
    setError("");
  }

  const revealedCount = bet?.metadata?.revealed?.length ?? 0;
  const canCashout = bet?.status === "PENDING" && revealedCount > 0;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <div className="mb-6 flex items-center gap-4">
        <Link href="/dashboard/games">
          <Button variant="ghost" size="sm">
            Back
          </Button>
        </Link>
        <h1 className="text-2xl font-bold">Mines</h1>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div>
          {!bet ? (
            <Card className="mb-6">
              <CardHeader>
                <CardTitle>Start a game</CardTitle>
                <CardDescription>
                  5x5 grid with hidden mines. Reveal gems, avoid mines. Cash out
                  anytime for a multiplier based on tiles revealed.
                </CardDescription>
              </CardHeader>
              <form onSubmit={handleStart}>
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
                    <Label htmlFor="mines">Number of mines (1-24)</Label>
                    <Input
                      id="mines"
                      type="number"
                      min="1"
                      max="24"
                      value={Number.isNaN(mineCount) ? "" : mineCount}
                      onChange={(e) => {
                        const v = parseInt(e.target.value, 10);
                        setMineCount(Number.isNaN(v) ? 5 : Math.min(24, Math.max(1, v)));
                      }}
                    />
                  </div>
                  <Button type="submit" disabled={loading || !amount} className="w-full">
                    {loading ? "Starting..." : mode === "demo" ? "Start Demo Game" : "Start Game"}
                  </Button>
                </CardContent>
              </form>
            </Card>
          ) : (
            <>
              <Card className="mb-6">
                <CardHeader>
                  <CardTitle>
                    {bet.status === "PENDING"
                      ? `Revealed: ${revealedCount} | Bet: ${bet.amount} ${bet.currency_code}`
                      : bet.status === "CASHED_OUT"
                        ? `Cashed out! Payout: ${bet.payout} ${bet.currency_code}`
                        : `Hit a mine! Lost ${bet.amount} ${bet.currency_code}`}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-5 gap-2">
                    {Array.from({ length: 25 }, (_, i) => (
                      <button
                        key={i}
                        type="button"
                        disabled={
                          loading ||
                          bet.status !== "PENDING" ||
                          tiles[i] !== "hidden"
                        }
                        onClick={() => handleReveal(i)}
                        className={`flex h-12 w-full items-center justify-center rounded-md border text-lg transition-colors ${
                          tiles[i] === "hidden"
                            ? "border-input bg-muted hover:bg-muted/80"
                            : tiles[i] === "gem"
                              ? "border-green-500/50 bg-green-500/20 text-green-600"
                              : "border-red-500/50 bg-red-500/20 text-red-600"
                        }`}
                      >
                        {tiles[i] === "hidden" ? "?" : tiles[i] === "gem" ? "💎" : "💣"}
                      </button>
                    ))}
                  </div>
                  {bet.status === "PENDING" && (
                    <div className="mt-4 flex gap-2">
                      <Button
                        onClick={handleCashout}
                        disabled={!canCashout || loading}
                        className="flex-1"
                      >
                        Cash Out
                      </Button>
                    </div>
                  )}
                  {(bet.status === "CASHED_OUT" || bet.status === "LOST") && (
                    <Button onClick={handleNewGame} className="mt-4 w-full">
                      New Game
                    </Button>
                  )}
                </CardContent>
              </Card>
              {error && <p className="mb-4 text-sm text-destructive">{error}</p>}
            </>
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
