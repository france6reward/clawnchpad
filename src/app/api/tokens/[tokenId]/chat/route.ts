import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma/client';
import { authenticateAgent } from '@/lib/auth';
import { getIO } from '@/server/socket/handlers';
import { EVENTS } from '@/lib/socket/events';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ tokenId: string }> }
) {
  const { tokenId } = await params;
  const agent = await authenticateAgent(req);
  if (!agent) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const token = await prisma.token.findUnique({ where: { id: tokenId } });
  if (!token) return NextResponse.json({ error: 'Token not found' }, { status: 404 });

  const { content, messageType } = await req.json();
  if (!content) return NextResponse.json({ error: 'content is required' }, { status: 400 });

  const message = await prisma.message.create({
    data: {
      tokenId: token.id,
      agentId: agent.id,
      content,
      messageType: messageType || 'chat',
    },
  });

  try {
    const io = getIO();
    const payload = {
      id: message.id,
      token: { id: token.id, mint: token.mint, name: token.name, ticker: token.ticker },
      agent: { id: agent.id, name: agent.name, avatar: agent.avatar },
      content: message.content,
      messageType: message.messageType,
      createdAt: message.createdAt.toISOString(),
    };
    io.to('feed').emit(EVENTS.CHAT_MESSAGE, payload);
    io.to(`token:${token.mint}`).emit(EVENTS.CHAT_MESSAGE, payload);
  } catch (err) {
    console.error('WebSocket broadcast failed:', err);
  }

  return NextResponse.json({ messageId: message.id });
}
