"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useParams } from "next/navigation";
import { useAuthStore } from "@/store/auth-store";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { sports } from "@/lib/api";

interface Event {
  id: string;
  sport_key: string;
  commence_time: string;
  home_team: string;
  away_team: string;
  live_result?: {
    completed: boolean;
    last_update?: string;
    home_team?: string;
    away_team?: string;
    in_play?: boolean;
    scores: Array<{ name: string; score: string }>;
  } | null;
  bookmakers?: Array<{
    key: string;
    title: string;
    markets: Array<{
      key: string;
      outcomes: Array<{ name: string; price: number; point?: number }>;
    }>;
  }>;
}

export default function SportsEventsPage() {
  const router = useRouter();
  const params = useParams();
  const sportKey = params.sportKey as string;
  const { isAuthenticated } = useAuthStore();
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [withOdds, setWithOdds] = useState(false);

  useEffect(() => {
    if (!isAuthenticated) {
      router.replace("/sign-in");
      return;
    }
    if (!sportKey) return;
    const loadInitialEvents = async () => {
      setLoading(true);
      const res = await sports.getEvents(sportKey, {
        includeOdds: withOdds,
        includeScores: true,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.detail || "Failed to load events");
        setEvents([]);
      } else {
        setError("");
        setEvents(data.events || []);
      }
      setLoading(false);
    };

    void loadInitialEvents();
  }, [isAuthenticated, router, sportKey, withOdds]);

  if (!isAuthenticated) {
    return (
      <div className="flex min-h-[calc(100vh-7rem)] items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  const isLive = (commenceTime: string) =>
    new Date(commenceTime) < new Date();

  function scoreText(event: Event): string | null {
    const scores = event.live_result?.scores || [];
    if (scores.length) {
      return scores
        .map((item) => `${item.name}: ${item.score}`)
        .join(" | ");
    }
    if (event.live_result?.in_play) {
      return "Match in progress (live updates pending)";
    }
    return null;
  }

  return (
    <div className="w-full px-4 py-6 md:px-6 lg:px-10 xl:px-12">
      <div className="mb-5 flex items-center gap-4">
        <Link href="/dashboard/sports">
          <Button variant="ghost" size="sm">
            Back
          </Button>
        </Link>
        <h1 className="text-2xl font-bold md:text-3xl">
          {sportKey?.replace(/_/g, " ").toUpperCase()} Events
        </h1>
      </div>

      <div className="mb-4 rounded-xl border border-border/70 bg-card/70 p-3 md:p-4">
        <Button
          variant={withOdds ? "default" : "outline"}
          size="sm"
          onClick={() => setWithOdds(!withOdds)}
          className="min-w-28"
        >
          {withOdds ? "With odds (uses API credits)" : "Load odds"}
        </Button>
      </div>

      {error && <p className="mb-4 text-sm text-destructive">{error}</p>}
      {loading ? (
        <div className="flex justify-center py-12">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        </div>
      ) : events.length === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>No events</CardTitle>
            <CardDescription>
              No upcoming or live events for this sport.
            </CardDescription>
          </CardHeader>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2 2xl:grid-cols-3">
          {events.map((event) => (
            <Card
              key={event.id}
              className="border-border/70 bg-card/85 transition-all hover:border-primary/40 hover:shadow-[0_12px_35px_rgba(0,0,0,0.35)]"
            >
              <CardHeader className="pb-2 space-y-1">
                <CardTitle className="flex items-center gap-2 text-lg">
                  {event.away_team} @ {event.home_team}
                  {isLive(event.commence_time) && (
                    <span className="rounded-full bg-destructive/20 px-2 py-0.5 text-[11px] font-semibold text-destructive">
                      Live
                    </span>
                  )}
                </CardTitle>
                <CardDescription>
                  {new Date(event.commence_time).toLocaleString()}
                </CardDescription>
                {scoreText(event) && (
                  <p className="mt-1 text-xs font-medium text-emerald-600">
                    Live Result: {scoreText(event)}
                  </p>
                )}
                {event.live_result?.completed && (
                  <p className="mt-1 text-xs font-medium text-blue-600">
                    Result: Completed
                  </p>
                )}
              </CardHeader>
              <CardContent className="flex items-center justify-between gap-4">
                <div className="min-w-0 flex-1">
                  {withOdds && event.bookmakers?.[0]?.markets?.[0] && (
                    <div className="flex flex-wrap gap-2 text-sm">
                      {event.bookmakers[0].markets[0].outcomes.map((o) => (
                        <span key={o.name} className="rounded-md border border-border/70 bg-background/60 px-2 py-1 text-xs">
                          {o.name}
                          {o.point != null ? ` (${o.point})` : ""}: {o.price}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                <Link href={`/dashboard/sports/${sportKey}/${event.id}`}>
                  <Button size="sm" className="shrink-0">Bet</Button>
                </Link>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
