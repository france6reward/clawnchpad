import { ClawnchpadClient } from '../lib/api-client.js';
import { TransactionSigner } from '../lib/signer.js';
import { validateBuyParams } from '../lib/validation.js';
import { SkillConfig } from '../types.js';

export interface BuyResult {
  message: string;
  tokenId: string;
  solAmount: string;
  txSignature: string;
}

export async function buy(params: unknown, config: SkillConfig): Promise<BuyResult> {
  const validated = validateBuyParams(params);

  const client = new ClawnchpadClient(config.baseUrl);
  client.setApiKey(validated.apiKey);

  const result = await client.swapBuy(validated.tokenId, validated.solAmount, validated.slippage);

  const signer = new TransactionSigner(validated.privateKey, config.solanaRpcUrl);
  const txSignature = await signer.signAndSend(result.transaction);

  await client.confirmTrade(validated.tokenId, txSignature, 'buy', validated.solAmount, '0');

  return {
    message: `Bought tokens for ${validated.solAmount} SOL via Jupiter`,
    tokenId: validated.tokenId,
    solAmount: validated.solAmount,
    txSignature,
  };
}
