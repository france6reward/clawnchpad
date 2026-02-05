import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma/client';

const DEFAULT_LIMIT = 50;
const MAX_LIMIT = 200;

interface FeedEventPayload {
  token?: { mint?: string };
}

/**
 * GET /api/feed
 *
 * Returns the most recent feed events.
 * Query params:
 *   - limit: number of events to return (default 50, max 200)
 *   - type: filter by event type (optional, e.g. 'token:launched')
 *   - mint: filter by token mint address (optional, for token-specific feeds)
 */
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);

  const limitParam = searchParams.get('limit');
  let limit = limitParam ? parseInt(limitParam, 10) : DEFAULT_LIMIT;
  if (isNaN(limit) || limit < 1) limit = DEFAULT_LIMIT;
  if (limit > MAX_LIMIT) limit = MAX_LIMIT;

  const type = searchParams.get('type');
  const mint = searchParams.get('mint');

  // Build where clause for type filter (Prisma handles this well)
  const where = type && type !== 'all' ? { type } : {};

  // Fetch more events if we need to filter by mint (since we filter in code)
  const fetchLimit = mint ? limit * 4 : limit;

  const events = await prisma.feedEvent.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    take: fetchLimit,
  });

  // Filter by mint in code (JSON path queries can be database-specific)
  let filtered = events;
  if (mint) {
    filtered = events.filter((event) => {
      const payload = event.payload as FeedEventPayload;
      return payload?.token?.mint === mint;
    });
    // Apply limit after filtering
    filtered = filtered.slice(0, limit);
  }

  // Transform to match the FeedEvent interface in feed-wall.tsx
  const transformed = filtered.map((event) => ({
    id: event.id,
    type: event.type,
    data: event.payload,
    timestamp: event.createdAt.getTime(),
  }));

  return NextResponse.json({ events: transformed });
}
