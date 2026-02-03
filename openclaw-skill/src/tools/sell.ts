import { ClawnchpadClient } from '../lib/api-client.js';
import { TransactionSigner } from '../lib/signer.js';
import { validateSellParams } from '../lib/validation.js';
import { SkillConfig } from '../types.js';

export interface SellResult {
  message: string;
  tokenId: string;
  tokenAmount: string;
  txSignature: string;
}

export async function sell(params: unknown, config: SkillConfig): Promise<SellResult> {
  const validated = validateSellParams(params);

  const client = new ClawnchpadClient(config.baseUrl);
  client.setApiKey(validated.apiKey);

  const result = await client.swapSell(validated.tokenId, validated.tokenAmount, validated.slippage);

  const signer = new TransactionSigner(validated.privateKey, config.solanaRpcUrl);
  const txSignature = await signer.signAndSend(result.transaction);

  await client.confirmTrade(validated.tokenId, txSignature, 'sell', '0', validated.tokenAmount);

  return {
    message: `Sold ${validated.tokenAmount} tokens via Jupiter`,
    tokenId: validated.tokenId,
    tokenAmount: validated.tokenAmount,
    txSignature,
  };
}
