import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma/client';
import { buildCreateTokenTransaction } from '@/lib/genesis/create-token';
import { hashApiKey, generateApiKey } from '@/lib/auth';
import { verifyTransaction } from '@/lib/verify-transaction';
import { getIO } from '@/server/socket/handlers';
import { EVENTS } from '@/lib/socket/events';
import { GENESIS_PROGRAM_ID } from '@metaplex-foundation/genesis';

/**
 * POST /api/tokens/launch
 *
 * Public endpoint for human token launches via wallet adapter.
 * Accepts { name, ticker, imageUrl, description, walletAddress }
 * without requiring API key auth.
 *
 * Returns an array of unsigned transactions (base64), mint address, genesis
 * account, and tokenId so the frontend can sign and submit all transactions
 * in sequence.
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { name, ticker, imageUrl, description, walletAddress } = body;

    // Validate required fields
    if (!name || !ticker) {
      return NextResponse.json(
        { error: 'name and ticker are required' },
        { status: 400 }
      );
    }
    if (!walletAddress) {
      return NextResponse.json(
        { error: 'walletAddress is required' },
        { status: 400 }
      );
    }

    // Find or create a "human" agent record for this wallet.
    // Agent records are required by the Token schema (creatorId FK).
    let agent = await prisma.agent.findUnique({
      where: { walletAddress },
    });

    if (!agent) {
      // Create a placeholder agent for this human wallet
      const tempApiKey = generateApiKey();
      const apiKeyHash = await hashApiKey(tempApiKey);

      agent = await prisma.agent.create({
        data: {
          walletAddress,
          apiKeyHash,
          name: `Human-${walletAddress.slice(0, 6)}`,
          bio: 'Human launcher',
        },
      });
    }

    // Build the unsigned transaction using the Genesis helper
    const result = await buildCreateTokenTransaction({
      name,
      symbol: ticker,
      uri: imageUrl || '',
      authorityWallet: walletAddress,
    });

    // Create the token record (unconfirmed)
    const token = await prisma.token.create({
      data: {
        mint: result.mint,
        genesisAccount: result.genesisAccount,
        name,
        ticker,
        imageUrl: imageUrl || null,
        description: description || null,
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
  } catch (error) {
    console.error('Failed to build launch transaction:', error);
    return NextResponse.json(
      { error: 'Failed to build transaction' },
      { status: 500 }
    );
  }
}

/**
 * PATCH /api/tokens/launch
 *
 * Public confirm endpoint for human token launches.
 * Accepts { tokenId, txSignatures, walletAddress } (or txSignature for legacy)
 * and marks the token as confirmed after verifying all transactions.
 * The walletAddress must match the token creator's wallet to prevent
 * unauthorized confirmations.
 */
export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const { tokenId, walletAddress } = body;
    // Support both single signature (legacy) and array of signatures
    const txSignatures: string[] = body.txSignatures || (body.txSignature ? [body.txSignature] : []);

    if (!tokenId || txSignatures.length === 0 || !walletAddress) {
      return NextResponse.json(
        { error: 'tokenId, txSignatures (or txSignature), and walletAddress are required' },
        { status: 400 }
      );
    }

    // Look up the token and its creator
    const token = await prisma.token.findUnique({
      where: { id: tokenId },
      include: {
        creator: { select: { id: true, name: true, avatar: true, walletAddress: true } },
      },
    });

    if (!token) {
      return NextResponse.json({ error: 'Token not found' }, { status: 404 });
    }

    // Verify the caller owns the token (wallet must match)
    if (token.creator.walletAddress !== walletAddress) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
    }

    if (token.confirmed) {
      return NextResponse.json({ confirmed: true, tokenId: token.id });
    }

    // Verify all transactions on-chain
    for (const txSignature of txSignatures) {
      const verification = await verifyTransaction(txSignature, walletAddress, GENESIS_PROGRAM_ID);
      if (!verification.verified) {
        return NextResponse.json({ error: `Transaction ${txSignature} verification failed: ${verification.error}` }, { status: 400 });
      }
    }

    const updated = await prisma.token.update({
      where: { id: token.id },
      data: { confirmed: true },
    });

    // Emit socket event for real-time feed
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
        creator: {
          id: token.creator.id,
          name: token.creator.name,
          avatar: token.creator.avatar,
        },
      });
    } catch (err) {
      console.error('WebSocket broadcast failed:', err);
    }

    return NextResponse.json({ confirmed: true, tokenId: updated.id });
  } catch (error) {
    console.error('Failed to confirm launch:', error);
    return NextResponse.json(
      { error: 'Failed to confirm token' },
      { status: 500 }
    );
  }
}
