import { createUmi } from '@metaplex-foundation/umi-bundle-defaults';
import { publicKey } from '@metaplex-foundation/umi';
import { base58 } from '@metaplex-foundation/umi/serializers';

const umi = createUmi(process.env.SOLANA_RPC_URL || 'https://api.devnet.solana.com');

export interface VerificationResult {
  verified: boolean;
  error?: string;
  signerWallet?: string;
}

/**
 * Verify that a transaction exists on-chain, succeeded, and was signed
 * by the expected wallet. Optionally checks that the transaction
 * interacted with a specific program.
 */
export async function verifyTransaction(
  txSignature: string,
  expectedWallet: string,
  expectedProgramId?: string,
): Promise<VerificationResult> {
  // Convert base58 string signature to Uint8Array
  const sigBytes = base58.serialize(txSignature);

  const txResponse = await umi.rpc.getTransaction(sigBytes, {
    commitment: 'confirmed',
  });

  if (!txResponse) {
    return { verified: false, error: 'Transaction not found on-chain' };
  }

  // Check that the transaction succeeded
  if (txResponse.meta.err !== null) {
    return { verified: false, error: 'Transaction failed on-chain' };
  }

  // The first account in message.accounts is the fee payer (signer)
  const signerWallet = txResponse.message.accounts[0];

  // Verify the signer matches the expected wallet
  if (signerWallet !== publicKey(expectedWallet)) {
    return {
      verified: false,
      error: `Transaction signer (${signerWallet}) does not match expected wallet (${expectedWallet})`,
      signerWallet: signerWallet.toString(),
    };
  }

  // Optionally verify the transaction interacted with the expected program
  if (expectedProgramId) {
    const programPk = publicKey(expectedProgramId);
    const involvedAccounts = txResponse.message.accounts;
    const touchesProgram = involvedAccounts.some(
      (account) => account === programPk,
    );
    if (!touchesProgram) {
      return {
        verified: false,
        error: `Transaction does not involve expected program (${expectedProgramId})`,
      };
    }
  }

  return { verified: true, signerWallet: signerWallet.toString() };
}
