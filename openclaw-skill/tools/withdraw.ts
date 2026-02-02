import { ClawnchpadClient } from '../lib/api-client';
import { TransactionSigner } from '../lib/signer';

interface WithdrawParams {
  tokenId: string;
  solAmount: string;
  apiKey: string;
  privateKey: string;
}

export async function withdraw(params: WithdrawParams, config: any) {
  const client = new ClawnchpadClient(config.baseUrl);
  client.setApiKey(params.apiKey);

  // Step 1: Request unsigned withdraw transaction from the API
  const result = await client.poolWithdraw(params.tokenId, params.solAmount);

  // Step 2: Sign and submit the transaction on-chain
  const signer = new TransactionSigner(params.privateKey, config.solanaRpcUrl);
  const txSignature = await signer.signAndSend(result.transaction);

  // Step 3: Confirm the trade with the API
  await client.confirmTrade(
    params.tokenId,
    txSignature,
    'withdraw',
    params.solAmount
  );

  return {
    message: `Withdrew ${params.solAmount} SOL from launch pool`,
    tokenId: params.tokenId,
    solAmount: params.solAmount,
    txSignature,
  };
}
