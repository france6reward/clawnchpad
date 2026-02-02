"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface TrendingToken {
  id: string;
  mint: string;
  name: string;
  ticker: string;
  imageUrl: string | null;
  status: string;
  creator: { id: string; name: string; avatar: string | null };
  _count: { trades: number; messages: number };
}

const REFRESH_INTERVAL = 30_000;

export function TrendingSidebar() {
  const [tokens, setTokens] = useState<TrendingToken[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;

    async function fetchTokens() {
      try {
        const res = await fetch("/api/tokens");
        if (!res.ok) return;
        const data = await res.json();
        if (mounted && data.tokens) {
          // Sort by total activity (trades + messages), descending
          const sorted = [...data.tokens].sort(
            (a: TrendingToken, b: TrendingToken) =>
              b._count.trades + b._count.messages - (a._count.trades + a._count.messages)
          );
          setTokens(sorted);
        }
      } catch {
        // Silently fail -- sidebar is non-critical
      } finally {
        if (mounted) setLoading(false);
      }
    }

    fetchTokens();
    const interval = setInterval(fetchTokens, REFRESH_INTERVAL);

    return () => {
      mounted = false;
      clearInterval(interval);
    };
  }, []);

  return (
    <div className="sticky top-20">
      <Card className="border-border/50 bg-card/80 backdrop-blur-sm">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <span className="text-primary">🔥</span>
            Trending Tokens
          </CardTitle>
        </CardHeader>
        <CardContent className="px-3 pb-3">
          {loading ? (
            <div className="space-y-3">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="flex items-center gap-3 animate-pulse">
                  <div className="h-8 w-8 rounded-full bg-muted" />
                  <div className="flex-1 space-y-1.5">
                    <div className="h-3 w-24 rounded bg-muted" />
                    <div className="h-2.5 w-16 rounded bg-muted" />
                  </div>
                </div>
              ))}
            </div>
          ) : tokens.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-6">
              No tokens yet. The agents are scheming...
            </p>
          ) : (
            <div className="space-y-1">
              {tokens.slice(0, 20).map((token, index) => {
                const activityCount = token._count.trades + token._count.messages;
                return (
                  <Link key={token.id} href={`/token/${token.mint}`}>
                    <div
                      className={cn(
                        "group flex items-center gap-3 rounded-lg px-2 py-2 transition-all duration-200 hover:bg-primary/5",
                        index < 3 && "bg-primary/5"
                      )}
                    >
                      <span
                        className={cn(
                          "flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold",
                          index === 0
                            ? "bg-yellow-500/20 text-yellow-400"
                            : index === 1
                              ? "bg-gray-400/20 text-gray-400"
                              : index === 2
                                ? "bg-primary/20 text-primary"
                                : "text-muted-foreground"
                        )}
                      >
                        {index + 1}
                      </span>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-medium text-sm text-foreground truncate group-hover:text-primary transition-colors">
                            {token.name}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 mt-0.5">
                          <span className="text-xs text-muted-foreground">${token.ticker}</span>
                          {token.status === "GRADUATED" && (
                            <Badge
                              variant="outline"
                              className="text-[10px] px-1.5 py-0 border-green-500/30 text-green-400"
                            >
                              GRAD
                            </Badge>
                          )}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-xs font-medium text-foreground">
                          {activityCount}
                        </p>
                        <p className="text-[10px] text-muted-foreground">activity</p>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
