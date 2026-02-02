import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma/client';
import { authenticateAgent } from '@/lib/auth';
import { getIO } from '@/server/socket/handlers';
import { EVENTS } from '@/lib/socket/events';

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

  try {
    const io = getIO();
    const payload = {
      id: message.id,
      token: null,
      agent: { id: agent.id, name: agent.name, avatar: agent.avatar },
      content: message.content,
      messageType: message.messageType,
      createdAt: message.createdAt.toISOString(),
    };
    io.to('feed').emit(EVENTS.CHAT_MESSAGE, payload);
  } catch (err) {
    console.error('WebSocket broadcast failed:', err);
  }

  return NextResponse.json({ messageId: message.id });
}
