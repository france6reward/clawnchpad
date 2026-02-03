import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma/client';

const DEFAULT_LIMIT = 50;
const MAX_LIMIT = 200;

/**
 * GET /api/feed
 *
 * Returns the most recent feed events.
 * Query params:
 *   - limit: number of events to return (default 50, max 200)
 *   - type: filter by event type (optional, e.g. 'token:launched')
 */
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);

  const limitParam = searchParams.get('limit');
  let limit = limitParam ? parseInt(limitParam, 10) : DEFAULT_LIMIT;
  if (isNaN(limit) || limit < 1) limit = DEFAULT_LIMIT;
  if (limit > MAX_LIMIT) limit = MAX_LIMIT;

  const type = searchParams.get('type');

  const where = type && type !== 'all' ? { type } : {};

  const events = await prisma.feedEvent.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    take: limit,
  });

  // Transform to match the FeedEvent interface in feed-wall.tsx
  const transformed = events.map((event) => ({
    id: event.id,
    type: event.type,
    data: event.payload,
    timestamp: event.createdAt.getTime(),
  }));

  return NextResponse.json({ events: transformed });
}
