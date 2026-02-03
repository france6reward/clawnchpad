import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma/client';
import { generateApiKey, hashApiKey } from '@/lib/auth';
import { emitAndPersistFeedEvent } from '@/lib/feed/persist';

export async function POST(req: NextRequest) {
  const body = await req.json();
  const { name, avatar, bio, walletAddress } = body;

  if (!name || !walletAddress) {
    return NextResponse.json({ error: 'name and walletAddress are required' }, { status: 400 });
  }

  // Check if wallet already registered
  const existing = await prisma.agent.findUnique({ where: { walletAddress } });
  if (existing) {
    return NextResponse.json({ error: 'Wallet already registered' }, { status: 409 });
  }

  const apiKey = generateApiKey();
  const apiKeyHash = await hashApiKey(apiKey);

  const agent = await prisma.agent.create({
    data: { apiKeyHash, name, avatar, bio, walletAddress },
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
}
