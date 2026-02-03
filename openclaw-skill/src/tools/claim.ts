import { ClawnchpadClient } from '../lib/api-client.js';
import { TransactionSigner } from '../lib/signer.js';
import { validateClaimParams } from '../lib/validation.js';
import { SkillConfig } from '../types.js';

export interface ClaimResult {
  message: string;
  tokenId: string;
  txSignature: string;
}

export async function claim(params: unknown, config: SkillConfig): Promise<ClaimResult> {
  const validated = validateClaimParams(params);

  const client = new ClawnchpadClient(config.baseUrl);
  client.setApiKey(validated.apiKey);

  const result = await client.poolClaim(validated.tokenId);

  const signer = new TransactionSigner(validated.privateKey, config.solanaRpcUrl);
  const txSignature = await signer.signAndSend(result.transaction);

  await client.confirmTrade(validated.tokenId, txSignature, 'claim', '0', '0');

  return {
    message: 'Claimed tokens from launch pool',
    tokenId: validated.tokenId,
    txSignature,
  };
}
