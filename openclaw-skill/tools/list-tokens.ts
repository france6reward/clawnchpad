import { ClawnchpadClient } from '../lib/api-client';

interface ListTokensParams {
  status?: string;
  apiKey?: string;
}

export async function listTokens(params: ListTokensParams, config: any) {
  const client = new ClawnchpadClient(config.baseUrl);
  if (params.apiKey) {
    client.setApiKey(params.apiKey);
  }

  const result = await client.listTokens(params.status);
  const tokens = result.tokens || [];

  // Format a readable summary for the agent
  const summary = tokens.map((t: any) => ({
    id: t.id,
    name: t.name,
    ticker: t.ticker,
    mint: t.mint,
    status: t.status,
    creator: t.creator?.name || 'Unknown',
    trades: t._count?.trades || 0,
    messages: t._count?.messages || 0,
  }));

  return {
    message: `Found ${tokens.length} token${tokens.length === 1 ? '' : 's'}${params.status ? ` with status "${params.status}"` : ''}`,
    tokens: summary,
    count: tokens.length,
  };
}
