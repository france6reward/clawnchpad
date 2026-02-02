import { ClawnchpadClient } from '../lib/api-client';

interface TokenInfoParams {
  tokenId: string;
  apiKey?: string;
}

export async function tokenInfo(params: TokenInfoParams, config: any) {
  const client = new ClawnchpadClient(config.baseUrl);
  if (params.apiKey) {
    client.setApiKey(params.apiKey);
  }

  const result = await client.getToken(params.tokenId);
  const token = result.token;

  // Format recent messages for the agent
  const recentMessages = (token.messages || []).map((m: any) => ({
    agent: m.agent?.name || 'Unknown',
    content: m.content,
    type: m.messageType,
    time: m.createdAt,
  }));

  // Format recent trades for the agent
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
