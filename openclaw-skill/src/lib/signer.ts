// Reads agent's Solana keypair, signs base64 transactions, submits to RPC

import { Keypair, Connection, VersionedTransaction } from '@solana/web3.js';
import bs58 from 'bs58';
import { TransactionError, NetworkError } from '../types.js';

const TX_CONFIRM_TIMEOUT_MS = 60000;
const TX_RETRY_DELAY_MS = 2000;
const MAX_TX_RETRIES = 3;

export interface TransactionStatus {
  confirmed: boolean;
  error?: string;
  slot?: number;
}

export class TransactionSigner {
  private keypair: Keypair;
  private connection: Connection;

  constructor(privateKey: string, rpcUrl: string) {
    try {
      if (privateKey.startsWith('[')) {
        const secretKey = new Uint8Array(JSON.parse(privateKey));
        this.keypair = Keypair.fromSecretKey(secretKey);
      } else {
        this.keypair = Keypair.fromSecretKey(bs58.decode(privateKey));
      }
    } catch (error) {
      throw new TransactionError(
        `Invalid private key format: ${error instanceof Error ? error.message : 'unknown error'}`
      );
    }

    this.connection = new Connection(rpcUrl, {
      commitment: 'confirmed',
      confirmTransactionInitialTimeout: TX_CONFIRM_TIMEOUT_MS,
    });
  }

  get publicKey(): string {
    return this.keypair.publicKey.toBase58();
  }

  async checkTransactionStatus(signature: string): Promise<TransactionStatus> {
    try {
      const status = await this.connection.getSignatureStatus(signature, {
        searchTransactionHistory: true,
      });

      if (!status.value) {
        return { confirmed: false };
      }

      if (status.value.err) {
        return {
          confirmed: false,
          error: JSON.stringify(status.value.err),
        };
      }

      const isConfirmed =
        status.value.confirmationStatus === 'confirmed' ||
        status.value.confirmationStatus === 'finalized';

      return {
        confirmed: isConfirmed,
        slot: status.value.slot,
      };
    } catch (error) {
      throw new NetworkError(
        `Failed to check transaction status: ${error instanceof Error ? error.message : 'unknown error'}`
      );
    }
  }

  async signAndSend(base64Transaction: string): Promise<string> {
    let lastError: Error | null = null;

    for (let attempt = 0; attempt < MAX_TX_RETRIES; attempt++) {
      try {
        const txBytes = Buffer.from(base64Transaction, 'base64');
        const transaction = VersionedTransaction.deserialize(txBytes);

        const { blockhash, lastValidBlockHeight } =
          await this.connection.getLatestBlockhash('confirmed');

        transaction.message.recentBlockhash = blockhash;
        transaction.sign([this.keypair]);

        const signature = await this.connection.sendRawTransaction(
          transaction.serialize(),
          {
            skipPreflight: false,
            preflightCommitment: 'confirmed',
            maxRetries: 3,
          }
        );

        const confirmation = await this.connection.confirmTransaction(
          {
            signature,
            blockhash,
            lastValidBlockHeight,
          },
          'confirmed'
        );

        if (confirmation.value.err) {
          throw new TransactionError(
            `Transaction failed: ${JSON.stringify(confirmation.value.err)}`,
            signature
          );
        }

        return signature;
      } catch (error) {
        lastError = error as Error;

        const errorMessage = error instanceof Error ? error.message : '';
        const isRetryable =
          errorMessage.includes('blockhash not found') ||
          errorMessage.includes('timeout') ||
          errorMessage.includes('connection') ||
          error instanceof NetworkError;

        if (!isRetryable || attempt === MAX_TX_RETRIES - 1) {
          if (error instanceof TransactionError) {
            throw error;
          }
          throw new TransactionError(
            `Transaction failed: ${errorMessage}`,
            undefined
          );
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
    if (previousSignature) {
      const status = await this.checkTransactionStatus(previousSignature);
      if (status.confirmed) {
        return previousSignature;
      }
    }

    return this.signAndSend(base64Transaction);
  }
}
