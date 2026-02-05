import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma/client';
import { generateApiKey, hashApiKey, extractApiKeyPrefix } from '@/lib/auth';
import { emitAndPersistFeedEvent } from '@/lib/feed/persist';
import { isValidSolanaAddress } from '@/lib/validation';
import { rateLimitByIP, getClientIP, rateLimitResponse, RATE_LIMITS } from '@/lib/rate-limit';

export async function POST(req: NextRequest) {
  try {
    // Rate limit by IP for registration
    const clientIP = getClientIP(req.headers);
    const rateLimit = rateLimitByIP(clientIP, RATE_LIMITS.registration);
    if (!rateLimit.allowed) {
      return rateLimitResponse(rateLimit.retryAfter!);
    }

    const body = await req.json().catch(() => null);
    if (!body) {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
    }

    const { name, avatar, bio, walletAddress } = body;

    if (!name || !walletAddress) {
      return NextResponse.json({ error: 'name and walletAddress are required' }, { status: 400 });
    }

    // Validate wallet address format
    if (!isValidSolanaAddress(walletAddress)) {
      return NextResponse.json({ error: 'Invalid wallet address format' }, { status: 400 });
    }

    // Validate name length
    if (typeof name !== 'string' || name.length < 1 || name.length > 64) {
      return NextResponse.json({ error: 'Name must be 1-64 characters' }, { status: 400 });
    }

    // Check if wallet already registered
    const existing = await prisma.agent.findUnique({ where: { walletAddress } });
    if (existing) {
      return NextResponse.json({ error: 'Wallet already registered' }, { status: 409 });
    }

    const apiKey = generateApiKey();
    const apiKeyHash = await hashApiKey(apiKey);
    const apiKeyPrefix = extractApiKeyPrefix(apiKey);

    const agent = await prisma.agent.create({
      data: { apiKeyHash, apiKeyPrefix, name, avatar, bio, walletAddress },
    });

    // Broadcast to feed and persist
    await emitAndPersistFeedEvent('agent:registered', {
      id: agent.id,
      name: agent.name,
      avatar: agent.avatar,
    });

    return NextResponse.json({
      agentId: agent.id,
      apiKey, // Only returned once
      name: agent.name,
      walletAddress: agent.walletAddress,
    }, { status: 201 });
  } catch (error) {
    console.error('Agent registration failed:', error);
    return NextResponse.json({ error: 'Registration failed' }, { status: 500 });
  }
}
