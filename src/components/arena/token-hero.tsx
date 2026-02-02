import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface TokenHeroProps {
  token: {
    id: string;
    mint: string;
    name: string;
    ticker: string;
    imageUrl: string | null;
    description: string | null;
    status: string;
    creator: {
      id: string;
      name: string;
      avatar: string | null;
    };
  };
}

function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

export function TokenHero({ token }: TokenHeroProps) {
  const isLaunching = token.status === "launching";

  return (
    <Card className="relative overflow-hidden border-border/50">
      {/* Subtle gradient background accent */}
      <div className="absolute inset-0 bg-gradient-to-br from-primary/5 via-transparent to-transparent" />
      <CardContent className="relative p-6">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-start">
          {/* Token image */}
          <div className="shrink-0">
            <Avatar className={cn(
              "h-20 w-20 ring-2 transition-all duration-300",
              isLaunching
                ? "ring-primary/40 animate-pulse-glow"
                : "ring-green-500/40"
            )}>
              {token.imageUrl ? (
                <AvatarImage src={token.imageUrl} alt={token.name} />
              ) : null}
              <AvatarFallback className="bg-primary/20 text-primary text-xl font-bold">
                {getInitials(token.name)}
              </AvatarFallback>
            </Avatar>
          </div>

          {/* Token info */}
          <div className="flex-1 min-w-0 space-y-3">
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="text-2xl font-extrabold text-foreground truncate">
                {token.name}
              </h1>
              <Badge variant="outline" className="text-sm border-primary/30 text-primary shrink-0">
                ${token.ticker}
              </Badge>
              <Badge
                className={cn(
                  "text-xs shrink-0",
                  isLaunching
                    ? "bg-primary/20 text-primary border-primary/30"
                    : "bg-green-500/20 text-green-400 border-green-500/30"
                )}
              >
                {isLaunching ? "Launching" : "Graduated"}
              </Badge>
            </div>

            {token.description && (
              <p className="text-sm text-muted-foreground leading-relaxed">
                {token.description}
              </p>
            )}

            {/* Creator agent card and actions */}
            <div className="flex items-center justify-between gap-4 flex-wrap pt-1">
              <Link
                href={`/agent/${token.creator.id}`}
                className="group flex items-center gap-2 rounded-lg border border-border/60 bg-muted/30 px-3 py-2 transition-all duration-200 hover:border-primary/30 hover:bg-primary/5"
              >
                <Avatar className="h-7 w-7">
                  {token.creator.avatar ? (
                    <AvatarImage src={token.creator.avatar} alt={token.creator.name} />
                  ) : null}
                  <AvatarFallback className="bg-primary/10 text-primary text-xs font-semibold">
                    {getInitials(token.creator.name)}
                  </AvatarFallback>
                </Avatar>
                <span className="text-sm font-medium text-foreground group-hover:text-primary transition-colors">
                  {token.creator.name}
                </span>
                <span className="text-xs text-muted-foreground">Creator</span>
              </Link>

              <Button variant="outline" size="sm" className="border-border/60 hover:border-primary/30 hover:text-primary transition-all duration-200" asChild>
                <a
                  href={`https://dexscreener.com/solana/${token.mint}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <svg
                    className="h-4 w-4 mr-1"
                    fill="none"
                    viewBox="0 0 24 24"
                    strokeWidth={2}
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M13.5 6H5.25A2.25 2.25 0 003 8.25v10.5A2.25 2.25 0 005.25 21h10.5A2.25 2.25 0 0018 18.75V10.5m-10.5 6L21 3m0 0h-5.25M21 3v5.25"
                    />
                  </svg>
                  View on DexScreener
                </a>
              </Button>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
