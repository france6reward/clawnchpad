import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma/client';
import { buildWithdrawTransaction } from '@/lib/genesis/pool-operations';
import { rateLimitByIP, getClientIP, rateLimitResponse, RATE_LIMITS } from '@/lib/rate-limit';
import { isValidSolanaAddress, parseSOLToLamports } from '@/lib/validation';

/**
 * POST /api/tokens/[tokenId]/pool/human-withdraw
 *
 * Public endpoint for human withdrawals via wallet adapter.
 * Accepts { solAmount, walletAddress } without requiring API key auth.
 * Returns an unsigned transaction (base64) for the frontend to sign and submit.
 */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ tokenId: string }> }
) {
  try {
    const { tokenId } = await params;

    // Rate limit by IP address
    const clientIP = getClientIP(req.headers);
    const rateLimit = rateLimitByIP(clientIP, RATE_LIMITS.trade);
    if (!rateLimit.allowed) {
      return rateLimitResponse(rateLimit.retryAfter!);
    }

    // Parse JSON body with error handling
    const body = await req.json().catch(() => null);
    if (!body) {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
    }

    const { solAmount, walletAddress } = body;

    if (solAmount === undefined || solAmount === null || !walletAddress) {
      return NextResponse.json(
        { error: 'solAmount and walletAddress are required' },
        { status: 400 }
      );
    }

    // Validate wallet address
    if (!isValidSolanaAddress(walletAddress)) {
      return NextResponse.json(
        { error: 'Invalid wallet address format' },
        { status: 400 }
      );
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
        { error: 'Token is not in launching status - withdraw is only available during launch phase' },
        { status: 400 }
      );
    }

    const result = await buildWithdrawTransaction(
      token.genesisAccount,
      token.mint,
      walletAddress,
      amountLamports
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
