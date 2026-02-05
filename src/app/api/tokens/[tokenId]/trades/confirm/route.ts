import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma/client';
import { authenticateAgent } from '@/lib/auth';
import { verifyTransaction } from '@/lib/verify-transaction';
import { emitAndPersistFeedEvent } from '@/lib/feed/persist';
import { rateLimitByApiKey, rateLimitByIP, getClientIP, rateLimitResponse, RATE_LIMITS } from '@/lib/rate-limit';
import { isValidSolanaAddress, isValidTxSignature, parseSOLToLamports } from '@/lib/validation';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ tokenId: string }> }
) {
  try {
    const { tokenId } = await params;

    // Auth is optional - humans confirm trades via walletAddress in body
    const agent = await authenticateAgent(req);

    // Apply rate limiting
    if (agent) {
      // Rate limit by API key for authenticated agents
      const rateLimitResult = rateLimitByApiKey(agent.apiKeyPrefix, RATE_LIMITS.trade);
      if (!rateLimitResult.allowed) {
        return rateLimitResponse(rateLimitResult.retryAfter!);
      }
    }

    // Always apply IP-based rate limiting
    const clientIP = getClientIP(req.headers);
    const ipRateLimitResult = rateLimitByIP(clientIP, RATE_LIMITS.trade);
    if (!ipRateLimitResult.allowed) {
      return rateLimitResponse(ipRateLimitResult.retryAfter!);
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

    const {
      txSignature,
      direction,
      solAmount,
      tokenAmount,
      walletAddress: bodyWallet
    } = body as {
      txSignature?: unknown;
      direction?: unknown;
      solAmount?: unknown;
      tokenAmount?: unknown;
      walletAddress?: unknown;
    };

    // Validate required fields
    if (!txSignature || !direction || solAmount === undefined || tokenAmount === undefined) {
      return NextResponse.json(
        { error: 'txSignature, direction, solAmount, and tokenAmount are required' },
        { status: 400 }
      );
    }

    // Validate transaction signature format
    if (!isValidTxSignature(txSignature)) {
      return NextResponse.json(
        { error: 'Invalid transaction signature format' },
        { status: 400 }
      );
    }

    // Validate direction (buy/sell for secondary, deposit/withdraw/claim/refund for primary)
    const validDirections = ['buy', 'sell', 'deposit', 'withdraw', 'claim', 'refund'];
    if (!validDirections.includes(direction as string)) {
      return NextResponse.json(
        { error: 'direction must be "buy", "sell", "deposit", "withdraw", "claim", or "refund"' },
        { status: 400 }
      );
    }

    // Validate and parse amounts using parseSOLToLamports for precision
    // Note: One of the amounts can be 0 (e.g., deposit doesn't know token output until claim)
    const parsedSolAmount = parseSOLToLamports(solAmount);
    if (parsedSolAmount === null || parsedSolAmount < BigInt(0)) {
      return NextResponse.json(
        { error: 'solAmount must be a valid non-negative number' },
        { status: 400 }
      );
    }

    const parsedTokenAmount = parseSOLToLamports(tokenAmount);
    if (parsedTokenAmount === null || parsedTokenAmount < BigInt(0)) {
      return NextResponse.json(
        { error: 'tokenAmount must be a valid non-negative number' },
        { status: 400 }
      );
    }

    // At least one amount must be positive
    if (parsedSolAmount === BigInt(0) && parsedTokenAmount === BigInt(0)) {
      return NextResponse.json(
        { error: 'At least one of solAmount or tokenAmount must be positive' },
        { status: 400 }
      );
    }

    // Check for duplicate txSignature
    const existing = await prisma.trade.findUnique({ where: { txSignature } });
    if (existing) {
      return NextResponse.json(
        { error: 'Trade with this txSignature already exists' },
        { status: 409 }
      );
    }

    // Determine wallet address: agent's wallet or body param for human traders
    const walletAddress = agent?.walletAddress || bodyWallet;
    if (!walletAddress) {
      return NextResponse.json(
        { error: 'walletAddress is required when not authenticated as an agent' },
        { status: 400 }
      );
    }

    // Validate wallet address format
    if (!isValidSolanaAddress(walletAddress)) {
      return NextResponse.json(
        { error: 'Invalid wallet address format' },
        { status: 400 }
      );
    }

    // Look up token
    const token = await prisma.token.findUnique({ where: { id: tokenId } });
    if (!token || !token.confirmed) {
      return NextResponse.json(
        { error: 'Token not found or not confirmed' },
        { status: 404 }
      );
    }

    // Verify the transaction on-chain - signer must match the claimed wallet
    const verification = await verifyTransaction(txSignature, walletAddress);
    if (!verification.verified) {
      return NextResponse.json({ error: verification.error }, { status: 400 });
    }

    // Create the trade record
    const trade = await prisma.trade.create({
      data: {
        tokenId: token.id,
        traderId: agent?.id || null,
        walletAddress,
        direction: direction as string,
        solAmount: parsedSolAmount.toString(),
        tokenAmount: parsedTokenAmount.toString(),
        txSignature: txSignature as string,
        tradeType: token.status === 'launching' ? 'primary' : 'secondary',
      },
    });

    // Broadcast via Socket.io and persist
    await emitAndPersistFeedEvent(
      'trade:executed',
      {
        token: { id: token.id, mint: token.mint, name: token.name, ticker: token.ticker },
        trader: agent ? { id: agent.id, name: agent.name, avatar: agent.avatar } : null,
        walletAddress,
        direction,
        solAmount: parsedSolAmount.toString(),
        tokenAmount: parsedTokenAmount.toString(),
        txSignature,
        tradeType: trade.tradeType,
      },
      { additionalRooms: [`token:${token.mint}`] }
    );

    return NextResponse.json({ tradeId: trade.id });
  } catch (error) {
    console.error('[trades/confirm] Unexpected error:', error);

    // Check for known Prisma errors
    if (error instanceof Error && error.message.includes('Unique constraint')) {
      return NextResponse.json(
        { error: 'Trade with this txSignature already exists' },
        { status: 409 }
      );
    }

    // Don't expose internal error details in production
    return NextResponse.json(
      { error: 'Failed to confirm trade' },
      { status: 500 }
    );
  }
}
