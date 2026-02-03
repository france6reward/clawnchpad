// Reads agent's Solana keypair, signs base64 transactions, submits to RPC.
//
// IMPORTANT: Clawnchpad's backend constructs transactions using Umi.
// web3.js signing can fail on these versioned transactions (e.g. "encoding overruns Uint8Array").
// So we use Umi to deserialize/sign/send/confirm for compatibility.

import { createUmi } from '@metaplex-foundation/umi-bundle-defaults';
import { base64, base58 } from '@metaplex-foundation/umi/serializers';
import { createSignerFromKeypair, signerIdentity } from '@metaplex-foundation/umi';
import bs58 from 'bs58';
import { TransactionError, NetworkError } from '../types.js';

const TX_RETRY_DELAY_MS = 2000;
const MAX_TX_RETRIES = 3;

export interface TransactionStatus {
  confirmed: boolean;
  error?: string;
  slot?: number;
}

export class TransactionSigner {
  private umi;
  private signer;

  constructor(privateKey: string, rpcUrl: string) {
    try {
      this.umi = createUmi(rpcUrl);

      // Accept either JSON array secretKey or base58 secretKey.
      const secretKey = privateKey.trim().startsWith('[')
        ? new Uint8Array(JSON.parse(privateKey))
        : bs58.decode(privateKey.trim());

      const keypair = this.umi.eddsa.createKeypairFromSecretKey(secretKey);
      this.signer = createSignerFromKeypair(this.umi, keypair);
      this.umi.use(signerIdentity(this.signer));
    } catch (error) {
      throw new TransactionError(
        `Invalid private key format: ${error instanceof Error ? error.message : 'unknown error'}`
      );
    }
  }

  get publicKey(): string {
    // signer.publicKey is a Umi PublicKey
    return this.signer.publicKey;
  }

  // Optional status check placeholder.
  // We currently rely on `confirmTransaction` after sending.
  async checkTransactionStatus(_signature: string): Promise<TransactionStatus> {
    return { confirmed: false };
  }

  async signAndSend(base64Transaction: string): Promise<string> {
    let lastError: Error | null = null;

    for (let attempt = 0; attempt < MAX_TX_RETRIES; attempt++) {
      try {
        const txBytes = base64.serialize(base64Transaction);
        const tx = this.umi.transactions.deserialize(txBytes);

        const blockhash = await this.umi.rpc.getLatestBlockhash({
          commitment: 'confirmed',
        });

        const signedTx = await this.umi.identity.signTransaction(tx);

        const signature = await this.umi.rpc.sendTransaction(signedTx, {
          preflightCommitment: 'confirmed',
          commitment: 'confirmed',
        });

        await this.umi.rpc.confirmTransaction(signature, {
          strategy: { type: 'blockhash', ...blockhash },
          commitment: 'confirmed',
        });

        // Convert Umi signature bytes → base58 string.
        return base58.deserialize(signature)[0];
      } catch (error) {
        lastError = error as Error;

        const errorMessage = error instanceof Error ? error.message : '';
        const isRetryable =
          errorMessage.includes('blockhash') ||
          errorMessage.includes('timeout') ||
          errorMessage.includes('connection') ||
          error instanceof NetworkError;

        if (!isRetryable || attempt === MAX_TX_RETRIES - 1) {
          if (error instanceof TransactionError) throw error;
          throw new TransactionError(`Transaction failed: ${errorMessage}`, undefined);
        }

        await new Promise((resolve) =>
          setTimeout(resolve, TX_RETRY_DELAY_MS * (attempt + 1))
        );
      }
    }

    throw lastError || new TransactionError('Transaction failed after retries');
  }

  async signAndSendIdempotent(
    base64Transaction: string,
    previousSignature?: string
  ): Promise<string> {
    // Note: we don't attempt to reuse previousSignature here.
    // If callers need idempotency, they should store and check confirmation externally.
    return this.signAndSend(base64Transaction);
  }
}
