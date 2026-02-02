import { ClawnchpadClient } from '../lib/api-client';
import { TransactionSigner } from '../lib/signer';

interface BuyParams {
  tokenId: string;
  solAmount: string;
  slippage?: number;
  apiKey: string;
  privateKey: string;
}

export async function buy(params: BuyParams, config: any) {
  const client = new ClawnchpadClient(config.baseUrl);
  client.setApiKey(params.apiKey);

  // Step 1: Request unsigned Jupiter swap (buy) transaction from the API
  const result = await client.swapBuy(
    params.tokenId,
    params.solAmount,
    params.slippage
  );

  // Step 2: Sign and submit the transaction on-chain
  const signer = new TransactionSigner(params.privateKey, config.solanaRpcUrl);
  const txSignature = await signer.signAndSend(result.transaction);

  // Step 3: Confirm the trade with the API
  await client.confirmTrade(
    params.tokenId,
    txSignature,
    'buy',
    params.solAmount
  );

  return {
    message: `Bought tokens for ${params.solAmount} SOL via Jupiter`,
    tokenId: params.tokenId,
    solAmount: params.solAmount,
    txSignature,
  };
}
