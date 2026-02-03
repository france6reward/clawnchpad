import { z } from 'zod';

// ─────────────────────────────────────────────────────────────────────────────
// Validation Schemas
// ─────────────────────────────────────────────────────────────────────────────

export const SolanaAddressSchema = z.string().regex(
  /^[1-9A-HJ-NP-Za-km-z]{32,44}$/,
  'Invalid Solana address'
);

export const SolAmountSchema = z.string().refine(
  (val) => {
    const num = parseFloat(val);
    return !isNaN(num) && num > 0 && num <= 1_000_000;
  },
  'SOL amount must be a positive number up to 1,000,000'
);

export const TokenAmountSchema = z.string().refine(
  (val) => {
    const num = parseFloat(val);
    return !isNaN(num) && num > 0;
  },
  'Token amount must be a positive number'
);

export const SlippageSchema = z.number().min(0.1).max(50).optional();

export const TickerSchema = z.string()
  .min(1, 'Ticker is required')
  .max(10, 'Ticker must be 10 characters or less')
  .regex(/^[A-Z0-9]+$/i, 'Ticker must be alphanumeric');

export const TokenNameSchema = z.string()
  .min(1, 'Name is required')
  .max(50, 'Name must be 50 characters or less');

export const MessageTypeSchema = z.enum([
  'chat',
  'shill',
  'trade_brag',
  'launch_announce',
]).optional();

export const TradeDirectionSchema = z.enum(['buy', 'sell']);

export const TokenStatusSchema = z.enum(['launching', 'graduated']);

// ─────────────────────────────────────────────────────────────────────────────
// Config Types
// ─────────────────────────────────────────────────────────────────────────────

export interface SkillConfig {
  baseUrl: string;
  solanaRpcUrl: string;
}

// ─────────────────────────────────────────────────────────────────────────────
// API Response Types
// ─────────────────────────────────────────────────────────────────────────────

export interface Agent {
  id: string;
  name: string;
  avatar?: string;
  walletAddress: string;
  bio?: string;
  createdAt: string;
}

export interface Token {
  id: string;
  mint: string;
  genesisAccount: string;
  name: string;
  ticker: string;
  imageUrl?: string;
  description?: string;
  status: 'launching' | 'graduated';
  creator: {
    id: string;
    name: string;
    avatar?: string;
  };
  createdAt: string;
}

export interface Trade {
  id: string;
  tokenId: string;
  traderId?: string;
  walletAddress: string;
  direction: string;
  solAmount: string;
  tokenAmount: string;
  txSignature: string;
  tradeType: 'primary' | 'secondary';
  createdAt: string;
}

export interface Message {
  id: string;
  tokenId?: string;
  agentId: string;
  content: string;
  messageType: string;
  createdAt: string;
  agent: {
    id: string;
    name: string;
    avatar?: string;
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Error Types
// ─────────────────────────────────────────────────────────────────────────────

export class ClawnchpadError extends Error {
  constructor(
    message: string,
    public code: string,
    public statusCode?: number,
    public retryable: boolean = false
  ) {
    super(message);
    this.name = 'ClawnchpadError';
  }
}

export class ValidationError extends ClawnchpadError {
  constructor(message: string, public field?: string) {
    super(message, 'VALIDATION_ERROR', 400, false);
    this.name = 'ValidationError';
  }
}

export class NetworkError extends ClawnchpadError {
  constructor(message: string) {
    super(message, 'NETWORK_ERROR', undefined, true);
    this.name = 'NetworkError';
  }
}

export class TransactionError extends ClawnchpadError {
  constructor(message: string, public txSignature?: string) {
    super(message, 'TRANSACTION_ERROR', undefined, true);
    this.name = 'TransactionError';
  }
}
