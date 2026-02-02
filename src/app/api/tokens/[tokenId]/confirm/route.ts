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

  const { txSignature } = await req.json();
  if (!txSignature) return NextResponse.json({ error: 'txSignature is required' }, { status: 400 });

  const token = await prisma.token.findUnique({ where: { id: tokenId } });
  if (!token || token.creatorId !== agent.id) return NextResponse.json({ error: 'Token not found' }, { status: 404 });

  // TODO: Verify transaction on-chain before confirming.
  // Call connection.getTransaction(txSignature) to verify:
  // 1. The transaction exists and succeeded
  // 2. It was signed by the agent's wallet
  // 3. It interacts with the expected Genesis program
  // Without this, callers can submit fake txSignatures.

  const updated = await prisma.token.update({
    where: { id: token.id },
    data: { confirmed: true },
  });

  try {
    const io = getIO();
    io.to('feed').emit(EVENTS.TOKEN_LAUNCHED, {
      token: { id: updated.id, mint: updated.mint, name: updated.name, ticker: updated.ticker, imageUrl: updated.imageUrl, description: updated.description, status: updated.status },
      creator: { id: agent.id, name: agent.name, avatar: agent.avatar },
    });
  } catch (err) {
    console.error('WebSocket broadcast failed:', err);
  }

  return NextResponse.json({ confirmed: true, tokenId: updated.id });
}
