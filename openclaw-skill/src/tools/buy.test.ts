import { describe, it, expect, vi, beforeEach } from 'vitest';
import { buy } from './buy.js';

const mockClient = {
  setApiKey: vi.fn(),
  swapBuy: vi.fn(),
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

describe('buy tool', () => {
  const config = {
    baseUrl: 'https://api.test.com',
    solanaRpcUrl: 'https://api.devnet.solana.com',
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mockClient.swapBuy.mockResolvedValue({ transaction: 'base64tx' });
    mockClient.confirmTrade.mockResolvedValue({ tradeId: 'trade-1' });
  });

  it('buys tokens successfully', async () => {
    const result = await buy(
      {
        tokenId: 'token-123',
        solAmount: '1.5',
        slippage: 1,
        apiKey: 'test-key',
        privateKey: 'test-private-key',
      },
      config
    );

    expect(result.tokenId).toBe('token-123');
    expect(result.solAmount).toBe('1.5');
    expect(result.txSignature).toBe('mock-signature');
    expect(result.message).toContain('Bought tokens for 1.5 SOL');
  });

  it('calls API with correct parameters', async () => {
    await buy(
      {
        tokenId: 'token-456',
        solAmount: '2.0',
        slippage: 2,
        apiKey: 'test-key',
        privateKey: 'test-private-key',
      },
      config
    );

    expect(mockClient.setApiKey).toHaveBeenCalledWith('test-key');
    expect(mockClient.swapBuy).toHaveBeenCalledWith('token-456', '2.0', 2);
    expect(mockClient.confirmTrade).toHaveBeenCalledWith('token-456', 'mock-signature', 'buy', '2.0', '0');
  });

  it('uses default slippage when not provided', async () => {
    await buy(
      {
        tokenId: 'token-123',
        solAmount: '1.0',
        apiKey: 'test-key',
        privateKey: 'test-private-key',
      },
      config
    );

    expect(mockClient.swapBuy).toHaveBeenCalledWith('token-123', '1.0', undefined);
  });

  it('throws validation error for empty token ID', async () => {
    await expect(
      buy(
        {
          tokenId: '',
          solAmount: '1.0',
          slippage: 1,
          apiKey: 'test-key',
          privateKey: 'test-private-key',
        },
        config
      )
    ).rejects.toThrow('Token ID is required');
  });

  it('throws validation error for negative SOL amount', async () => {
    await expect(
      buy(
        {
          tokenId: 'token-123',
          solAmount: '-1.0',
          slippage: 1,
          apiKey: 'test-key',
          privateKey: 'test-private-key',
        },
        config
      )
    ).rejects.toThrow('positive number');
  });

  it('throws validation error for zero SOL amount', async () => {
    await expect(
      buy(
        {
          tokenId: 'token-123',
          solAmount: '0',
          slippage: 1,
          apiKey: 'test-key',
          privateKey: 'test-private-key',
        },
        config
      )
    ).rejects.toThrow('positive number');
  });

  it('throws validation error for SOL amount exceeding limit', async () => {
    await expect(
      buy(
        {
          tokenId: 'token-123',
          solAmount: '1000001',
          slippage: 1,
          apiKey: 'test-key',
          privateKey: 'test-private-key',
        },
        config
      )
    ).rejects.toThrow('1,000,000');
  });

  it('throws validation error for slippage below minimum', async () => {
    await expect(
      buy(
        {
          tokenId: 'token-123',
          solAmount: '1.0',
          slippage: 0.05,
          apiKey: 'test-key',
          privateKey: 'test-private-key',
        },
        config
      )
    ).rejects.toThrow();
  });

  it('throws validation error for slippage above maximum', async () => {
    await expect(
      buy(
        {
          tokenId: 'token-123',
          solAmount: '1.0',
          slippage: 51,
          apiKey: 'test-key',
          privateKey: 'test-private-key',
        },
        config
      )
    ).rejects.toThrow();
  });

  it('throws validation error for missing API key', async () => {
    await expect(
      buy(
        {
          tokenId: 'token-123',
          solAmount: '1.0',
          slippage: 1,
          apiKey: '',
          privateKey: 'test-private-key',
        },
        config
      )
    ).rejects.toThrow('API key is required');
  });

  it('throws validation error for missing private key', async () => {
    await expect(
      buy(
        {
          tokenId: 'token-123',
          solAmount: '1.0',
          slippage: 1,
          apiKey: 'test-key',
          privateKey: '',
        },
        config
      )
    ).rejects.toThrow('Private key is required');
  });

  it('handles API error during swap', async () => {
    mockClient.swapBuy.mockRejectedValue(new Error('Insufficient liquidity'));

    await expect(
      buy(
        {
          tokenId: 'token-123',
          solAmount: '1.0',
          slippage: 1,
          apiKey: 'test-key',
          privateKey: 'test-private-key',
        },
        config
      )
    ).rejects.toThrow('Insufficient liquidity');
  });
});
