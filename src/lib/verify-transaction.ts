import { createUmi } from '@metaplex-foundation/umi-bundle-defaults';
import { publicKey, Umi } from '@metaplex-foundation/umi';
import { base58 } from '@metaplex-foundation/umi/serializers';

// SOLANA_RPC_URL must be configured for production
const rpcUrl = process.env.SOLANA_RPC_URL;
if (!rpcUrl) {
  throw new Error('SOLANA_RPC_URL environment variable is required');
}

let umi: Umi | null = null;

function getUmi(): Umi {
  if (!umi) {
    umi = createUmi(rpcUrl!);
  }
  return umi;
}

export interface VerificationResult {
  verified: boolean;
  error?: string;
  signerWallet?: string;
  blockTime?: number;
}

// Max age for transactions (prevent replay attacks with very old transactions)
// Default: 1 hour
const MAX_TRANSACTION_AGE_SECONDS = parseInt(
  process.env.MAX_TRANSACTION_AGE_SECONDS || '3600',
  10
);

// Retry configuration
const MAX_RETRIES = 3;
const RETRY_DELAY_MS = 1000;

async function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Verify that a transaction exists on-chain, succeeded, and was signed
 * by the expected wallet. Optionally checks that the transaction
 * interacted with a specific program.
 *
 * Security checks:
 * - Transaction must exist and be confirmed
 * - Transaction must have succeeded (no errors)
 * - Transaction signer must match expected wallet
 * - Transaction must not be too old (configurable max age)
 * - Optionally verifies interaction with specific program
 *
 * Includes retry logic for transient RPC failures.
 */
export async function verifyTransaction(
  txSignature: string,
  expectedWallet: string,
  expectedProgramId?: string,
): Promise<VerificationResult> {
  const umiInstance = getUmi();

  // Convert base58 string signature to Uint8Array
  let sigBytes: Uint8Array;
  try {
    sigBytes = base58.serialize(txSignature);
  } catch {
    return { verified: false, error: 'Invalid transaction signature format' };
  }

  // Retry loop for transient RPC failures
  let lastError: Error | null = null;
  for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
    try {
      const txResponse = await umiInstance.rpc.getTransaction(sigBytes, {
        commitment: 'confirmed',
      });

      if (!txResponse) {
        // Transaction not found - might need more time to propagate
        if (attempt < MAX_RETRIES - 1) {
          await sleep(RETRY_DELAY_MS * (attempt + 1));
          continue;
        }
        return { verified: false, error: 'Transaction not found on-chain' };
      }

      // Check that the transaction succeeded
      if (txResponse.meta.err !== null) {
        return {
          verified: false,
          error: `Transaction failed on-chain: ${JSON.stringify(txResponse.meta.err)}`
        };
      }

      // Check transaction age to prevent replay attacks
      // Note: blockTime may not be available on all responses
      const blockTime = (txResponse as { blockTime?: bigint }).blockTime;
      if (blockTime !== undefined && blockTime !== null) {
        const ageSeconds = Math.floor(Date.now() / 1000) - Number(blockTime);
        if (ageSeconds > MAX_TRANSACTION_AGE_SECONDS) {
          return {
            verified: false,
            error: `Transaction is too old (${ageSeconds} seconds). Maximum allowed: ${MAX_TRANSACTION_AGE_SECONDS} seconds`,
          };
        }
      }

      // The first account in message.accounts is the fee payer (signer)
      const signerWallet = txResponse.message.accounts[0];

      // Verify the signer matches the expected wallet
      const expectedPk = publicKey(expectedWallet);
      if (signerWallet !== expectedPk) {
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

      return {
        verified: true,
        signerWallet: signerWallet.toString(),
        blockTime: blockTime ? Number(blockTime) : undefined,
      };
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));

      // Only retry on network/RPC errors, not on validation failures
      if (attempt < MAX_RETRIES - 1) {
        console.warn(
          `Transaction verification attempt ${attempt + 1} failed:`,
          lastError.message
        );
        await sleep(RETRY_DELAY_MS * (attempt + 1));
        continue;
      }
    }
  }

  // All retries exhausted
  console.error('Transaction verification failed after retries:', lastError);
  return {
    verified: false,
    error: 'Failed to verify transaction: RPC error after retries',
  };
}
