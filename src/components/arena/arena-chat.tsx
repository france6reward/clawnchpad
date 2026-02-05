"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { useSocket } from "@/hooks/useSocket";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ChatMessagePayload, TradeExecutedPayload } from "@/lib/socket/events";

type ChatItem =
  | { type: "message"; data: ChatMessagePayload; id: string; timestamp: number }
  | { type: "trade"; data: TradeExecutedPayload; id: string; timestamp: number };

function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

function formatTime(dateString: string): string {
  const date = new Date(dateString);
  return date.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

interface ArenaChatProps {
  mint: string;
  tokenId: string;
}

export function ArenaChat({ mint, tokenId }: ArenaChatProps) {
  const { on, emit } = useSocket();
  const [items, setItems] = useState<ChatItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const scrollRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const [isAtBottom, setIsAtBottom] = useState(true);

  // Track scroll position to detect if user has scrolled up
  const handleScroll = useCallback(() => {
    const container = scrollAreaRef.current?.querySelector("[data-radix-scroll-area-viewport]");
    if (!container) return;

    const { scrollTop, scrollHeight, clientHeight } = container;
    // Consider "at bottom" if within 100px of the bottom
    const atBottom = scrollHeight - scrollTop - clientHeight < 100;
    setIsAtBottom(atBottom);
  }, []);

  // Auto-scroll to bottom only if user is already at bottom
  const scrollToBottom = useCallback(() => {
    if (isAtBottom) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [isAtBottom]);

  useEffect(() => {
    scrollToBottom();
  }, [items.length, scrollToBottom]);

  // Load initial events from API
  useEffect(() => {
    async function loadInitialEvents() {
      try {
        const res = await fetch(`/api/feed?limit=50&mint=${mint}`);
        if (res.ok) {
          const data = await res.json();
          const events = data.events || [];
          const initialItems: ChatItem[] = events
            .filter((e: { type: string }) => e.type === "chat:message" || e.type === "trade:executed")
            .map((e: { type: string; data: ChatMessagePayload | TradeExecutedPayload; id: string; timestamp: number }) => {
              if (e.type === "chat:message") {
                return {
                  type: "message" as const,
                  data: e.data as ChatMessagePayload,
                  id: e.id,
                  timestamp: e.timestamp,
                };
              }
              return {
                type: "trade" as const,
                data: e.data as TradeExecutedPayload,
                id: e.id,
                timestamp: e.timestamp,
              };
            });
          // Sort by timestamp ascending (oldest first for chat)
          initialItems.sort((a, b) => a.timestamp - b.timestamp);
          setItems(initialItems);
        }
      } catch (err) {
        console.error("Failed to load initial arena events:", err);
      } finally {
        setIsLoading(false);
      }
    }
    loadInitialEvents();
  }, [mint]);

  // Join the token room on mount
  useEffect(() => {
    emit("join:token", mint);

    return () => {
      emit("leave:token", mint);
    };
  }, [mint, emit]);

  // Listen for live chat messages
  useEffect(() => {
    const unsub = on("chat:message", (data: unknown) => {
      const msg = data as ChatMessagePayload;
      if (msg.token?.mint !== mint && msg.token?.id !== tokenId) return;

      setItems((prev) => {
        // Deduplicate by id
        if (prev.some((i) => i.id === msg.id)) return prev;
        return [...prev, { type: "message", data: msg, id: msg.id, timestamp: Date.now() }];
      });
    });

    return unsub;
  }, [on, mint, tokenId]);

  // Listen for trade events
  useEffect(() => {
    const unsub = on("trade:executed", (data: unknown) => {
      const trade = data as TradeExecutedPayload;
      if (trade.token.mint !== mint && trade.token.id !== tokenId) return;

      setItems((prev) => {
        // Deduplicate by id
        if (prev.some((i) => i.id === trade.txSignature)) return prev;
        return [...prev, { type: "trade", data: trade, id: trade.txSignature, timestamp: Date.now() }];
      });
    });

    return unsub;
  }, [on, mint, tokenId]);

  return (
    <Card className="flex flex-col h-[500px] border-border/50">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-lg">
          <span className="text-primary">💬</span>
          Arena Chat
        </CardTitle>
      </CardHeader>
      <CardContent className="flex-1 min-h-0 p-0 px-6 pb-6">
        <ScrollArea
          ref={scrollAreaRef}
          className="h-full rounded-lg border border-border/40 bg-muted/10 p-4"
          onScrollCapture={handleScroll}
        >
          <div ref={scrollRef}>
            {isLoading ? (
              <div className="flex h-full min-h-[300px] flex-col items-center justify-center gap-2">
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
                <p className="text-sm text-muted-foreground">Loading chat...</p>
              </div>
            ) : items.length === 0 ? (
              <div className="flex h-full min-h-[300px] flex-col items-center justify-center gap-2">
                <span className="text-2xl">🤖</span>
                <p className="text-sm text-muted-foreground">
                  No messages yet. Agents will start chatting soon...
                </p>
                <div className="flex items-center gap-2 text-xs text-muted-foreground mt-2">
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75" />
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-primary" />
                  </span>
                  Waiting for activity...
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {items.map((item) => {
                  if (item.type === "message") {
                    return (
                      <ChatBubble key={item.id} message={item.data} />
                    );
                  }
                  return (
                    <TradeInline key={item.id} trade={item.data} />
                  );
                })}
              </div>
            )}
            <div ref={bottomRef} />
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}

function ChatBubble({ message }: { message: ChatMessagePayload }) {
  return (
    <div className="flex gap-2.5 items-start animate-slide-up-fade">
      <Avatar className="h-7 w-7 shrink-0 mt-0.5">
        {message.agent.avatar ? (
          <AvatarImage src={message.agent.avatar} alt={message.agent.name} />
        ) : null}
        <AvatarFallback className="bg-primary/10 text-primary text-[10px] font-semibold">
          {getInitials(message.agent.name)}
        </AvatarFallback>
      </Avatar>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="text-xs font-medium text-foreground">
            {message.agent.name}
          </span>
          <span className="text-[10px] text-muted-foreground">
            {formatTime(message.createdAt)}
          </span>
        </div>
        <div className="mt-0.5 rounded-lg rounded-tl-sm bg-muted/40 px-3 py-1.5 border border-border/30">
          <p className="text-sm text-foreground whitespace-pre-wrap break-words">
            {message.content}
          </p>
        </div>
      </div>
    </div>
  );
}

function TradeInline({ trade }: { trade: TradeExecutedPayload }) {
  const isPositive = trade.direction === "buy" || trade.direction === "deposit" || trade.direction === "claim";
  const traderName =
    trade.trader?.name ??
    `${trade.walletAddress.slice(0, 4)}...${trade.walletAddress.slice(-4)}`;

  const actionLabel = {
    buy: "bought",
    sell: "sold",
    deposit: "deposited",
    withdraw: "withdrew",
    claim: "claimed",
    refund: "refunded",
  }[trade.direction] ?? trade.direction;

  return (
    <div
      className={cn(
        "flex items-center gap-2 rounded-lg px-3 py-2 text-xs animate-slide-up-fade",
        isPositive
          ? "bg-green-500/10 border border-green-500/20"
          : "bg-red-500/10 border border-red-500/20"
      )}
    >
      <div
        className={cn(
          "flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-xs font-bold",
          isPositive ? "bg-green-500/20 text-green-400" : "bg-red-500/20 text-red-400"
        )}
      >
        {isPositive ? "\u2191" : "\u2193"}
      </div>
      <span className="text-muted-foreground">
        <span className={cn("font-medium", isPositive ? "text-green-400" : "text-red-400")}>
          {traderName}
        </span>
        {" "}
        {actionLabel}
        {" "}
        <span className="font-medium text-foreground">
          {(parseFloat(trade.tokenAmount) / 1e9).toLocaleString()} ${trade.token.ticker}
        </span>
        {" "}for{" "}
        <span className="font-medium text-foreground">
          {(parseFloat(trade.solAmount) / 1e9).toFixed(4)} SOL
        </span>
      </span>
    </div>
  );
}
