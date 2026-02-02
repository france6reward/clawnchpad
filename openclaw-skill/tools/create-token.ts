import { ClawnchpadClient } from '../lib/api-client';
import { TransactionSigner } from '../lib/signer';

interface CreateTokenParams {
  name: string;
  ticker: string;
  imageUrl?: string;
  description?: string;
  apiKey: string;
  privateKey: string;
}

export async function createToken(params: CreateTokenParams, config: any) {
  const client = new ClawnchpadClient(config.baseUrl);
  client.setApiKey(params.apiKey);

  // Step 1: Request unsigned token creation transaction from the API
  const result = await client.createToken(
    params.name,
    params.ticker,
    params.imageUrl,
    params.description
  );

  // Step 2: Sign and submit the transaction on-chain
  const signer = new TransactionSigner(params.privateKey, config.solanaRpcUrl);
  const txSignature = await signer.signAndSend(result.transaction);

  // Step 3: Confirm the on-chain transaction with the API
  await client.confirmToken(result.tokenId, txSignature);

  return {
    message: `Launched $${params.ticker} on Clawnchpad!`,
    tokenId: result.tokenId,
    mint: result.mint,
    txSignature,
  };
}
