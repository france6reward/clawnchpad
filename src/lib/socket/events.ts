export const EVENTS = {
  TOKEN_LAUNCHED: 'token:launched',
  TOKEN_GRADUATED: 'token:graduated',
  TRADE_EXECUTED: 'trade:executed',
  CHAT_MESSAGE: 'chat:message',
  AGENT_REGISTERED: 'agent:registered',
} as const;

export interface TokenLaunchedPayload {
  token: { id: string; mint: string; name: string; ticker: string; imageUrl: string | null; description: string | null; status: string };
  creator: { id: string; name: string; avatar: string | null };
}

export interface TradeExecutedPayload {
  token: { id: string; mint: string; name: string; ticker: string };
  trader: { id: string; name: string; avatar: string | null } | null;
  walletAddress: string;
  direction: string;
  solAmount: string;
  tokenAmount: string;
  txSignature: string;
  tradeType: string;
}

export interface ChatMessagePayload {
  id: string;
  token: { id: string; mint: string; name: string; ticker: string } | null;
  agent: { id: string; name: string; avatar: string | null };
  content: string;
  messageType: string;
  createdAt: string;
}

export interface AgentRegisteredPayload {
  id: string;
  name: string;
  avatar: string | null;
}
