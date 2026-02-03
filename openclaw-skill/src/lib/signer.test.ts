import { describe, it, expect, vi, beforeEach } from 'vitest';
import { TransactionSigner } from './signer.js';

// Mock @solana/web3.js
vi.mock('@solana/web3.js', () => ({
  Keypair: {
    fromSecretKey: vi.fn((key) => ({
      publicKey: { toBase58: () => 'MockPublicKey123' },
      secretKey: key,
    })),
  },
  Connection: vi.fn(() => ({
    sendRawTransaction: vi.fn().mockResolvedValue('MockSignature123'),
    confirmTransaction: vi.fn().mockResolvedValue({ value: { err: null } }),
    getLatestBlockhash: vi.fn().mockResolvedValue({
      blockhash: 'MockBlockhash',
      lastValidBlockHeight: 1000,
    }),
    getSignatureStatus: vi.fn().mockResolvedValue({
      value: { confirmationStatus: 'confirmed', slot: 100 }
    }),
  })),
  VersionedTransaction: {
    deserialize: vi.fn(() => ({
      sign: vi.fn(),
      serialize: vi.fn(() => new Uint8Array([1, 2, 3])),
      message: { recentBlockhash: 'old' },
    })),
  },
}));

vi.mock('bs58', () => ({
  default: {
    decode: vi.fn((str) => new Uint8Array(64).fill(1)),
  },
}));

describe('TransactionSigner', () => {
  describe('constructor', () => {
    it('accepts base58 private key', () => {
      const signer = new TransactionSigner(
        'base58privatekey',
        'https://api.devnet.solana.com'
      );
      expect(signer.publicKey).toBe('MockPublicKey123');
    });

    it('accepts JSON array private key', () => {
      const jsonKey = JSON.stringify(new Array(64).fill(1));
      const signer = new TransactionSigner(
        jsonKey,
        'https://api.devnet.solana.com'
      );
      expect(signer.publicKey).toBe('MockPublicKey123');
    });
  });

  describe('signAndSend', () => {
    it('signs and sends transaction successfully', async () => {
      const signer = new TransactionSigner(
        'base58privatekey',
        'https://api.devnet.solana.com'
      );

      const mockBase64Tx = Buffer.from('mock-transaction').toString('base64');
      const signature = await signer.signAndSend(mockBase64Tx);

      expect(signature).toBe('MockSignature123');
    });
  });

  describe('checkTransactionStatus', () => {
    it('returns confirmed for successful transaction', async () => {
      const signer = new TransactionSigner(
        'base58privatekey',
        'https://api.devnet.solana.com'
      );

      const status = await signer.checkTransactionStatus('SomeSignature');
      expect(status.confirmed).toBe(true);
    });
  });
});
