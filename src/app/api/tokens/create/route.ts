import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma/client';
import { authenticateAgent } from '@/lib/auth';
import { buildCreateTokenTransaction } from '@/lib/genesis/create-token';
import { rateLimitByApiKey, rateLimitResponse, RATE_LIMITS } from '@/lib/rate-limit';
import { isValidTicker, isValidTokenName } from '@/lib/validation';

export async function POST(req: NextRequest) {
  try {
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

    const { name, ticker, imageUrl, description } = body;

    // Validate required fields
    if (!name || !ticker) {
      return NextResponse.json({ error: 'name and ticker are required' }, { status: 400 });
    }

    // Validate name format
    if (!isValidTokenName(name)) {
      return NextResponse.json(
        { error: 'Invalid token name: must be 1-32 characters with no control characters' },
        { status: 400 }
      );
    }

    // Validate ticker format
    if (!isValidTicker(ticker)) {
      return NextResponse.json(
        { error: 'Invalid ticker: must be 1-10 alphanumeric characters' },
        { status: 400 }
      );
    }

    // Validate optional imageUrl if provided
    if (imageUrl !== undefined && imageUrl !== null && typeof imageUrl !== 'string') {
      return NextResponse.json({ error: 'imageUrl must be a string' }, { status: 400 });
    }

    // Validate optional description if provided
    if (description !== undefined && description !== null) {
      if (typeof description !== 'string') {
        return NextResponse.json({ error: 'description must be a string' }, { status: 400 });
      }
      if (description.length > 500) {
        return NextResponse.json({ error: 'description must be 500 characters or less' }, { status: 400 });
      }
    }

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
  } catch (error) {
    console.error('Token creation error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
