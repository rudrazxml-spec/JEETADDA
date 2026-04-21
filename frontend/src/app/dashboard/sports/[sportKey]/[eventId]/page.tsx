"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useParams } from "next/navigation";
import { RefreshCw } from "lucide-react";
import { useAuthStore } from "@/store/auth-store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { sports } from "@/lib/api";
import { useBetSlipStore } from "@/store/bet-slip-store";

interface Outcome {
  name: string;
  price: number;
  point?: number;
}

interface Market {
  key: string;
  title: string;
  outcomes: Outcome[];
}

interface MarketSection {
  id: string;
  label: string;
  markets: Market[];
}

interface MarketSource {
  key: string;
  title: string;
  sections: MarketSection[];
}

interface EventWithOdds {
  id: string;
  sport_key: string;
  commence_time: string;
  home_team: string;
  away_team: string;
  market_sources?: MarketSource[];
}

interface SelectedPick {
  id: string;
  market_key: string;
  market_title: string;
  outcome_name: string;
  odds: number;
  point?: number;
}

const TAB_ORDER = ["main", "overs", "innings", "specials"];

export default function EventDetailPage() {
  const router = useRouter();
  const params = useParams();
  const sportKey = params.sportKey as string;
  const eventId = params.eventId as string;
  const { isAuthenticated } = useAuthStore();
  const addPick = useBetSlipStore((s) => s.addPick);

  const [event, setEvent] = useState<EventWithOdds | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [sourceKey, setSourceKey] = useState("best");
  const [tab, setTab] = useState("main");
  const [amount, setAmount] = useState("100");
  const [currency, setCurrency] = useState("INR");
  const [selected, setSelected] = useState<Record<string, SelectedPick>>({});
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!isAuthenticated) {
      router.replace("/sign-in");
      return;
    }
    if (!sportKey || !eventId) return;

    let cancelled = false;
    const load = async (silent = false) => {
      if (!silent) setLoading(true);
      else setRefreshing(true);
      const res = await sports.getEventOdds(sportKey, eventId);
      const data = await res.json();
      if (cancelled) return;
      if (!res.ok) {
        setError(data.detail || "Failed to load event");
        setEvent(null);
      } else {
        setEvent(data.event || null);
        setError("");
      }
      setLoading(false);
      setRefreshing(false);
    };

    void load();
    const timer = setInterval(() => void load(true), 30_000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [isAuthenticated, router, sportKey, eventId]);

  const sources = useMemo(() => event?.market_sources || [], [event]);

  const activeSource = useMemo(() => {
    if (!sources.length) return null;
    return sources.find((s) => s.key === sourceKey) || sources[0];
  }, [sources, sourceKey]);

  const availableTabs = useMemo(() => {
    if (!activeSource) return [] as MarketSection[];
    const byId = new Map(activeSource.sections.map((s) => [s.id, s]));
    return TAB_ORDER.map((id) => byId.get(id)).filter(
      (section): section is MarketSection => !!section && section.markets.length > 0
    );
  }, [activeSource]);

  const activeTab = useMemo(() => {
    if (!availableTabs.length) return "main";
    const exists = availableTabs.some((section) => section.id === tab);
    return exists ? tab : availableTabs[0].id;
  }, [availableTabs, tab]);

  const filteredMarkets = useMemo(() => {
    let markets: Market[] = [];

    if (activeTab === "main") {
      const mainSection = availableTabs.find((s) => s.id === "main");
      const sameGameMultiSection = availableTabs.find((s) => s.id === "same_game_multi");
      const merged = [...(mainSection?.markets || []), ...(sameGameMultiSection?.markets || [])];

      const seen = new Set<string>();
      markets = merged.filter((market) => {
        const key = `${market.key}|${market.title}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
    } else {
      const section = availableTabs.find((s) => s.id === activeTab);
      markets = section?.markets || [];
    }

    return markets;
  }, [availableTabs, activeTab]);

  const totalOdds = useMemo(() => {
    const picks = Object.values(selected);
    if (!picks.length) return 0;
    return picks.reduce((acc, pick) => acc * pick.odds, 1);
  }, [selected]);

  const potentialPayout = useMemo(() => {
    const betAmount = parseFloat(amount);
    if (!betAmount || betAmount <= 0 || totalOdds <= 0) return null;
    return (betAmount * totalOdds * 0.95).toFixed(2);
  }, [amount, totalOdds]);

  function togglePick(market: Market, outcome: Outcome) {
    const key = `${sourceKey}|${market.key}|${outcome.name}|${outcome.point ?? ""}`;
    setSelected((prev) => {
      const next = { ...prev };
      if (next[key]) {
        delete next[key];
      } else {
        next[key] = {
          id: key,
          market_key: market.key,
          market_title: market.title,
          outcome_name: outcome.name,
          odds: outcome.price,
          point: outcome.point,
        };
      }
      return next;
    });
  }

  function clearAll() {
    setSelected({});
  }

  function addAllToSlip() {
    if (!event) return;
    const picks = Object.values(selected);
    const betAmount = parseFloat(amount);
    if (!picks.length || !betAmount || betAmount <= 0) {
      setMessage("Select outcomes and enter a valid amount first.");
      return;
    }
    for (const pick of picks) {
      addPick({
        event_id: eventId,
        sport_key: sportKey,
        market_key: pick.market_key,
        outcome_name: pick.outcome_name,
        odds: pick.odds,
        point: pick.point,
        home_team: event.home_team,
        away_team: event.away_team,
        amount: betAmount,
        currency,
      });
    }
    setMessage(`${picks.length} selections added to bet slip.`);
  }

  if (!isAuthenticated || loading) {
    return (
      <div className="flex min-h-[calc(100vh-7rem)] items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  if (!event) {
    return (
      <div className="w-full px-4 py-8 md:px-6 lg:px-10 xl:px-12">
        <Card>
          <CardHeader>
            <CardTitle>{error || "Event not found"}</CardTitle>
          </CardHeader>
        </Card>
      </div>
    );
  }

  return (
    <div className="w-full px-4 py-6 md:px-6 lg:px-10 xl:px-12">
      <div className="mb-4 flex items-center gap-2">
        <Link href={`/dashboard/sports/${sportKey}`}>
          <Button variant="ghost" size="sm">Back</Button>
        </Link>
        <Button
          variant="ghost"
          size="icon"
          onClick={() => window.location.reload()}
          title="Refresh"
          disabled={refreshing}
        >
          <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
        </Button>
      </div>

      <Card className="mb-4 border-slate-700/60 bg-linear-to-br from-slate-900 to-slate-900/70 text-slate-100 shadow-[0_10px_30px_rgba(0,0,0,0.35)]">
        <CardContent className="p-4">
          <p className="text-xs text-slate-300">
            {new Date(event.commence_time).toLocaleString()} / {event.sport_key.replace(/_/g, " ")}
          </p>
          <p className="mt-2 text-xl font-semibold">{event.home_team}</p>
          <p className="mt-1 text-xl font-semibold">{event.away_team}</p>
        </CardContent>
      </Card>

      <div className="mb-3 flex gap-2 overflow-x-auto pb-1">
        {sources.map((source) => (
          <button
            key={source.key}
            onClick={() => setSourceKey(source.key)}
            className={`rounded-full px-3 py-1.5 text-sm font-medium whitespace-nowrap ${
              source.key === (activeSource?.key || "")
                ? "bg-primary text-primary-foreground"
                : "bg-muted text-muted-foreground"
            }`}
          >
            {source.title}
          </button>
        ))}
      </div>

      <div className="mb-3 flex gap-2 overflow-x-auto rounded-full border border-slate-700/70 bg-slate-900 p-1.5">
        {availableTabs.map((section) => (
          <button
            key={section.id}
            onClick={() => setTab(section.id)}
            className={`rounded-full px-4 py-2 text-sm whitespace-nowrap ${
              activeTab === section.id
                ? "bg-slate-700 text-white"
                : "text-slate-300 hover:bg-slate-800"
            }`}
          >
            {section.label}
          </button>
        ))}
      </div>

      <Card className="mb-4 border-border/70 bg-card/80">
        <CardContent className="flex flex-wrap items-center gap-2 p-3">
          <div className="mr-auto">
            <p className="text-sm font-semibold">Total Odds: {totalOdds > 0 ? totalOdds.toFixed(2) : "-"}</p>
            {potentialPayout && <p className="text-xs text-muted-foreground">Potential payout: {potentialPayout} {currency}</p>}
          </div>
          <Input
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            type="number"
            min="0.01"
            step="any"
            className="h-9 w-28"
            placeholder="Amount"
          />
          <select
            value={currency}
            onChange={(e) => setCurrency(e.target.value)}
            className="h-9 rounded-md border border-input bg-background px-2 text-sm"
          >
            <option value="INR">INR</option>
            <option value="USDT">USDT</option>
            <option value="BTC">BTC</option>
            <option value="ETH">ETH</option>
          </select>
          <Button variant="outline" onClick={clearAll}>Clear All</Button>
          <Button onClick={addAllToSlip}>Add Bet</Button>
        </CardContent>
      </Card>

      {message && <p className="mb-4 text-sm text-primary">{message}</p>}
      {error && <p className="mb-4 text-sm text-destructive">{error}</p>}

      <div className="grid grid-cols-1 gap-4 2xl:grid-cols-2">
        {filteredMarkets.map((market) => (
          <Card key={market.key} className="overflow-hidden border-slate-700/70 bg-slate-900/70 text-slate-100">
            <CardHeader className="py-3">
              <CardTitle className="text-lg">{market.title}</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-2 pb-4 sm:grid-cols-2 md:grid-cols-3">
              {market.outcomes.map((outcome, outcomeIndex) => {
                const key = `${sourceKey}|${market.key}|${outcome.name}|${outcome.point ?? ""}`;
                const active = !!selected[key];
                const isBlue = outcomeIndex % 2 === 0;
                return (
                  <button
                    key={key}
                    onClick={() => togglePick(market, outcome)}
                    className={`rounded-lg px-3 py-2 text-left transition-colors ${
                      active
                        ? isBlue
                          ? "bg-blue-600 text-white"
                          : "bg-red-600 text-white"
                        : isBlue
                          ? "bg-blue-950/60 text-blue-100 hover:bg-blue-900/70"
                          : "bg-red-950/60 text-red-100 hover:bg-red-900/70"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <span className="min-w-0 flex-1 whitespace-normal wrap-break-word text-sm font-medium leading-snug">
                        {outcome.name}
                        {outcome.point != null ? ` (${outcome.point})` : ""}
                      </span>
                      <span
                        className={`shrink-0 whitespace-nowrap text-base font-bold ${
                          active
                            ? "text-white"
                            : isBlue
                              ? "text-blue-300"
                              : "text-red-300"
                        }`}
                      >
                        {outcome.price.toFixed(2)}
                      </span>
                    </div>
                  </button>
                );
              })}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
