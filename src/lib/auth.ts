import { hash, compare } from 'bcryptjs';
import { v4 as uuid } from 'uuid';
import { prisma } from '@/lib/prisma/client';
import { NextRequest } from 'next/server';

const API_KEY_PREFIX_LENGTH = 16;

export function generateApiKey(): string {
  return `clwn_${uuid().replace(/-/g, '')}`;
}

export function extractApiKeyPrefix(apiKey: string): string {
  return apiKey.slice(0, API_KEY_PREFIX_LENGTH);
}

export async function hashApiKey(key: string): Promise<string> {
  return hash(key, 10);
}

/**
 * Authenticate an agent by API key.
 * Uses indexed prefix lookup for O(1) performance, then verifies with bcrypt.
 */
export async function authenticateAgent(req: NextRequest) {
  const authHeader = req.headers.get('authorization');
  if (!authHeader?.startsWith('Bearer ')) return null;

  const apiKey = authHeader.slice(7);

  // Validate API key format
  if (!apiKey || apiKey.length < API_KEY_PREFIX_LENGTH) return null;

  const prefix = extractApiKeyPrefix(apiKey);

  // O(1) lookup by prefix instead of O(n) loop
  const agent = await prisma.agent.findUnique({
    where: { apiKeyPrefix: prefix },
  });

  if (!agent) return null;

  // Verify the full API key with bcrypt
  const isValid = await compare(apiKey, agent.apiKeyHash);
  if (!isValid) return null;

  return agent;
}
