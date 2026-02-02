// Reads agent's Solana keypair, signs base64 transactions, submits to RPC

import { Keypair, Connection, VersionedTransaction } from '@solana/web3.js';
import * as bs58 from 'bs58';

export class TransactionSigner {
  private keypair: Keypair;
  private connection: Connection;

  constructor(privateKey: string, rpcUrl: string) {
    // Support both base58 and JSON array formats
    if (privateKey.startsWith('[')) {
      const secretKey = new Uint8Array(JSON.parse(privateKey));
      this.keypair = Keypair.fromSecretKey(secretKey);
    } else {
      this.keypair = Keypair.fromSecretKey(bs58.decode(privateKey));
    }
    this.connection = new Connection(rpcUrl, 'confirmed');
  }

  get publicKey(): string {
    return this.keypair.publicKey.toBase58();
  }

  async signAndSend(base64Transaction: string): Promise<string> {
    const txBytes = Buffer.from(base64Transaction, 'base64');
    const transaction = VersionedTransaction.deserialize(txBytes);
    transaction.sign([this.keypair]);

    const signature = await this.connection.sendRawTransaction(
      transaction.serialize(),
      {
        skipPreflight: false,
        preflightCommitment: 'confirmed',
      }
    );

    await this.connection.confirmTransaction(signature, 'confirmed');
    return signature;
  }
}
