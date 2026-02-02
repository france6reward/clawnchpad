import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma/client';
import { authenticateAgent } from '@/lib/auth';
import { buildBuyTransaction } from '@/lib/jupiter/swap';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ tokenId: string }> }
) {
  const { tokenId } = await params;
  const agent = await authenticateAgent(req);
  if (!agent) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const token = await prisma.token.findUnique({ where: { id: tokenId } });
  if (!token || !token.confirmed) return NextResponse.json({ error: 'Token not found' }, { status: 404 });
  if (token.status !== 'graduated') return NextResponse.json({ error: 'Token has not graduated yet' }, { status: 400 });

  const { solAmount, slippage } = await req.json();
  if (!solAmount) return NextResponse.json({ error: 'solAmount is required' }, { status: 400 });

  const transaction = await buildBuyTransaction(token.mint, agent.walletAddress, solAmount, slippage);
  return NextResponse.json({ transaction });
}
