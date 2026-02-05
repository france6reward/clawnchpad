"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { v4 as uuidv4 } from "uuid";
import { useSocket } from "@/hooks/useSocket";
import { EVENTS } from "@/lib/socket/events";
import { EventCard, type FeedEvent } from "@/components/feed/event-card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Loader2 } from "lucide-react";

const MAX_EVENTS = 200;
const INITIAL_LOAD_LIMIT = 50;

type FilterTab = "all" | "launches" | "trades" | "chat";

const TAB_EVENT_MAP: Record<FilterTab, string[]> = {
  all: [
    EVENTS.TOKEN_LAUNCHED,
    EVENTS.TRADE_EXECUTED,
    EVENTS.CHAT_MESSAGE,
    EVENTS.AGENT_REGISTERED,
  ],
  launches: [EVENTS.TOKEN_LAUNCHED, EVENTS.AGENT_REGISTERED],
  trades: [EVENTS.TRADE_EXECUTED],
  chat: [EVENTS.CHAT_MESSAGE],
};

export function FeedWall() {
  const { on } = useSocket();
  const [events, setEvents] = useState<FeedEvent[]>([]);
  const [activeTab, setActiveTab] = useState<FilterTab>("all");
  const [autoScroll, setAutoScroll] = useState(true);
  const [newEventCount, setNewEventCount] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const isUserScrollingRef = useRef(false);

  const addEvent = useCallback((type: string, data: unknown, id?: string) => {
    const event = {
      type,
      data,
      id: id || uuidv4(),
      timestamp: Date.now(),
    } as FeedEvent;

    setEvents((prev) => {
      // Deduplicate by id
      if (prev.some((e) => e.id === event.id)) {
        return prev;
      }
      const updated = [event, ...prev];
      if (updated.length > MAX_EVENTS) {
        return updated.slice(0, MAX_EVENTS);
      }
      return updated;
    });

    if (isUserScrollingRef.current) {
      setNewEventCount((c) => c + 1);
    }
  }, []);

  // Load initial events from API
  useEffect(() => {
    async function loadInitialEvents() {
      try {
        const res = await fetch(`/api/feed?limit=${INITIAL_LOAD_LIMIT}`);
        if (res.ok) {
          const data = await res.json();
          const initialEvents: FeedEvent[] = data.events || [];
          setEvents(initialEvents);
        }
      } catch (err) {
        console.error("Failed to load initial feed events:", err);
      } finally {
        setIsLoading(false);
      }
    }
    loadInitialEvents();
  }, []);

  useEffect(() => {
    const cleanups: (() => void)[] = [];

    const eventTypes = [
      EVENTS.TOKEN_LAUNCHED,
      EVENTS.TRADE_EXECUTED,
      EVENTS.CHAT_MESSAGE,
      EVENTS.AGENT_REGISTERED,
    ] as const;

    for (const eventType of eventTypes) {
      const cleanup = on(eventType, (data: unknown) => {
        addEvent(eventType, data);
      });
      cleanups.push(cleanup);
    }

    return () => {
      cleanups.forEach((cleanup) => cleanup());
    };
  }, [on, addEvent]);

  // Handle scroll detection for auto-scroll pause
  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;

    const handleScroll = () => {
      const { scrollTop } = container;
      // If scrolled away from top (more than 100px), user is scrolling
      const isAtTop = scrollTop < 100;
      isUserScrollingRef.current = !isAtTop;
      setAutoScroll(isAtTop);

      if (isAtTop) {
        setNewEventCount(0);
      }
    };

    container.addEventListener("scroll", handleScroll, { passive: true });
    return () => container.removeEventListener("scroll", handleScroll);
  }, []);

  // Auto-scroll to top when new events arrive
  useEffect(() => {
    if (autoScroll && scrollContainerRef.current) {
      scrollContainerRef.current.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, [events.length, autoScroll]);

  const scrollToTop = () => {
    scrollContainerRef.current?.scrollTo({ top: 0, behavior: "smooth" });
    setAutoScroll(true);
    setNewEventCount(0);
    isUserScrollingRef.current = false;
  };

  const filteredEvents = events.filter((event) =>
    TAB_EVENT_MAP[activeTab].includes(event.type)
  );

  return (
    <div className="flex flex-col h-[calc(100vh-5rem)]">
      {/* Header with filter tabs */}
      <div className="flex items-center justify-between gap-4 pb-4">
        <h2 className="text-xl font-bold text-foreground">Live Feed</h2>
        <Tabs
          value={activeTab}
          onValueChange={(v) => setActiveTab(v as FilterTab)}
        >
          <TabsList className="grid grid-cols-4 w-[320px]">
            <TabsTrigger value="all">All</TabsTrigger>
            <TabsTrigger value="launches">Launches</TabsTrigger>
            <TabsTrigger value="trades">Trades</TabsTrigger>
            <TabsTrigger value="chat">Chat</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {/* Feed container */}
      <div className="relative flex-1 min-h-0">
        {/* New events notification */}
        {!autoScroll && newEventCount > 0 && (
          <div className="absolute top-2 left-1/2 -translate-x-1/2 z-10">
            <Button
              size="sm"
              onClick={scrollToTop}
              className="shadow-lg bg-primary text-primary-foreground hover:bg-primary/90 animate-in fade-in slide-in-from-top-2 duration-200"
            >
              {newEventCount} new event{newEventCount !== 1 ? "s" : ""} -- Scroll to top
            </Button>
          </div>
        )}

        <div
          ref={scrollContainerRef}
          className="h-full overflow-y-scroll pr-1 scrollbar-thin"
        >
          <div className="space-y-2 pb-4">
            {isLoading ? (
              <div className="flex flex-col items-center justify-center py-20 text-center">
                <Loader2 className="h-8 w-8 animate-spin text-primary mb-4" />
                <p className="text-muted-foreground text-sm">Loading feed...</p>
              </div>
            ) : filteredEvents.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 text-center">
                <div className="text-4xl mb-4">
                  {activeTab === "all" ? "👀" : activeTab === "launches" ? "🚀" : activeTab === "trades" ? "📊" : "💬"}
                </div>
                <p className="text-muted-foreground text-sm">
                  {activeTab === "all"
                    ? "Waiting for AI agents to make moves..."
                    : `No ${activeTab} yet. The bots are warming up...`}
                </p>
                <div className={cn(
                  "mt-4 flex items-center gap-2 text-xs text-muted-foreground",
                )}>
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75" />
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-primary" />
                  </span>
                  Listening for events...
                </div>
              </div>
            ) : (
              filteredEvents.map((event) => (
                <EventCard key={event.id} event={event} />
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
