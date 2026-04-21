"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { useRouter } from "next/navigation";
import { X, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { sports } from "@/lib/api";
import { SITE_SEARCH_ITEMS, type SiteSearchItem } from "@/lib/search-index";

interface SearchPanelProps {
  open: boolean;
  onClose: () => void;
}

interface SearchResult {
  id: string;
  sport_key: string;
  home_team: string;
  away_team: string;
  commence_time: string;
}

type CombinedResult =
  | {
      id: string;
      type: "page";
      title: string;
      subtitle: string;
      href: string;
      score: number;
    }
  | {
      id: string;
      type: "event";
      title: string;
      subtitle: string;
      href: string;
      score: number;
    };

function scorePage(item: SiteSearchItem, normalizedQuery: string): number {
  const words = normalizedQuery.split(/\s+/).filter(Boolean);
  if (!words.length) return 0;

  const haystack = `${item.label} ${item.description} ${item.keywords.join(" ")}`.toLowerCase();
  if (!words.every((w) => haystack.includes(w))) return 0;

  let score = 10;
  if (item.label.toLowerCase().includes(normalizedQuery)) score += 6;
  if (item.href.toLowerCase().includes(normalizedQuery)) score += 4;
  for (const keyword of item.keywords) {
    if (keyword.toLowerCase() === normalizedQuery) {
      score += 5;
      break;
    }
  }
  return score;
}

function scoreEvent(item: SearchResult, normalizedQuery: string): number {
  const title = `${item.home_team} ${item.away_team}`.toLowerCase();
  const sport = item.sport_key.replace(/_/g, " ").toLowerCase();
  const words = normalizedQuery.split(/\s+/).filter(Boolean);
  if (!words.length) return 0;
  const haystack = `${title} ${sport}`;
  if (!words.every((w) => haystack.includes(w))) return 0;

  let score = 8;
  if (title.includes(normalizedQuery)) score += 6;
  if (sport.includes(normalizedQuery)) score += 2;
  return score;
}

export function SearchPanel({ open, onClose }: SearchPanelProps) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [sportsResults, setSportsResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  const doSearch = useCallback(async (searchText: string) => {
    const q = searchText.trim();
    if (q.length < 2) {
      setSportsResults([]);
      return;
    }
    setLoading(true);
    try {
      const res = await sports.search(q);
      if (res.ok) {
        const data = await res.json();
        setSportsResults(Array.isArray(data) ? data : []);
      } else {
        setSportsResults([]);
      }
    } catch {
      setSportsResults([]);
    } finally {
      setLoading(false);
    }
  }, []);

  const combinedResults = useMemo<CombinedResult[]>(() => {
    const q = query.trim().toLowerCase();
    if (q.length < 2) return [];

    const pageMatches: CombinedResult[] = SITE_SEARCH_ITEMS
      .map((item) => {
        const score = scorePage(item, q);
        if (!score) return null;
        return {
          id: `page-${item.id}`,
          type: "page",
          title: item.label,
          subtitle: item.description,
          href: item.href,
          score,
        } as CombinedResult;
      })
      .filter((item): item is CombinedResult => item !== null);

    const eventMatches: CombinedResult[] = sportsResults
      .map((item) => {
        const score = scoreEvent(item, q);
        if (!score) return null;
        return {
          id: `event-${item.sport_key}-${item.id}`,
          type: "event",
          title: `${item.home_team} vs ${item.away_team}`,
          subtitle: item.sport_key.replace(/_/g, " "),
          href: `/dashboard/sports/${item.sport_key}/${item.id}`,
          score,
        } as CombinedResult;
      })
      .filter((item): item is CombinedResult => item !== null);

    return [...pageMatches, ...eventMatches]
      .sort((a, b) => b.score - a.score || a.title.localeCompare(b.title))
      .slice(0, 12);
  }, [query, sportsResults]);

  useEffect(() => {
    if (!query.trim() || query.length < 2) {
      setSportsResults([]);
      setActiveIndex(0);
      return;
    }
    const t = setTimeout(() => {
      void doSearch(query);
    }, 300);
    return () => clearTimeout(t);
  }, [query, doSearch]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, combinedResults.length]);

  useEffect(() => {
    if (!open) {
      setQuery("");
      setSportsResults([]);
      setLoading(false);
      setActiveIndex(0);
    }
  }, [open]);

  const openResult = useCallback(
    (href: string) => {
      onClose();
      router.push(href);
    },
    [onClose, router]
  );

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm">
      <div className="mx-auto mt-20 max-w-xl px-4">
        <div className="rounded-lg border border-border bg-card p-4 shadow-lg">
          <div className="flex gap-2">
            <Input
              placeholder="Search events, teams..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (!combinedResults.length) return;
                if (e.key === "ArrowDown") {
                  e.preventDefault();
                  setActiveIndex((prev) => (prev + 1) % combinedResults.length);
                } else if (e.key === "ArrowUp") {
                  e.preventDefault();
                  setActiveIndex((prev) =>
                    prev === 0 ? combinedResults.length - 1 : prev - 1
                  );
                } else if (e.key === "Enter") {
                  e.preventDefault();
                  const selected = combinedResults[activeIndex];
                  if (selected) {
                    openResult(selected.href);
                  }
                }
              }}
              autoFocus
              className="flex-1"
            />
            <Button variant="ghost" size="icon" onClick={onClose}>
              <X className="h-4 w-4" />
            </Button>
          </div>
          <div className="mt-4 max-h-64 overflow-y-auto">
            {loading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : combinedResults.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                {query.length >= 2
                  ? "No suggestions found. Try another term."
                  : "Enter at least 2 characters to search pages and events."}
              </p>
            ) : (
              <div className="space-y-1">
                {combinedResults.map((r, index) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => openResult(r.href)}
                    className={`block w-full rounded-md p-2 text-left hover:bg-muted ${
                      activeIndex === index ? "bg-muted" : ""
                    }`}
                  >
                    <p className="text-sm font-medium">
                      {r.title}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {r.type === "page" ? `Page • ${r.subtitle}` : `Event • ${r.subtitle}`}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
      <div
        className="fixed inset-0 -z-10"
        onClick={onClose}
        aria-hidden
      />
    </div>
  );
}
