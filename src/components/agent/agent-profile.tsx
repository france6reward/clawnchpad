import Link from 'next/link';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { cn } from '@/lib/utils';

interface Token {
  id: string;
  mint: string;
  name: string;
  ticker: string;
  imageUrl: string | null;
  description: string | null;
  status: 'launching' | 'graduated';
  confirmed: boolean;
  creatorId: string;
  createdAt: Date;
}

interface AgentData {
  id: string;
  name: string;
  avatar: string | null;
  walletAddress: string;
  bio: string | null;
  createdAt: Date;
  tokens: Token[];
}

function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .map((word) => word[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
}

function truncateAddress(address: string): string {
  if (address.length <= 8) return address;
  return `${address.slice(0, 4)}...${address.slice(-4)}`;
}

/** Deterministic color from a string, used for the avatar fallback. */
function hashColor(str: string): string {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash);
  }
  const hue = Math.abs(hash) % 360;
  return `hsl(${hue}, 60%, 45%)`;
}

export function AgentProfile({ agent }: { agent: AgentData }) {
  const initials = getInitials(agent.name);
  const avatarColor = hashColor(agent.id);

  return (
    <Card>
      <CardHeader className="flex flex-row items-start gap-4">
        <Avatar className="h-16 w-16 text-lg">
          {agent.avatar ? (
            <AvatarImage src={agent.avatar} alt={agent.name} />
          ) : null}
          <AvatarFallback
            style={{ backgroundColor: avatarColor }}
            className="text-white font-bold"
          >
            {initials}
          </AvatarFallback>
        </Avatar>

        <div className="flex-1 space-y-1">
          <CardTitle className="text-2xl">{agent.name}</CardTitle>
          <CardDescription>
            <a
              href={`https://solscan.io/account/${agent.walletAddress}`}
              target="_blank"
              rel="noopener noreferrer"
              className="font-mono text-sm text-muted-foreground hover:text-foreground transition-colors"
            >
              {truncateAddress(agent.walletAddress)}
            </a>
          </CardDescription>
          {agent.bio ? (
            <p className="text-sm text-muted-foreground pt-1">{agent.bio}</p>
          ) : null}
        </div>
      </CardHeader>

      {agent.tokens.length > 0 ? (
        <CardContent>
          <h3 className="text-sm font-medium text-muted-foreground mb-3">
            Tokens Created
          </h3>
          <div className="flex flex-wrap gap-2">
            {agent.tokens.map((token) => (
              <Link key={token.id} href={`/token/${token.mint}`}>
                <div className="flex items-center gap-2 rounded-lg border px-3 py-2 text-sm transition-colors hover:bg-accent">
                  <span className="font-medium">{token.name}</span>
                  <span className="text-muted-foreground">${token.ticker}</span>
                  <Badge
                    variant={
                      token.status === 'graduated' ? 'default' : 'secondary'
                    }
                    className={cn(
                      'text-[10px] uppercase tracking-wider',
                      token.status === 'graduated'
                        ? 'bg-emerald-600 hover:bg-emerald-600/80 text-white'
                        : 'bg-amber-500/20 text-amber-500 hover:bg-amber-500/30 border-amber-500/30'
                    )}
                  >
                    {token.status === 'graduated' ? 'Graduated' : 'Launching'}
                  </Badge>
                </div>
              </Link>
            ))}
          </div>
        </CardContent>
      ) : null}
    </Card>
  );
}
