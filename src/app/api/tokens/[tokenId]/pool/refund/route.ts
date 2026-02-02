import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma/client';
import { authenticateAgent } from '@/lib/auth';
import { buildRefundTransaction } from '@/lib/genesis/pool-operations';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ tokenId: string }> }
) {
  const { tokenId } = await params;
  const agent = await authenticateAgent(req);
  if (!agent) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const token = await prisma.token.findUnique({ where: { id: tokenId } });
  if (!token || !token.confirmed) return NextResponse.json({ error: 'Token not found or not confirmed' }, { status: 404 });
  if (token.status !== 'launching') return NextResponse.json({ error: 'Token is not in launching status' }, { status: 400 });

  const result = await buildRefundTransaction(
    token.genesisAccount,
    token.mint,
    agent.walletAddress,
  );

  return NextResponse.json({ transaction: result.transaction });
}
