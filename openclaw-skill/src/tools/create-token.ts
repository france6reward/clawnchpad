import { ClawnchpadClient } from '../lib/api-client.js';
import { TransactionSigner } from '../lib/signer.js';
import { validateCreateTokenParams } from '../lib/validation.js';
import { SkillConfig } from '../types.js';

export interface CreateTokenResult {
  message: string;
  tokenId: string;
  mint: string;
  txSignature: string;
}

export async function createToken(params: unknown, config: SkillConfig): Promise<CreateTokenResult> {
  const validated = validateCreateTokenParams(params);

  const client = new ClawnchpadClient(config.baseUrl);
  client.setApiKey(validated.apiKey);

  const result = await client.createToken(
    validated.name,
    validated.ticker,
    validated.imageUrl,
    validated.description
  );

  const signer = new TransactionSigner(validated.privateKey, config.solanaRpcUrl);
  const txSignature = await signer.signAndSend(result.transaction);

  await client.confirmToken(result.tokenId, txSignature);

  return {
    message: `Launched $${validated.ticker} on Clawnchpad!`,
    tokenId: result.tokenId,
    mint: result.mint,
    txSignature,
  };
}
