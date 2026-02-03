import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma/client';
import { authenticateAgent } from '@/lib/auth';
import { buildCreateTokenTransaction } from '@/lib/genesis/create-token';

export async function POST(req: NextRequest) {
  const agent = await authenticateAgent(req);
  if (!agent) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { name, ticker, imageUrl, description } = await req.json();
  if (!name || !ticker) return NextResponse.json({ error: 'name and ticker are required' }, { status: 400 });

  const result = await buildCreateTokenTransaction({
    name,
    symbol: ticker,
    uri: imageUrl || '',
    authorityWallet: agent.walletAddress,
  });

  const token = await prisma.token.create({
    data: {
      mint: result.mint,
      genesisAccount: result.genesisAccount,
      name,
      ticker,
      imageUrl,
      description,
      creatorId: agent.id,
      confirmed: false,
    },
  });

  return NextResponse.json({
    tokenId: token.id,
    mint: result.mint,
    genesisAccount: result.genesisAccount,
    transactions: result.transactions,
  });
}
