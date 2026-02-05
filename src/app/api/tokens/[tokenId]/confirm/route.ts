import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma/client';
import { authenticateAgent } from '@/lib/auth';
import { verifyTransaction } from '@/lib/verify-transaction';
import { getIO } from '@/server/socket/handlers';
import { EVENTS } from '@/lib/socket/events';
import { GENESIS_PROGRAM_ID } from '@metaplex-foundation/genesis';
import { rateLimitByApiKey, rateLimitResponse, RATE_LIMITS } from '@/lib/rate-limit';
import { isValidTxSignature } from '@/lib/validation';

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

    // Parse JSON body safely
    const body = await req.json().catch(() => null);
    if (!body) {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
    }

    // Support both single signature (legacy) and array of signatures
    const txSignatures: string[] = body.txSignatures || (body.txSignature ? [body.txSignature] : []);
    if (txSignatures.length === 0) {
      return NextResponse.json({ error: 'txSignatures or txSignature is required' }, { status: 400 });
    }

    // Validate all signatures format
    for (const sig of txSignatures) {
      if (!isValidTxSignature(sig)) {
        return NextResponse.json(
          { error: `Invalid transaction signature format: ${sig}` },
          { status: 400 }
        );
      }
    }

    // Validate tokenId format (basic UUID check)
    if (!tokenId || typeof tokenId !== 'string' || tokenId.length === 0) {
      return NextResponse.json({ error: 'Invalid tokenId' }, { status: 400 });
    }

    const token = await prisma.token.findUnique({ where: { id: tokenId } });
    if (!token || token.creatorId !== agent.id) {
      return NextResponse.json({ error: 'Token not found' }, { status: 404 });
    }

    // Verify all transactions on-chain
    for (const txSignature of txSignatures) {
      const verification = await verifyTransaction(txSignature, agent.walletAddress, GENESIS_PROGRAM_ID);
      if (!verification.verified) {
        return NextResponse.json(
          { error: `Transaction ${txSignature} verification failed: ${verification.error}` },
          { status: 400 }
        );
      }
    }

    const updated = await prisma.token.update({
      where: { id: token.id },
      data: { confirmed: true },
    });

    try {
      const io = getIO();
      io.to('feed').emit(EVENTS.TOKEN_LAUNCHED, {
        token: {
          id: updated.id,
          mint: updated.mint,
          name: updated.name,
          ticker: updated.ticker,
          imageUrl: updated.imageUrl,
          description: updated.description,
          status: updated.status,
        },
        creator: { id: agent.id, name: agent.name, avatar: agent.avatar },
      });
    } catch (err) {
      console.error('WebSocket broadcast failed:', err);
    }

    return NextResponse.json({ confirmed: true, tokenId: updated.id });
  } catch (error) {
    console.error('Token confirmation error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
