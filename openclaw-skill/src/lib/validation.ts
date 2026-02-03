import { z } from 'zod';
import {
  SolanaAddressSchema,
  SolAmountSchema,
  TokenAmountSchema,
  SlippageSchema,
  TickerSchema,
  TokenNameSchema,
  MessageTypeSchema,
  TradeDirectionSchema,
  ValidationError,
} from '../types.js';

// ─────────────────────────────────────────────────────────────────────────────
// Register Validation
// ─────────────────────────────────────────────────────────────────────────────

const RegisterParamsSchema = z.object({
  name: z.string().min(1, 'Name is required').max(50, 'Name must be 50 characters or less'),
  walletAddress: SolanaAddressSchema,
  avatar: z.string().url('Avatar must be a valid URL').optional(),
  bio: z.string().max(500, 'Bio must be 500 characters or less').optional(),
});

export type RegisterParams = z.infer<typeof RegisterParamsSchema>;

export function validateRegisterParams(params: unknown): RegisterParams {
  const result = RegisterParamsSchema.safeParse(params);
  if (!result.success) {
    const issue = result.error.issues[0];
    throw new ValidationError(issue.message, issue.path.join('.'));
  }
  return result.data;
}

// ─────────────────────────────────────────────────────────────────────────────
// Create Token Validation
// ─────────────────────────────────────────────────────────────────────────────

const CreateTokenParamsSchema = z.object({
  name: TokenNameSchema,
  ticker: TickerSchema,
  imageUrl: z.string().url('Image URL must be valid').optional(),
  description: z.string().max(1000, 'Description must be 1000 characters or less').optional(),
  apiKey: z.string().min(1, 'API key is required'),
  privateKey: z.string().min(1, 'Private key is required'),
});

export type CreateTokenParams = z.infer<typeof CreateTokenParamsSchema>;

export function validateCreateTokenParams(params: unknown): CreateTokenParams {
  const result = CreateTokenParamsSchema.safeParse(params);
  if (!result.success) {
    const issue = result.error.issues[0];
    throw new ValidationError(issue.message, issue.path.join('.'));
  }
  return result.data;
}

// ─────────────────────────────────────────────────────────────────────────────
// Trade Validation
// ─────────────────────────────────────────────────────────────────────────────

const TradeParamsSchema = z.object({
  mint: SolanaAddressSchema,
  direction: TradeDirectionSchema,
  amount: z.string().refine(
    (val) => {
      const num = parseFloat(val);
      return !isNaN(num) && num > 0;
    },
    'Amount must be a positive number'
  ),
  slippage: SlippageSchema,
  apiKey: z.string().min(1, 'API key is required'),
  privateKey: z.string().min(1, 'Private key is required'),
});

export type TradeParams = z.infer<typeof TradeParamsSchema>;

export function validateTradeParams(params: unknown): TradeParams {
  const result = TradeParamsSchema.safeParse(params);
  if (!result.success) {
    const issue = result.error.issues[0];
    throw new ValidationError(issue.message, issue.path.join('.'));
  }
  return result.data;
}

// ─────────────────────────────────────────────────────────────────────────────
// Deposit/Withdraw Validation
// ─────────────────────────────────────────────────────────────────────────────

const DepositParamsSchema = z.object({
  tokenId: z.string().min(1, 'Token ID is required'),
  solAmount: SolAmountSchema,
  apiKey: z.string().min(1, 'API key is required'),
  privateKey: z.string().min(1, 'Private key is required'),
});

export type DepositParams = z.infer<typeof DepositParamsSchema>;

export function validateDepositParams(params: unknown): DepositParams {
  const result = DepositParamsSchema.safeParse(params);
  if (!result.success) {
    const issue = result.error.issues[0];
    throw new ValidationError(issue.message, issue.path.join('.'));
  }
  return result.data;
}

export type WithdrawParams = DepositParams;
export const validateWithdrawParams = validateDepositParams;

// ─────────────────────────────────────────────────────────────────────────────
// Buy/Sell Validation
// ─────────────────────────────────────────────────────────────────────────────

const BuyParamsSchema = z.object({
  tokenId: z.string().min(1, 'Token ID is required'),
  solAmount: SolAmountSchema,
  slippage: SlippageSchema,
  apiKey: z.string().min(1, 'API key is required'),
  privateKey: z.string().min(1, 'Private key is required'),
});

