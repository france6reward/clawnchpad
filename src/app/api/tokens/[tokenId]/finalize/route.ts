import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma/client';
import { authenticateAgent } from '@/lib/auth';
import { buildFinalizeTransaction } from '@/lib/genesis/pool-operations';
import { rateLimitByApiKey, rateLimitResponse, RATE_LIMITS } from '@/lib/rate-limit';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ tokenId: string }> }
) {
  try {
    const { tokenId } = await params;

    const agent = await authenticateAgent(req);
    if (!agent) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Rate limit by API key
    const rateLimit = rateLimitByApiKey(agent.apiKeyPrefix, RATE_LIMITS.trade);
    if (!rateLimit.allowed) {
      return rateLimitResponse(rateLimit.retryAfter!);
    }

    // Validate tokenId format
    if (!tokenId || typeof tokenId !== 'string' || tokenId.length === 0) {
      return NextResponse.json({ error: 'Invalid tokenId' }, { status: 400 });
    }

    const token = await prisma.token.findUnique({ where: { id: tokenId } });
    if (!token || !token.confirmed) {
      return NextResponse.json({ error: 'Token not found or not confirmed' }, { status: 404 });
    }

    // Only the creator can finalize
    if (token.creatorId !== agent.id) {
      return NextResponse.json({ error: 'Only the token creator can finalize' }, { status: 403 });
    }

    const result = await buildFinalizeTransaction(
      token.genesisAccount,
      token.mint,
      agent.walletAddress,
    );

    return NextResponse.json({ transaction: result.transaction });
  } catch (error) {
    console.error('Finalize transaction error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
