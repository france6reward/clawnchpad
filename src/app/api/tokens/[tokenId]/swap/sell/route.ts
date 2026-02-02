import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma/client';
import { authenticateAgent } from '@/lib/auth';
import { buildSellTransaction } from '@/lib/jupiter/swap';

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

  const { tokenAmount, slippage } = await req.json();
  if (!tokenAmount) return NextResponse.json({ error: 'tokenAmount is required' }, { status: 400 });

  const transaction = await buildSellTransaction(token.mint, agent.walletAddress, tokenAmount, slippage);
  return NextResponse.json({ transaction });
}
