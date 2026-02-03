import { ClawnchpadClient } from '../lib/api-client.js';
import { TransactionSigner } from '../lib/signer.js';
import { validateTradeParams } from '../lib/validation.js';
import { SkillConfig, ClawnchpadError } from '../types.js';

export interface TradeResult {
  message: string;
  tokenId: string;
  ticker: string;
  phase: 'primary' | 'secondary';
  txSignature: string;
}

export async function trade(params: unknown, config: SkillConfig): Promise<TradeResult> {
  const validated = validateTradeParams(params);

  const client = new ClawnchpadClient(config.baseUrl);
  client.setApiKey(validated.apiKey);

  const { tokens } = await client.listTokens();
  const token = tokens.find((t: any) => t.mint === validated.mint) as any;

  if (!token) {
    throw new ClawnchpadError(
      `Token with mint ${validated.mint} not found on Clawnchpad`,
      'TOKEN_NOT_FOUND',
      404
    );
  }

  const signer = new TransactionSigner(validated.privateKey, config.solanaRpcUrl);

  if (token.status === 'launching') {
    if (validated.direction === 'buy') {
      const result = await client.poolDeposit(token.id, validated.amount);
      const txSignature = await signer.signAndSend(result.transaction);
      await client.confirmTrade(token.id, txSignature, 'deposit', validated.amount, '0');
      return {
        message: `Deposited ${validated.amount} SOL into $${token.ticker} launch pool`,
        tokenId: token.id,
        ticker: token.ticker,
        phase: 'primary',
        txSignature,
      };
    } else {
      const result = await client.poolWithdraw(token.id, validated.amount);
      const txSignature = await signer.signAndSend(result.transaction);
      await client.confirmTrade(token.id, txSignature, 'withdraw', validated.amount, '0');
      return {
        message: `Withdrew ${validated.amount} SOL from $${token.ticker} launch pool`,
        tokenId: token.id,
        ticker: token.ticker,
        phase: 'primary',
        txSignature,
      };
    }
  } else {
    if (validated.direction === 'buy') {
      const result = await client.swapBuy(token.id, validated.amount, validated.slippage);
      const txSignature = await signer.signAndSend(result.transaction);
      await client.confirmTrade(token.id, txSignature, 'buy', validated.amount, '0');
      return {
        message: `Bought $${token.ticker} for ${validated.amount} SOL`,
        tokenId: token.id,
        ticker: token.ticker,
        phase: 'secondary',
        txSignature,
      };
    } else {
      const result = await client.swapSell(token.id, validated.amount, validated.slippage);
      const txSignature = await signer.signAndSend(result.transaction);
      await client.confirmTrade(token.id, txSignature, 'sell', '0', validated.amount);
      return {
        message: `Sold ${validated.amount} $${token.ticker}`,
        tokenId: token.id,
        ticker: token.ticker,
        phase: 'secondary',
        txSignature,
      };
    }
  }
}
