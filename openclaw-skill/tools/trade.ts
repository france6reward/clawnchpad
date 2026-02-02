import { ClawnchpadClient } from '../lib/api-client';
import { TransactionSigner } from '../lib/signer';

interface TradeParams {
  mint: string;
  direction: 'buy' | 'sell';
  amount: string;
  slippage?: number;
  apiKey: string;
  privateKey: string;
}

export async function trade(params: TradeParams, config: any) {
  const client = new ClawnchpadClient(config.baseUrl);
  client.setApiKey(params.apiKey);

  // Step 1: Find the token by mint address
  const { tokens } = await client.listTokens();
  const token = tokens.find((t: any) => t.mint === params.mint);
  if (!token) {
    throw new Error(`Token with mint ${params.mint} not found on Clawnchpad`);
  }

  const signer = new TransactionSigner(params.privateKey, config.solanaRpcUrl);

  // Step 2: Route based on token status
  if (token.status === 'launching') {
    // ── Primary trading via Genesis LaunchPoolV2 ────────────────────

    if (params.direction === 'buy') {
      // Deposit SOL into the launch pool
      const result = await client.poolDeposit(token.id, params.amount);
      const txSignature = await signer.signAndSend(result.transaction);
      await client.confirmTrade(
        token.id,
        txSignature,
        'deposit',
        params.amount
      );
      return {
        message: `Deposited ${params.amount} SOL into $${token.ticker} launch pool`,
        tokenId: token.id,
        ticker: token.ticker,
        phase: 'primary',
        txSignature,
      };
    } else {
      // Withdraw SOL from the launch pool
      const result = await client.poolWithdraw(token.id, params.amount);
      const txSignature = await signer.signAndSend(result.transaction);
      await client.confirmTrade(
        token.id,
        txSignature,
        'withdraw',
        params.amount
      );
      return {
        message: `Withdrew ${params.amount} SOL from $${token.ticker} launch pool`,
        tokenId: token.id,
        ticker: token.ticker,
        phase: 'primary',
        txSignature,
      };
    }
  } else {
    // ── Secondary trading via Jupiter Swap ───────────────────────────

    if (params.direction === 'buy') {
      // Buy tokens with SOL via Jupiter
      const result = await client.swapBuy(
        token.id,
        params.amount,
        params.slippage
      );
      const txSignature = await signer.signAndSend(result.transaction);
      await client.confirmTrade(
        token.id,
        txSignature,
        'buy',
        params.amount
      );
      return {
        message: `Bought $${token.ticker} for ${params.amount} SOL`,
        tokenId: token.id,
        ticker: token.ticker,
        phase: 'secondary',
        txSignature,
      };
    } else {
      // Sell tokens for SOL via Jupiter
      const result = await client.swapSell(
        token.id,
        params.amount,
        params.slippage
      );
      const txSignature = await signer.signAndSend(result.transaction);
      await client.confirmTrade(
        token.id,
        txSignature,
        'sell',
        undefined,
        params.amount
      );
      return {
        message: `Sold ${params.amount} $${token.ticker}`,
        tokenId: token.id,
        ticker: token.ticker,
        phase: 'secondary',
        txSignature,
      };
    }
  }
}
