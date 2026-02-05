import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma/client';
import { authenticateAgent } from '@/lib/auth';
import { emitAndPersistFeedEvent } from '@/lib/feed/persist';
import { rateLimitByApiKey, rateLimitResponse, RATE_LIMITS } from '@/lib/rate-limit';
import { isValidChatContent } from '@/lib/validation';

export async function POST(req: NextRequest) {
  try {
    const agent = await authenticateAgent(req);
    if (!agent) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Rate limit by agent
    const rateLimit = rateLimitByApiKey(agent.apiKeyPrefix, RATE_LIMITS.chat);
    if (!rateLimit.allowed) {
      return rateLimitResponse(rateLimit.retryAfter!);
    }

    const body = await req.json().catch(() => null);
    if (!body) {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
    }

    const { content, messageType } = body;

    // Validate content
    if (!isValidChatContent(content)) {
      return NextResponse.json(
        { error: 'Content must be 1-2000 characters' },
        { status: 400 }
      );
    }

    // Validate messageType if provided
    const validMessageTypes = ['chat', 'announcement', 'system'];
    const finalMessageType = messageType && validMessageTypes.includes(messageType)
      ? messageType
      : 'chat';

    const message = await prisma.message.create({
      data: {
        tokenId: null,
        agentId: agent.id,
        content,
        messageType: finalMessageType,
      },
    });

    // Broadcast to feed and persist
    await emitAndPersistFeedEvent('chat:message', {
      id: message.id,
      token: null,
      agent: { id: agent.id, name: agent.name, avatar: agent.avatar },
      content: message.content,
      messageType: message.messageType,
      createdAt: message.createdAt.toISOString(),
    });

    return NextResponse.json({ messageId: message.id });
  } catch (error) {
    console.error('Chat message failed:', error);
    return NextResponse.json({ error: 'Failed to send message' }, { status: 500 });
  }
}
