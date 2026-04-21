"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/store/auth-store";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { sports } from "@/lib/api";

interface Sport {
  key: string;
  group: string;
  title: string;
  description: string;
  active: boolean;
  has_outrights: boolean;
}

const SPORT_POSTERS: Record<string, string> = {
  cricket_ipl: "/sports-posters/cricket-ipl.jpg",
  cricket_psl: "/sports-posters/cricket-generic.jpg",
  basketball_nba: "/sports-posters/basketball.jpg",
  americanfootball_ncaaf: "/sports-posters/american-football.jpg",
  baseball_mlb: "/sports-posters/baseball.jpg",
  icehockey_nhl: "/sports-posters/hockey.jpg",
  soccer_epl: "/sports-posters/soccer.jpg",
  soccer_uefa_champs_league: "/sports-posters/soccer.jpg",
  mma_mixed_martial_arts: "/sports-posters/boxing.jpg",
  boxing_boxing: "/sports-posters/boxing.jpg",
};

const GROUP_POSTERS: Record<string, string> = {
  cricket: "/sports-posters/cricket-generic.jpg",
  basketball: "/sports-posters/basketball.jpg",
  baseball: "/sports-posters/baseball.jpg",
  'american football': "/sports-posters/american-football.jpg",
  soccer: "/sports-posters/soccer.jpg",
  hockey: "/sports-posters/hockey.jpg",
  boxing: "/sports-posters/boxing.jpg",
  mma: "/sports-posters/boxing.jpg",
  tennis: "/sports-posters/tennis.jpg",
};

const FALLBACK_POSTER =
  "/sports-posters/demo-default.jpg";

function getPosterForSport(sport: Sport): string {
  const byKey = SPORT_POSTERS[sport.key];
  if (byKey) return byKey;
  const groupKey = (sport.group || "").toLowerCase();
  const byGroup = GROUP_POSTERS[groupKey];
  if (byGroup) return byGroup;
  return FALLBACK_POSTER;
}

export default function SportsPage() {
  const router = useRouter();
  const { isAuthenticated } = useAuthStore();
  const [sportsList, setSportsList] = useState<Sport[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isAuthenticated) {
      router.replace("/sign-in");
      return;
    }
    sports.getSports().then(async (res) => {
      const data = await res.json();
      if (!res.ok) {
        setError(data.detail || "Failed to load sports");
        setSportsList([]);
      } else {
        setSportsList(Array.isArray(data) ? data : []);
      }
      setLoading(false);
    });
  }, [isAuthenticated, router]);

  if (!isAuthenticated) {
    return (
      <div className="flex min-h-[calc(100vh-7rem)] items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  const mainSports = sportsList
    .filter(
      (s) =>
        s.active &&
        !s.has_outrights &&
        !s.key.includes("_winner") &&
        !s.key.includes("super_bowl")
    )
    .sort((a, b) => a.title.localeCompare(b.title));

  const cricketSports = mainSports.filter(
    (sport) =>
      sport.key.includes("cricket") ||
      sport.group.toLowerCase().includes("cricket") ||
      sport.title.toLowerCase().includes("cricket") ||
      sport.title.toLowerCase().includes("ipl")
  );

  const nonCricketSports = mainSports.filter(
    (sport) => !cricketSports.some((cricket) => cricket.key === sport.key)
  );

  const groupedSports = nonCricketSports.reduce<Record<string, Sport[]>>((acc, sport) => {
    const key = sport.group?.trim() || "Other";
    if (!acc[key]) acc[key] = [];
    acc[key].push(sport);
    return acc;
  }, {});

  const groupedKeys = Object.keys(groupedSports).sort((a, b) => a.localeCompare(b));

  const renderSportCard = (sport: Sport, featured = false) => {
    const poster = getPosterForSport(sport);
    return (
      <Link key={sport.key} href={`/dashboard/sports/${sport.key}`} className="block">
        <Card
          className={`group overflow-hidden border-border/70 bg-card/80 transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:bg-card hover:shadow-[0_14px_40px_rgba(0,0,0,0.4)] ${
            featured ? "bg-linear-to-br from-card via-card to-primary/5" : ""
          }`}
        >
          <div
            className={`relative border-b border-border/70 ${featured ? "h-36" : "h-28"}`}
            style={{
              backgroundImage: `linear-gradient(180deg, rgba(2,8,23,0.05) 0%, rgba(2,8,23,0.75) 100%), url('${poster}')`,
              backgroundSize: "cover",
              backgroundPosition: "center",
            }}
          />
          <CardHeader className="space-y-1">
            <CardTitle className={`line-clamp-2 font-semibold leading-tight ${featured ? "text-[2rem]" : "text-2xl"}`}>
              {sport.title}
            </CardTitle>
            <CardDescription className="line-clamp-2 text-sm text-muted-foreground/90">
              {sport.description}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="w-full rounded-md border border-primary/30 bg-background/40 px-3 py-2 text-center text-sm font-semibold text-foreground transition-colors group-hover:border-primary group-hover:text-primary">
              View events
            </div>
          </CardContent>
        </Card>
      </Link>
    );
  };

  return (
    <div className="w-full px-4 py-6 md:px-6 lg:px-10 xl:px-12">
      <div className="mb-6 rounded-2xl border border-border/70 bg-linear-to-br from-card via-card to-card/70 p-5 shadow-[0_8px_30px_rgba(0,0,0,0.35)] md:p-6">
        <p className="text-xs uppercase tracking-[0.18em] text-primary/90">Sportsbook</p>
        <h1 className="mt-2 text-3xl font-bold leading-tight md:text-4xl">Live Sports</h1>
        <p className="mt-2 max-w-3xl text-sm text-muted-foreground">
          Browse all active leagues and open any event with live odds and market tabs.
        </p>
      </div>
      {error && (
        <p className="mb-4 text-sm text-destructive">{error}</p>
      )}
      {loading ? (
        <div className="flex justify-center py-12">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        </div>
      ) : mainSports.length === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>No sports available</CardTitle>
            <CardDescription>
              Configure ODDS_API_KEY in backend .env to load sports. Get a free
              key at the-odds-api.com
            </CardDescription>
          </CardHeader>
        </Card>
      ) : (
        <div className="space-y-7">
          {cricketSports.length > 0 && (
            <section>
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-lg font-semibold tracking-wide text-primary">Cricket</h2>
                <p className="text-xs uppercase tracking-[0.14em] text-muted-foreground">Priority Markets</p>
              </div>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 2xl:grid-cols-3">
                {cricketSports.map((sport) => renderSportCard(sport, true))}
              </div>
            </section>
          )}

          {groupedKeys.map((group) => (
            <section key={group}>
              <h3 className="mb-3 text-sm font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                {group}
              </h3>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
                {groupedSports[group].map((sport) => renderSportCard(sport))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
