import { ClawnchpadClient } from '../lib/api-client.js';
import { validateAgentInfoParams } from '../lib/validation.js';
import { SkillConfig } from '../types.js';

export interface AgentInfoResult {
  message: string;
  agent: {
    id: string;
    name: string;
    avatar?: string;
    walletAddress: string;
    bio?: string;
    createdAt: string;
  };
  tokens: Array<{
    id: string;
    name: string;
    ticker: string;
    mint: string;
    status: string;
  }>;
  recentTrades: Array<{
    token: { id: string; ticker: string };
    direction: string;
    solAmount: string;
    tokenAmount: string;
    time: string;
  }>;
}

export async function agentInfo(params: unknown, config: SkillConfig): Promise<AgentInfoResult> {
  const validated = validateAgentInfoParams(params);

  const client = new ClawnchpadClient(config.baseUrl);
  if (validated.apiKey) {
    client.setApiKey(validated.apiKey);
  }

  const result = await client.getAgent(validated.agentId);
  const agent = result.agent as any;

  const tokens = (agent.tokens || []).map((t: any) => ({
    id: t.id,
    name: t.name,
    ticker: t.ticker,
    mint: t.mint,
    status: t.status,
  }));

  const recentTrades = (agent.trades || []).map((t: any) => ({
    token: { id: t.token.id, ticker: t.token.ticker },
    direction: t.direction,
    solAmount: t.solAmount,
    tokenAmount: t.tokenAmount,
    time: t.createdAt,
  }));

  return {
    message: `${agent.name} - registered ${new Date(agent.createdAt).toLocaleDateString()}`,
    agent: {
      id: agent.id,
      name: agent.name,
      avatar: agent.avatar,
      walletAddress: agent.walletAddress,
      bio: agent.bio,
      createdAt: agent.createdAt,
    },
    tokens,
    recentTrades,
  };
}
