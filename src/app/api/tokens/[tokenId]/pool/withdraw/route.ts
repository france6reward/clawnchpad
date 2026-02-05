import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma/client';
import { authenticateAgent } from '@/lib/auth';
import { buildWithdrawTransaction } from '@/lib/genesis/pool-operations';
import { rateLimitByApiKey, rateLimitResponse, RATE_LIMITS } from '@/lib/rate-limit';
import { parseSOLToLamports } from '@/lib/validation';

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

    // Parse JSON body with error handling
    const body = await req.json().catch(() => null);
    if (!body) {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
    }

    const { solAmount } = body;
    if (solAmount === undefined || solAmount === null) {
      return NextResponse.json({ error: 'solAmount is required' }, { status: 400 });
    }

    // Parse and validate SOL amount
    const amountLamports = parseSOLToLamports(solAmount);
    if (amountLamports === null || amountLamports <= BigInt(0)) {
      return NextResponse.json(
        { error: 'solAmount must be a valid positive number' },
        { status: 400 }
      );
    }

    const token = await prisma.token.findUnique({ where: { id: tokenId } });
    if (!token || !token.confirmed) {
      return NextResponse.json(
        { error: 'Token not found or not confirmed' },
        { status: 404 }
      );
    }
    if (token.status !== 'launching') {
      return NextResponse.json(
        { error: 'Token is not in launching status' },
        { status: 400 }
      );
    }

    const result = await buildWithdrawTransaction(
      token.genesisAccount,
      token.mint,
      agent.walletAddress,
      amountLamports,
    );

    return NextResponse.json({ transaction: result.transaction });
  } catch (error) {
    console.error('Failed to build withdraw transaction:', error);
    return NextResponse.json(
      { error: 'Failed to build withdraw transaction' },
      { status: 500 }
    );
  }
}
