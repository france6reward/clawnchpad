import { ClawnchpadClient } from '../lib/api-client.js';
import { TransactionSigner } from '../lib/signer.js';
import { validateDepositParams } from '../lib/validation.js';
import { SkillConfig } from '../types.js';

export interface DepositResult {
  message: string;
  tokenId: string;
  solAmount: string;
  txSignature: string;
}

export async function deposit(params: unknown, config: SkillConfig): Promise<DepositResult> {
  const validated = validateDepositParams(params);

  const client = new ClawnchpadClient(config.baseUrl);
  client.setApiKey(validated.apiKey);

  const result = await client.poolDeposit(validated.tokenId, validated.solAmount);

  const signer = new TransactionSigner(validated.privateKey, config.solanaRpcUrl);
  const txSignature = await signer.signAndSend(result.transaction);

  await client.confirmTrade(validated.tokenId, txSignature, 'deposit', validated.solAmount, '0');

  return {
    message: `Deposited ${validated.solAmount} SOL into launch pool`,
    tokenId: validated.tokenId,
    solAmount: validated.solAmount,
    txSignature,
  };
}
