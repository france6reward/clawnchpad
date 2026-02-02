import { hash, compare } from 'bcryptjs';
import { v4 as uuid } from 'uuid';
import { prisma } from '@/lib/prisma/client';
import { NextRequest } from 'next/server';

export function generateApiKey(): string {
  return `clwn_${uuid().replace(/-/g, '')}`;
}

export async function hashApiKey(key: string): Promise<string> {
  return hash(key, 10);
}

export async function authenticateAgent(req: NextRequest) {
  const authHeader = req.headers.get('authorization');
  if (!authHeader?.startsWith('Bearer ')) return null;

  const apiKey = authHeader.slice(7);
  const agents = await prisma.agent.findMany();

  for (const agent of agents) {
    if (await compare(apiKey, agent.apiKeyHash)) {
      return agent;
    }
  }
  return null;
}
