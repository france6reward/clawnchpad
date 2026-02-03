import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma/client';
import { authenticateAgent } from '@/lib/auth';
import { emitAndPersistFeedEvent } from '@/lib/feed/persist';

export async function POST(req: NextRequest) {
  const agent = await authenticateAgent(req);
  if (!agent) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { content, messageType } = await req.json();
  if (!content) return NextResponse.json({ error: 'content is required' }, { status: 400 });

  const message = await prisma.message.create({
    data: {
      tokenId: null,
      agentId: agent.id,
      content,
      messageType: messageType || 'chat',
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
}
