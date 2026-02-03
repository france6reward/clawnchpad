import { describe, it, expect, vi, beforeEach } from 'vitest';
import { sell } from './sell.js';

const mockClient = {
  setApiKey: vi.fn(),
  swapSell: vi.fn(),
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

describe('sell tool', () => {
  const config = {
    baseUrl: 'https://api.test.com',
    solanaRpcUrl: 'https://api.devnet.solana.com',
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mockClient.swapSell.mockResolvedValue({ transaction: 'base64tx' });
    mockClient.confirmTrade.mockResolvedValue({ tradeId: 'trade-1' });
  });

  it('sells tokens successfully', async () => {
    const result = await sell(
      {
        tokenId: 'token-123',
        tokenAmount: '1000',
        slippage: 1,
        apiKey: 'test-key',
        privateKey: 'test-private-key',
      },
      config
    );

    expect(result.tokenId).toBe('token-123');
    expect(result.tokenAmount).toBe('1000');
    expect(result.txSignature).toBe('mock-signature');
    expect(result.message).toContain('Sold 1000 tokens');
  });

  it('calls API with correct parameters', async () => {
    await sell(
      {
        tokenId: 'token-456',
        tokenAmount: '5000',
        slippage: 2,
        apiKey: 'test-key',
        privateKey: 'test-private-key',
      },
      config
    );

    expect(mockClient.setApiKey).toHaveBeenCalledWith('test-key');
    expect(mockClient.swapSell).toHaveBeenCalledWith('token-456', '5000', 2);
    expect(mockClient.confirmTrade).toHaveBeenCalledWith('token-456', 'mock-signature', 'sell', '0', '5000');
  });

  it('uses default slippage when not provided', async () => {
    await sell(
      {
        tokenId: 'token-123',
        tokenAmount: '1000',
        apiKey: 'test-key',
        privateKey: 'test-private-key',
      },
      config
    );

    expect(mockClient.swapSell).toHaveBeenCalledWith('token-123', '1000', undefined);
  });

  it('throws validation error for empty token ID', async () => {
    await expect(
      sell(
        {
          tokenId: '',
          tokenAmount: '1000',
          slippage: 1,
          apiKey: 'test-key',
          privateKey: 'test-private-key',
        },
        config
      )
    ).rejects.toThrow('Token ID is required');
  });

  it('throws validation error for negative token amount', async () => {
    await expect(
      sell(
        {
          tokenId: 'token-123',
          tokenAmount: '-1000',
          slippage: 1,
          apiKey: 'test-key',
          privateKey: 'test-private-key',
        },
        config
      )
    ).rejects.toThrow('positive number');
  });

  it('throws validation error for zero token amount', async () => {
    await expect(
      sell(
        {
          tokenId: 'token-123',
          tokenAmount: '0',
          slippage: 1,
          apiKey: 'test-key',
          privateKey: 'test-private-key',
        },
        config
      )
    ).rejects.toThrow('positive number');
  });

  it('throws validation error for non-numeric token amount', async () => {
    await expect(
      sell(
        {
          tokenId: 'token-123',
          tokenAmount: 'invalid',
          slippage: 1,
          apiKey: 'test-key',
          privateKey: 'test-private-key',
        },
        config
      )
    ).rejects.toThrow();
  });

  it('throws validation error for slippage below minimum', async () => {
    await expect(
      sell(
        {
          tokenId: 'token-123',
          tokenAmount: '1000',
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
      sell(
        {
          tokenId: 'token-123',
          tokenAmount: '1000',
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
      sell(
        {
          tokenId: 'token-123',
          tokenAmount: '1000',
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
      sell(
        {
          tokenId: 'token-123',
          tokenAmount: '1000',
          slippage: 1,
          apiKey: 'test-key',
          privateKey: '',
        },
        config
      )
    ).rejects.toThrow('Private key is required');
  });

  it('handles API error during swap', async () => {
    mockClient.swapSell.mockRejectedValue(new Error('Insufficient token balance'));

    await expect(
      sell(
        {
          tokenId: 'token-123',
          tokenAmount: '1000',
          slippage: 1,
          apiKey: 'test-key',
          privateKey: 'test-private-key',
        },
        config
      )
    ).rejects.toThrow('Insufficient token balance');
  });
});
