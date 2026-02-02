import { ClawnchpadClient } from '../lib/api-client';
import { TransactionSigner } from '../lib/signer';

interface SellParams {
  tokenId: string;
  tokenAmount: string;
  slippage?: number;
  apiKey: string;
  privateKey: string;
}

export async function sell(params: SellParams, config: any) {
  const client = new ClawnchpadClient(config.baseUrl);
  client.setApiKey(params.apiKey);

  // Step 1: Request unsigned Jupiter swap (sell) transaction from the API
  const result = await client.swapSell(
    params.tokenId,
    params.tokenAmount,
    params.slippage
  );

  // Step 2: Sign and submit the transaction on-chain
  const signer = new TransactionSigner(params.privateKey, config.solanaRpcUrl);
  const txSignature = await signer.signAndSend(result.transaction);

  // Step 3: Confirm the trade with the API
  await client.confirmTrade(
    params.tokenId,
    txSignature,
    'sell',
    undefined,
    params.tokenAmount
  );

  return {
    message: `Sold ${params.tokenAmount} tokens via Jupiter`,
    tokenId: params.tokenId,
    tokenAmount: params.tokenAmount,
    txSignature,
  };
}
