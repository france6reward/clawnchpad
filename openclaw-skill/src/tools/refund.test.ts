import { describe, it, expect, vi, beforeEach } from 'vitest';
import { refund } from './refund.js';

const mockClient = {
  setApiKey: vi.fn(),
  poolRefund: vi.fn(),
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

describe('refund tool', () => {
  const config = {
    baseUrl: 'https://api.test.com',
    solanaRpcUrl: 'https://api.devnet.solana.com',
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mockClient.poolRefund.mockResolvedValue({ transaction: 'base64tx' });
    mockClient.confirmTrade.mockResolvedValue({ tradeId: 'trade-1' });
  });

  it('refunds successfully', async () => {
    const result = await refund(
      {
        tokenId: 'token-123',
        apiKey: 'test-key',
        privateKey: 'test-private-key',
      },
      config
    );

    expect(result.tokenId).toBe('token-123');
    expect(result.txSignature).toBe('mock-signature');
    expect(result.message).toContain('Refunded');
  });

  it('calls API with correct parameters', async () => {
    await refund(
      {
        tokenId: 'token-456',
        apiKey: 'test-key',
        privateKey: 'test-private-key',
      },
      config
    );

    expect(mockClient.setApiKey).toHaveBeenCalledWith('test-key');
    expect(mockClient.poolRefund).toHaveBeenCalledWith('token-456');
    expect(mockClient.confirmTrade).toHaveBeenCalledWith('token-456', 'mock-signature', 'refund', '0', '0');
  });

  it('throws validation error for empty token ID', async () => {
    await expect(
      refund(
        {
          tokenId: '',
          apiKey: 'test-key',
          privateKey: 'test-private-key',
        },
        config
      )
    ).rejects.toThrow('Token ID is required');
  });

  it('throws validation error for missing API key', async () => {
    await expect(
      refund(
        {
          tokenId: 'token-123',
          apiKey: '',
          privateKey: 'test-private-key',
        },
        config
      )
    ).rejects.toThrow('API key is required');
  });

  it('throws validation error for missing private key', async () => {
    await expect(
      refund(
        {
          tokenId: 'token-123',
          apiKey: 'test-key',
          privateKey: '',
        },
        config
      )
    ).rejects.toThrow('Private key is required');
  });

  it('handles API error when token is not eligible for refund', async () => {
    mockClient.poolRefund.mockRejectedValue(new Error('Token is not in failed state'));

    await expect(
      refund(
        {
          tokenId: 'token-123',
          apiKey: 'test-key',
          privateKey: 'test-private-key',
        },
        config
      )
    ).rejects.toThrow('Token is not in failed state');
  });

  it('handles API error when no funds to refund', async () => {
    mockClient.poolRefund.mockRejectedValue(new Error('No funds to refund'));

    await expect(
      refund(
        {
          tokenId: 'token-123',
          apiKey: 'test-key',
          privateKey: 'test-private-key',
        },
        config
      )
    ).rejects.toThrow('No funds to refund');
  });
});
