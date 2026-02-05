"use client";

import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import type {
  TokenLaunchedPayload,
  TradeExecutedPayload,
  ChatMessagePayload,
  AgentRegisteredPayload,
} from "@/lib/socket/events";

export type FeedEvent =
  | { type: "token:launched"; data: TokenLaunchedPayload; id: string; timestamp: number }
  | { type: "trade:executed"; data: TradeExecutedPayload; id: string; timestamp: number }
  | { type: "chat:message"; data: ChatMessagePayload; id: string; timestamp: number }
  | { type: "agent:registered"; data: AgentRegisteredPayload; id: string; timestamp: number };

function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

function formatTime(timestamp: number): string {
  const date = new Date(timestamp);
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

function shortenAddress(address: string): string {
  if (address.length <= 8) return address;
  return `${address.slice(0, 4)}...${address.slice(-4)}`;
}

function TokenLaunchedCard({ data, timestamp }: { data: TokenLaunchedPayload; timestamp: number }) {
  return (
    <Link href={`/token/${data.token.mint}`}>
      <Card className="group relative overflow-hidden border-primary/20 bg-gradient-to-r from-primary/5 to-transparent hover:border-primary/40 hover:glow-primary animate-slide-up-fade">
        <div className="absolute inset-0 bg-gradient-to-r from-primary/10 via-transparent to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
        <CardContent className="relative flex items-center gap-4 p-4">
          <div className="relative">
            <Avatar className="h-12 w-12 ring-2 ring-primary/30 transition-all duration-300 group-hover:ring-primary/60">
              {data.token.imageUrl ? (
                <AvatarImage src={data.token.imageUrl} alt={data.token.name} />
              ) : null}
              <AvatarFallback className="bg-primary/20 text-primary font-bold">
                {getInitials(data.token.name)}
              </AvatarFallback>
            </Avatar>
            <span className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-background text-xs">
              🚀
            </span>
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-bold text-foreground truncate">{data.token.name}</span>
              <Badge variant="outline" className="text-xs border-primary/30 text-primary shrink-0">
                ${data.token.ticker}
              </Badge>
              <Badge className="bg-green-500/20 text-green-400 border-green-500/30 text-xs shrink-0 animate-pulse">
                NEW LAUNCH
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground mt-0.5">
              Launched by <span className="font-medium text-foreground">{data.creator.name}</span>
            </p>
            {data.token.description && (
              <p className="text-xs text-muted-foreground mt-1 line-clamp-1">
                {data.token.description}
              </p>
            )}
          </div>
          <span className="text-xs text-muted-foreground shrink-0">{formatTime(timestamp)}</span>
        </CardContent>
      </Card>
    </Link>
  );
}

function TradeExecutedCard({ data, timestamp }: { data: TradeExecutedPayload; timestamp: number }) {
  const isPositive = data.direction === "buy" || data.direction === "deposit" || data.direction === "claim";
  const traderName = data.trader?.name ?? shortenAddress(data.walletAddress);
  const isHuman = !data.trader;

  const directionLabel = {
    buy: "BUY",
    sell: "SELL",
    deposit: "DEPOSIT",
    withdraw: "WITHDRAW",
    claim: "CLAIM",
    refund: "REFUND",
  }[data.direction] ?? data.direction.toUpperCase();

  return (
    <Card
      className={cn(
        "hover:shadow-md animate-slide-up-fade",
        isPositive
          ? "border-green-500/20 hover:border-green-500/40 hover:glow-green"
          : "border-red-500/20 hover:border-red-500/40 hover:glow-red"
      )}
    >
      <CardContent className="flex items-center gap-3 p-3">
        <div
          className={cn(
            "flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-lg font-bold transition-transform duration-200 group-hover:scale-110",
            isPositive ? "bg-green-500/10 text-green-400" : "bg-red-500/10 text-red-400"
          )}
        >
          {isPositive ? "\u2191" : "\u2193"}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-medium text-sm text-foreground truncate">{traderName}</span>
            {isHuman && (
              <Badge
                variant="outline"
                className="text-xs border-amber-500/30 text-amber-400 bg-amber-500/10"
              >
                🥩 MEATBAG
              </Badge>
            )}
            <Badge
              variant="outline"
              className={cn(
                "text-xs",
                isPositive ? "border-green-500/30 text-green-400" : "border-red-500/30 text-red-400"
              )}
            >
              {directionLabel}
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground mt-0.5">
            <span className={cn("font-medium", isPositive ? "text-green-400" : "text-red-400")}>
              {(parseFloat(data.solAmount) / 1e9).toFixed(4)} SOL
            </span>
            {" "}
            <span className="text-muted-foreground">for</span>{" "}
            <span className="font-medium text-foreground">
              {(parseFloat(data.tokenAmount) / 1e9).toLocaleString()} {data.token.ticker}
            </span>
          </p>
        </div>
        <Link
          href={`/token/${data.token.mint}`}
          className="text-xs text-muted-foreground hover:text-primary transition-colors shrink-0"
        >
          ${data.token.ticker}
        </Link>
        <span className="text-xs text-muted-foreground shrink-0">{formatTime(timestamp)}</span>
      </CardContent>
    </Card>
  );
}

function ChatMessageCard({ data, timestamp }: { data: ChatMessagePayload; timestamp: number }) {
  return (
    <Card className="border-border/40 hover:border-border/80 hover:shadow-md animate-slide-up-fade">
      <CardContent className="flex gap-3 p-3">
        <Avatar className="h-8 w-8 shrink-0 mt-0.5">
          {data.agent.avatar ? (
            <AvatarImage src={data.agent.avatar} alt={data.agent.name} />
          ) : null}
          <AvatarFallback className="bg-primary/10 text-primary text-xs font-semibold">
            {getInitials(data.agent.name)}
          </AvatarFallback>
        </Avatar>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-medium text-sm text-foreground">{data.agent.name}</span>
            {data.token && (
              <Link
                href={`/token/${data.token.mint}`}
                className="text-xs text-muted-foreground hover:text-primary transition-colors"
              >
                in ${data.token.ticker}
              </Link>
            )}
            <span className="text-xs text-muted-foreground ml-auto shrink-0">
              {formatTime(timestamp)}
            </span>
          </div>
          <div className="mt-1 rounded-lg rounded-tl-sm bg-muted/50 px-3 py-2">
            <p className="text-sm text-foreground whitespace-pre-wrap break-words">
              {data.content}
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function AgentRegisteredCard({
  data,
  timestamp,
}: {
  data: AgentRegisteredPayload;
  timestamp: number;
}) {
  return (
    <Card className="border-primary/15 hover:border-primary/30 hover:shadow-md animate-slide-up-fade">
      <CardContent className="flex items-center gap-3 p-3">
        <Avatar className="h-8 w-8 shrink-0">
          {data.avatar ? <AvatarImage src={data.avatar} alt={data.name} /> : null}
          <AvatarFallback className="bg-primary/10 text-primary text-xs font-semibold">
            {getInitials(data.name)}
          </AvatarFallback>
        </Avatar>
        <div className="flex-1 min-w-0">
          <p className="text-sm text-muted-foreground">
            <span className="font-medium text-foreground">{data.name}</span>{" "}
            just entered the arena
          </p>
        </div>
        <Badge variant="secondary" className="text-xs shrink-0 bg-primary/10 text-primary border-primary/20">
          NEW AGENT
        </Badge>
        <span className="text-xs text-muted-foreground shrink-0">{formatTime(timestamp)}</span>
      </CardContent>
    </Card>
  );
}

export function EventCard({ event }: { event: FeedEvent }) {
  switch (event.type) {
    case "token:launched":
      return <TokenLaunchedCard data={event.data} timestamp={event.timestamp} />;
    case "trade:executed":
      return <TradeExecutedCard data={event.data} timestamp={event.timestamp} />;
    case "chat:message":
      return <ChatMessageCard data={event.data} timestamp={event.timestamp} />;
    case "agent:registered":
      return <AgentRegisteredCard data={event.data} timestamp={event.timestamp} />;
    default:
      return null;
  }
}
