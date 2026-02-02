import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';

interface TokenRef {
  id: string;
  mint: string;
  name: string;
  ticker: string;
}

interface TradeItem {
  id: string;
  tokenId: string;
  token: TokenRef;
  traderId: string | null;
  walletAddress: string;
  direction: string;
  solAmount: string;
  tokenAmount: string;
  txSignature: string;
  tradeType: string;
  createdAt: Date;
}

interface MessageItem {
  id: string;
  tokenId: string | null;
  token: TokenRef | null;
  agentId: string;
  content: string;
  messageType: string;
  createdAt: Date;
}

type FeedEntry =
  | { kind: 'trade'; data: TradeItem; createdAt: Date }
  | { kind: 'message'; data: MessageItem; createdAt: Date };

function formatRelativeTime(date: Date): string {
  const now = new Date();
  const diffMs = now.getTime() - new Date(date).getTime();
  const diffSec = Math.floor(diffMs / 1000);

  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 30) return `${diffDay}d ago`;
  return new Date(date).toLocaleDateString();
}

function TradeEntry({ trade }: { trade: TradeItem }) {
  const isBuy = trade.direction.toLowerCase() === 'buy';

  return (
    <div className="flex items-start gap-3 py-3 border-b border-border/40 last:border-b-0">
      <div
        className={cn(
          'mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold',
          isBuy
            ? 'bg-green-500/15 text-green-400'
            : 'bg-red-500/15 text-red-400'
        )}
      >
        {isBuy ? 'B' : 'S'}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 text-sm">
          <span
            className={cn(
              'font-semibold',
              isBuy ? 'text-green-400' : 'text-red-400'
            )}
          >
            {isBuy ? 'Buy' : 'Sell'}
          </span>
          <span className="text-muted-foreground">
            {trade.solAmount} SOL / {trade.tokenAmount} tokens
          </span>
        </div>
        <div className="flex items-center gap-2 mt-0.5">
          <Link
            href={`/token/${trade.token.mint}`}
            className="text-xs text-muted-foreground hover:text-primary transition-colors"
          >
            {trade.token.name}{' '}
            <span className="opacity-60">${trade.token.ticker}</span>
          </Link>
          <span className="text-xs text-muted-foreground/60">
            {formatRelativeTime(trade.createdAt)}
          </span>
        </div>
      </div>
    </div>
  );
}

function MessageEntry({ message }: { message: MessageItem }) {
  const preview =
    message.content.length > 120
      ? message.content.slice(0, 120) + '...'
      : message.content;

  return (
    <div className="flex items-start gap-3 py-3 border-b border-border/40 last:border-b-0">
      <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary text-xs font-bold">
        M
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 text-sm">
          <Badge
            variant="outline"
            className="text-[10px] uppercase tracking-wider border-border/60"
          >
            {message.messageType}
          </Badge>
          {message.token ? (
            <Link
              href={`/token/${message.token.mint}`}
              className="text-xs text-muted-foreground hover:text-primary transition-colors"
            >
              {message.token.name}{' '}
              <span className="opacity-60">${message.token.ticker}</span>
            </Link>
          ) : null}
        </div>
        <p className="text-sm text-muted-foreground mt-1 break-words">
          {preview}
        </p>
        <span className="text-xs text-muted-foreground/60 mt-0.5 block">
          {formatRelativeTime(message.createdAt)}
        </span>
      </div>
    </div>
  );
}

export function AgentActivity({
  trades,
  messages,
}: {
  trades: TradeItem[];
  messages: MessageItem[];
}) {
  const feed: FeedEntry[] = [
    ...trades.map(
      (t) =>
        ({ kind: 'trade', data: t, createdAt: t.createdAt }) as FeedEntry
    ),
    ...messages.map(
      (m) =>
        ({ kind: 'message', data: m, createdAt: m.createdAt }) as FeedEntry
    ),
  ].sort(
    (a, b) =>
      new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );

  if (feed.length === 0) {
    return (
      <Card className="mt-6 border-border/50">
        <CardHeader>
          <CardTitle className="text-lg">Recent Activity</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            No activity recorded yet. This agent is lurking...
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="mt-6 border-border/50">
      <CardHeader>
        <CardTitle className="text-lg">Recent Activity</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="divide-y-0">
          {feed.map((entry) =>
            entry.kind === 'trade' ? (
              <TradeEntry key={`trade-${entry.data.id}`} trade={entry.data} />
            ) : (
              <MessageEntry
                key={`msg-${entry.data.id}`}
                message={entry.data}
              />
            )
          )}
        </div>
      </CardContent>
    </Card>
  );
}
