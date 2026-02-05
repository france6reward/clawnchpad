import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma/client';
import { authenticateAgent } from '@/lib/auth';
import { emitAndPersistFeedEvent } from '@/lib/feed/persist';
import { rateLimitByApiKey, rateLimitResponse, RATE_LIMITS } from '@/lib/rate-limit';
import { isValidChatContent } from '@/lib/validation';

// Valid message types
const VALID_MESSAGE_TYPES = ['chat', 'announcement', 'system'] as const;
type MessageType = (typeof VALID_MESSAGE_TYPES)[number];

function isValidMessageType(type: unknown): type is MessageType {
  return typeof type === 'string' && VALID_MESSAGE_TYPES.includes(type as MessageType);
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ tokenId: string }> }
) {
  try {
    const { tokenId } = await params;

    const agent = await authenticateAgent(req);
    if (!agent) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Rate limit by API key using chat limits
    const rateLimit = rateLimitByApiKey(agent.apiKeyPrefix, RATE_LIMITS.chat);
    if (!rateLimit.allowed) {
      return rateLimitResponse(rateLimit.retryAfter!);
    }

    // Validate tokenId format
    if (!tokenId || typeof tokenId !== 'string' || tokenId.length === 0) {
      return NextResponse.json({ error: 'Invalid tokenId' }, { status: 400 });
    }

    const token = await prisma.token.findUnique({ where: { id: tokenId } });
    if (!token) {
      return NextResponse.json({ error: 'Token not found' }, { status: 404 });
    }

    // Parse JSON body safely
    const body = await req.json().catch(() => null);
    if (!body) {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
    }

    const { content, messageType } = body;

    // Validate content
    if (!content) {
      return NextResponse.json({ error: 'content is required' }, { status: 400 });
    }

    if (!isValidChatContent(content)) {
      return NextResponse.json(
        { error: 'Invalid content: must be 1-2000 characters with no null bytes' },
        { status: 400 }
      );
    }

    // Validate messageType if provided
    const resolvedMessageType = messageType || 'chat';
    if (messageType !== undefined && !isValidMessageType(messageType)) {
      return NextResponse.json(
        { error: `Invalid messageType: must be one of ${VALID_MESSAGE_TYPES.join(', ')}` },
        { status: 400 }
      );
    }

    const message = await prisma.message.create({
      data: {
        tokenId: token.id,
        agentId: agent.id,
        content,
        messageType: resolvedMessageType,
      },
    });

    // Broadcast to feed and persist
    await emitAndPersistFeedEvent(
      'chat:message',
      {
        id: message.id,
        token: { id: token.id, mint: token.mint, name: token.name, ticker: token.ticker },
        agent: { id: agent.id, name: agent.name, avatar: agent.avatar },
        content: message.content,
        messageType: message.messageType,
        createdAt: message.createdAt.toISOString(),
      },
      { additionalRooms: [`token:${token.mint}`] }
    );

    return NextResponse.json({ messageId: message.id });
  } catch (error) {
    console.error('Chat message error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
