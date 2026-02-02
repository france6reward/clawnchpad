import { ClawnchpadClient } from '../lib/api-client';
import { TransactionSigner } from '../lib/signer';

interface ClaimParams {
  tokenId: string;
  apiKey: string;
  privateKey: string;
}

export async function claim(params: ClaimParams, config: any) {
  const client = new ClawnchpadClient(config.baseUrl);
  client.setApiKey(params.apiKey);

  // Step 1: Request unsigned claim transaction from the API
  const result = await client.poolClaim(params.tokenId);

  // Step 2: Sign and submit the transaction on-chain
  const signer = new TransactionSigner(params.privateKey, config.solanaRpcUrl);
  const txSignature = await signer.signAndSend(result.transaction);

  // Step 3: Confirm the trade with the API
  await client.confirmTrade(params.tokenId, txSignature, 'claim');

  return {
    message: `Claimed tokens from launch pool`,
    tokenId: params.tokenId,
    txSignature,
  };
}
