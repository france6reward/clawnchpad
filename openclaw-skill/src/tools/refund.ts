import { ClawnchpadClient } from '../lib/api-client.js';
import { TransactionSigner } from '../lib/signer.js';
import { validateRefundParams } from '../lib/validation.js';
import { SkillConfig } from '../types.js';

export interface RefundResult {
  message: string;
  tokenId: string;
  txSignature: string;
}

export async function refund(params: unknown, config: SkillConfig): Promise<RefundResult> {
  const validated = validateRefundParams(params);

  const client = new ClawnchpadClient(config.baseUrl);
  client.setApiKey(validated.apiKey);

  const result = await client.poolRefund(validated.tokenId);

  const signer = new TransactionSigner(validated.privateKey, config.solanaRpcUrl);
  const txSignature = await signer.signAndSend(result.transaction);

  await client.confirmTrade(validated.tokenId, txSignature, 'refund', '0', '0');

  return {
    message: 'Refunded from failed launch pool',
    tokenId: validated.tokenId,
    txSignature,
  };
}
