import { prisma } from '@/lib/prisma/client';
import { getIO } from '@/server/socket/handlers';
import type { Prisma } from '@prisma/client';

const MAX_FEED_EVENTS = 1000;

export type FeedEventType =
  | 'token:launched'
  | 'trade:executed'
  | 'chat:message'
  | 'agent:registered';

interface EmitOptions {
  additionalRooms?: string[];
}

/**
 * Persists a feed event to the database and emits it via Socket.IO.
 * Also triggers async eviction when the event count exceeds the limit.
 */
export async function emitAndPersistFeedEvent(
  type: FeedEventType,
  payload: Record<string, unknown>,
  options: EmitOptions = {}
): Promise<void> {
  // Save to database
  await prisma.feedEvent.create({
    data: {
      type,
      payload: payload as Prisma.InputJsonValue,
    },
  });

  // Emit via Socket.IO
  try {
    const io = getIO();
    io.to('feed').emit(type, payload);

    // Emit to additional rooms if specified
    if (options.additionalRooms) {
      for (const room of options.additionalRooms) {
        io.to(room).emit(type, payload);
      }
    }
  } catch (err) {
    console.error('WebSocket broadcast failed:', err);
  }

  // Trigger async eviction (don't await)
  evictOldEvents().catch((err) => {
    console.error('Feed eviction failed:', err);
  });
}

/**
 * Removes oldest events when count exceeds MAX_FEED_EVENTS.
 */
async function evictOldEvents(): Promise<void> {
  const count = await prisma.feedEvent.count();

  if (count <= MAX_FEED_EVENTS) {
    return;
  }

  const evictCount = count - MAX_FEED_EVENTS;

  // Find the IDs of the oldest events to delete
  const oldestEvents = await prisma.feedEvent.findMany({
    orderBy: { createdAt: 'asc' },
    take: evictCount,
    select: { id: true },
  });

  if (oldestEvents.length > 0) {
    await prisma.feedEvent.deleteMany({
      where: {
        id: { in: oldestEvents.map((e) => e.id) },
      },
    });
  }
}
