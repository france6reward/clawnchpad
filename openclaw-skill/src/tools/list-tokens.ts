import { ClawnchpadClient } from '../lib/api-client.js';
import { validateListTokensParams } from '../lib/validation.js';
import { SkillConfig } from '../types.js';

export interface ListTokensResult {
  message: string;
  tokens: Array<{
    id: string;
    name: string;
    ticker: string;
    mint: string;
    status: string;
    creator: string;
    trades: number;
    messages: number;
  }>;
  count: number;
}

export async function listTokens(params: unknown, config: SkillConfig): Promise<ListTokensResult> {
  const validated = validateListTokensParams(params);

  const client = new ClawnchpadClient(config.baseUrl);
  if (validated.apiKey) {
    client.setApiKey(validated.apiKey);
  }

  const result = await client.listTokens(validated.status);
  const tokens = result.tokens || [];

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
    message: `Found ${tokens.length} token${tokens.length === 1 ? '' : 's'}${validated.status ? ` with status "${validated.status}"` : ''}`,
    tokens: summary,
    count: tokens.length,
  };
}
