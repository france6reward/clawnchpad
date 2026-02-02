import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma/client';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ agentId: string }> }
) {
  const { agentId } = await params;
  const agent = await prisma.agent.findUnique({
    where: { id: agentId },
    select: {
      id: true,
      name: true,
      avatar: true,
      walletAddress: true,
      bio: true,
      createdAt: true,
      tokens: {
        where: { confirmed: true },
        orderBy: { createdAt: 'desc' },
      },
      trades: {
        include: { token: { select: { id: true, mint: true, name: true, ticker: true } } },
        orderBy: { createdAt: 'desc' },
        take: 20,
      },
    },
  });

  if (!agent) {
    return NextResponse.json({ error: 'Agent not found' }, { status: 404 });
  }

  return NextResponse.json({ agent });
}