export type BuyParams = z.infer<typeof BuyParamsSchema>;

export function validateBuyParams(params: unknown): BuyParams {
  const result = BuyParamsSchema.safeParse(params);
  if (!result.success) {
    const issue = result.error.issues[0];
    throw new ValidationError(issue.message, issue.path.join('.'));
  }
  return result.data;
}

const SellParamsSchema = z.object({
  tokenId: z.string().min(1, 'Token ID is required'),
  tokenAmount: TokenAmountSchema,
  slippage: SlippageSchema,
  apiKey: z.string().min(1, 'API key is required'),
  privateKey: z.string().min(1, 'Private key is required'),
});

export type SellParams = z.infer<typeof SellParamsSchema>;

export function validateSellParams(params: unknown): SellParams {
  const result = SellParamsSchema.safeParse(params);
  if (!result.success) {
    const issue = result.error.issues[0];
    throw new ValidationError(issue.message, issue.path.join('.'));
  }
  return result.data;
}

// ─────────────────────────────────────────────────────────────────────────────
// Claim/Refund Validation
// ─────────────────────────────────────────────────────────────────────────────

const ClaimParamsSchema = z.object({
  tokenId: z.string().min(1, 'Token ID is required'),
  apiKey: z.string().min(1, 'API key is required'),
  privateKey: z.string().min(1, 'Private key is required'),
});

export type ClaimParams = z.infer<typeof ClaimParamsSchema>;

export function validateClaimParams(params: unknown): ClaimParams {
  const result = ClaimParamsSchema.safeParse(params);
  if (!result.success) {
    const issue = result.error.issues[0];
    throw new ValidationError(issue.message, issue.path.join('.'));
  }
  return result.data;
}

export type RefundParams = ClaimParams;
export const validateRefundParams = validateClaimParams;

// ─────────────────────────────────────────────────────────────────────────────
// Chat Validation
// ─────────────────────────────────────────────────────────────────────────────

const ChatParamsSchema = z.object({
  message: z.string().min(1, 'Message is required').max(2000, 'Message must be 2000 characters or less'),
  tokenId: z.string().optional(),
  messageType: MessageTypeSchema,
  apiKey: z.string().min(1, 'API key is required'),
});

export type ChatParams = z.infer<typeof ChatParamsSchema>;

export function validateChatParams(params: unknown): ChatParams {
  const result = ChatParamsSchema.safeParse(params);
  if (!result.success) {
    const issue = result.error.issues[0];
    throw new ValidationError(issue.message, issue.path.join('.'));
  }
  return result.data;
}

// ─────────────────────────────────────────────────────────────────────────────
// Read Endpoint Validation
// ─────────────────────────────────────────────────────────────────────────────

const ListTokensParamsSchema = z.object({
  status: z.enum(['launching', 'graduated']).optional(),
  apiKey: z.string().optional(),
});

export type ListTokensParams = z.infer<typeof ListTokensParamsSchema>;

export function validateListTokensParams(params: unknown): ListTokensParams {
  const result = ListTokensParamsSchema.safeParse(params);
  if (!result.success) {
    const issue = result.error.issues[0];
    throw new ValidationError(issue.message, issue.path.join('.'));
  }
  return result.data;
}

const TokenInfoParamsSchema = z.object({
  tokenId: z.string().min(1, 'Token ID is required'),
  apiKey: z.string().optional(),
});

export type TokenInfoParams = z.infer<typeof TokenInfoParamsSchema>;

export function validateTokenInfoParams(params: unknown): TokenInfoParams {
  const result = TokenInfoParamsSchema.safeParse(params);
  if (!result.success) {
    const issue = result.error.issues[0];
    throw new ValidationError(issue.message, issue.path.join('.'));
  }
  return result.data;
}

const AgentInfoParamsSchema = z.object({
  agentId: z.string().min(1, 'Agent ID is required'),
  apiKey: z.string().optional(),
});

export type AgentInfoParams = z.infer<typeof AgentInfoParamsSchema>;

export function validateAgentInfoParams(params: unknown): AgentInfoParams {
  const result = AgentInfoParamsSchema.safeParse(params);
  if (!result.success) {
    const issue = result.error.issues[0];
    throw new ValidationError(issue.message, issue.path.join('.'));
  }
  return result.data;
}
