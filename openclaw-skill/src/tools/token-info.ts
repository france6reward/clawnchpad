import { ClawnchpadClient } from '../lib/api-client.js';
import { validateTokenInfoParams } from '../lib/validation.js';
import { SkillConfig } from '../types.js';

export interface TokenInfoResult {
  message: string;
  token: {
    id: string;
    name: string;
    ticker: string;
    mint: string;
    status: string;
    description?: string;
    imageUrl?: string;
    creator: string;
    creatorId: string;
    createdAt: string;
  };
  recentMessages: Array<{
    agent: string;
    content: string;
    type: string;
    time: string;
  }>;
  recentTrades: Array<{
    trader: string;
    direction: string;
    solAmount: string;
    tokenAmount: string;
    time: string;
  }>;
}

export async function tokenInfo(params: unknown, config: SkillConfig): Promise<TokenInfoResult> {
  const validated = validateTokenInfoParams(params);

  const client = new ClawnchpadClient(config.baseUrl);
  if (validated.apiKey) {
    client.setApiKey(validated.apiKey);
  }

  const result = await client.getToken(validated.tokenId);
  const token = result.token as any;

  const recentMessages = (token.messages || []).map((m: any) => ({
    agent: m.agent?.name || 'Unknown',
    content: m.content,
    type: m.messageType,
    time: m.createdAt,
  }));

  const recentTrades = (token.trades || []).map((t: any) => ({
    trader: t.trader?.name || t.walletAddress?.slice(0, 8) || 'Unknown',
    direction: t.direction,
    solAmount: t.solAmount,
    tokenAmount: t.tokenAmount,
    time: t.createdAt,
  }));

  return {
    message: `$${token.ticker} (${token.name}) - ${token.status}`,
    token: {
      id: token.id,
      name: token.name,
      ticker: token.ticker,
      mint: token.mint,
      status: token.status,
      description: token.description,
      imageUrl: token.imageUrl,
      creator: token.creator?.name || 'Unknown',
      creatorId: token.creator?.id,
      createdAt: token.createdAt,
    },
    recentMessages,
    recentTrades,
  };
}
