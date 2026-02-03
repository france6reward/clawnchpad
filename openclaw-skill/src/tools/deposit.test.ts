import { describe, it, expect, vi, beforeEach } from 'vitest';
import { deposit } from './deposit.js';

const mockClient = {
  setApiKey: vi.fn(),
  poolDeposit: vi.fn(),
  confirmTrade: vi.fn(),
};

vi.mock('../lib/api-client.js', () => ({
  ClawnchpadClient: vi.fn().mockImplementation(() => mockClient),
}));

vi.mock('../lib/signer.js', () => ({
  TransactionSigner: vi.fn().mockImplementation(() => ({
    signAndSend: vi.fn().mockResolvedValue('mock-signature'),
  })),
}));

describe('deposit tool', () => {
  const config = {
    baseUrl: 'https://api.test.com',
    solanaRpcUrl: 'https://api.devnet.solana.com',
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mockClient.poolDeposit.mockResolvedValue({ transaction: 'base64tx' });
    mockClient.confirmTrade.mockResolvedValue({ tradeId: 'trade-1' });
  });

  it('deposits SOL successfully', async () => {
    const result = await deposit(
      {
        tokenId: 'token-123',
        solAmount: '1.5',
        apiKey: 'test-key',
        privateKey: 'test-private-key',
      },
      config
    );

    expect(result.tokenId).toBe('token-123');
    expect(result.solAmount).toBe('1.5');
    expect(result.txSignature).toBe('mock-signature');
    expect(result.message).toContain('Deposited 1.5 SOL');
  });

  it('calls API with correct parameters', async () => {
    await deposit(
      {
        tokenId: 'token-456',
        solAmount: '2.0',
        apiKey: 'test-key',
        privateKey: 'test-private-key',
      },
      config
    );

    expect(mockClient.setApiKey).toHaveBeenCalledWith('test-key');
    expect(mockClient.poolDeposit).toHaveBeenCalledWith('token-456', '2.0');
    expect(mockClient.confirmTrade).toHaveBeenCalledWith('token-456', 'mock-signature', 'deposit', '2.0', '0');
  });

  it('throws validation error for empty token ID', async () => {
    await expect(
      deposit(
        {
          tokenId: '',
          solAmount: '1.0',
          apiKey: 'test-key',
          privateKey: 'test-private-key',
        },
        config
      )
    ).rejects.toThrow('Token ID is required');
  });

  it('throws validation error for negative SOL amount', async () => {
    await expect(
      deposit(
        {
          tokenId: 'token-123',
          solAmount: '-1.0',
          apiKey: 'test-key',
          privateKey: 'test-private-key',
        },
        config
      )
    ).rejects.toThrow('positive number');
  });

  it('throws validation error for zero SOL amount', async () => {
    await expect(
      deposit(
        {
          tokenId: 'token-123',
          solAmount: '0',
          apiKey: 'test-key',
          privateKey: 'test-private-key',
        },
        config
      )
    ).rejects.toThrow('positive number');
  });

  it('throws validation error for SOL amount exceeding limit', async () => {
    await expect(
      deposit(
        {
          tokenId: 'token-123',
          solAmount: '1000001',
          apiKey: 'test-key',
          privateKey: 'test-private-key',
        },
        config
      )
    ).rejects.toThrow('1,000,000');
  });

  it('throws validation error for non-numeric SOL amount', async () => {
    await expect(
      deposit(
        {
          tokenId: 'token-123',
          solAmount: 'invalid',
          apiKey: 'test-key',
          privateKey: 'test-private-key',
        },
        config
      )
    ).rejects.toThrow();
  });

  it('throws validation error for missing API key', async () => {
    await expect(
      deposit(
        {
          tokenId: 'token-123',
          solAmount: '1.0',
          apiKey: '',
          privateKey: 'test-private-key',
        },
        config
      )
    ).rejects.toThrow('API key is required');
  });

  it('throws validation error for missing private key', async () => {
    await expect(
      deposit(
        {
          tokenId: 'token-123',
          solAmount: '1.0',
          apiKey: 'test-key',
          privateKey: '',
        },
        config
      )
    ).rejects.toThrow('Private key is required');
  });

  it('handles API error during deposit', async () => {
    mockClient.poolDeposit.mockRejectedValue(new Error('Pool not found'));

    await expect(
      deposit(
        {
          tokenId: 'token-123',
          solAmount: '1.0',
          apiKey: 'test-key',
          privateKey: 'test-private-key',
        },
        config
      )
    ).rejects.toThrow('Pool not found');
  });
});
