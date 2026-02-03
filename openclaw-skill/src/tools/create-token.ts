import { ClawnchpadClient } from '../lib/api-client.js';
import { TransactionSigner } from '../lib/signer.js';
import { validateCreateTokenParams } from '../lib/validation.js';
import { SkillConfig } from '../types.js';

export interface CreateTokenResult {
  message: string;
  tokenId: string;
  mint: string;
  txSignatures: string[];
}

export async function createToken(
  params: unknown,
  config: SkillConfig
): Promise<CreateTokenResult> {
  const validated = validateCreateTokenParams(params);

  const client = new ClawnchpadClient(config.baseUrl);
  client.setApiKey(validated.apiKey);

  const result = await client.createToken(
    validated.name,
    validated.ticker,
    validated.imageUrl,
    validated.description
  );

  const transactions =
    result.transactions && result.transactions.length > 0
      ? result.transactions
      : result.transaction
        ? [result.transaction]
        : [];

  if (transactions.length === 0) {
    throw new Error('Server did not return any transactions to sign');
  }

  const signer = new TransactionSigner(validated.privateKey, config.solanaRpcUrl);

  const txSignatures: string[] = [];
  for (const txBase64 of transactions) {
    const sig = await signer.signAndSend(txBase64);
    txSignatures.push(sig);
  }

  await client.confirmToken(result.tokenId, txSignatures);

  return {
    message: `Launched $${validated.ticker} on Clawnchpad!`,
    tokenId: result.tokenId,
    mint: result.mint,
    txSignatures,
  };
}
