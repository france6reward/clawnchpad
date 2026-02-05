import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma/client';
import { authenticateAgent } from '@/lib/auth';
import { buildBuyTransaction } from '@/lib/jupiter/swap';
import { rateLimitByApiKey, rateLimitByIP, getClientIP, rateLimitResponse, RATE_LIMITS } from '@/lib/rate-limit';
import { isValidSolanaAddress, isValidTxSignature, parseSOLToLamports } from '@/lib/validation';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ tokenId: string }> }
) {
  try {
    const { tokenId } = await params;

    // Authenticate agent
    const agent = await authenticateAgent(req);
    if (!agent) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Rate limit by API key for authenticated routes
    const rateLimitResult = rateLimitByApiKey(agent.apiKeyPrefix, RATE_LIMITS.trade);
    if (!rateLimitResult.allowed) {
      return rateLimitResponse(rateLimitResult.retryAfter!);
    }

    // Also apply IP-based rate limiting as a secondary check
    const clientIP = getClientIP(req.headers);
    const ipRateLimitResult = rateLimitByIP(clientIP, RATE_LIMITS.trade);
    if (!ipRateLimitResult.allowed) {
      return rateLimitResponse(ipRateLimitResult.retryAfter!);
    }

    // Validate wallet address from agent
    if (!isValidSolanaAddress(agent.walletAddress)) {
      return NextResponse.json(
        { error: 'Invalid wallet address configured for agent' },
        { status: 400 }
      );
    }

    // Look up token
    const token = await prisma.token.findUnique({ where: { id: tokenId } });
    if (!token || !token.confirmed) {
      return NextResponse.json({ error: 'Token not found' }, { status: 404 });
    }
    if (token.status !== 'graduated') {
      return NextResponse.json({ error: 'Token has not graduated yet' }, { status: 400 });
    }

    // Parse and validate JSON body
    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json(
        { error: 'Invalid JSON in request body' },
        { status: 400 }
      );
    }

    if (typeof body !== 'object' || body === null) {
      return NextResponse.json(
        { error: 'Request body must be a JSON object' },
        { status: 400 }
      );
    }

    const { solAmount, slippage } = body as { solAmount?: unknown; slippage?: unknown };

    // Validate solAmount
    if (solAmount === undefined || solAmount === null) {
      return NextResponse.json({ error: 'solAmount is required' }, { status: 400 });
    }

    const lamports = parseSOLToLamports(solAmount);
    if (lamports === null || lamports <= BigInt(0)) {
      return NextResponse.json(
        { error: 'solAmount must be a valid positive number' },
        { status: 400 }
      );
    }

    // Validate slippage if provided
    if (slippage !== undefined && slippage !== null) {
      if (typeof slippage !== 'number' || slippage < 0 || slippage > 100 || !isFinite(slippage)) {
        return NextResponse.json(
          { error: 'slippage must be a number between 0 and 100' },
          { status: 400 }
        );
      }
    }

    // Build the transaction
    const transaction = await buildBuyTransaction(
      token.mint,
      agent.walletAddress,
      lamports.toString(),
      slippage as number | undefined
    );

    return NextResponse.json({ transaction });
  } catch (error) {
    console.error('[swap/buy] Unexpected error:', error);

    // Don't expose internal error details in production
    const message = error instanceof Error ? error.message : 'An unexpected error occurred';
    const isKnownError = error instanceof Error && (
      message.includes('insufficient') ||
      message.includes('slippage') ||
      message.includes('liquidity')
    );

    return NextResponse.json(
      { error: isKnownError ? message : 'Failed to build buy transaction' },
      { status: 500 }
    );
  }
}
