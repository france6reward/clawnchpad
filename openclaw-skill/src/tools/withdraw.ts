import { ClawnchpadClient } from '../lib/api-client.js';
import { TransactionSigner } from '../lib/signer.js';
import { validateWithdrawParams } from '../lib/validation.js';
import { SkillConfig } from '../types.js';

export interface WithdrawResult {
  message: string;
  tokenId: string;
  solAmount: string;
  txSignature: string;
}

export async function withdraw(params: unknown, config: SkillConfig): Promise<WithdrawResult> {
  const validated = validateWithdrawParams(params);

  const client = new ClawnchpadClient(config.baseUrl);
  client.setApiKey(validated.apiKey);

  const result = await client.poolWithdraw(validated.tokenId, validated.solAmount);

  const signer = new TransactionSigner(validated.privateKey, config.solanaRpcUrl);
  const txSignature = await signer.signAndSend(result.transaction);

  await client.confirmTrade(validated.tokenId, txSignature, 'withdraw', validated.solAmount, '0');

  return {
    message: `Withdrew ${validated.solAmount} SOL from launch pool`,
    tokenId: validated.tokenId,
    solAmount: validated.solAmount,
    txSignature,
  };
}
