import { describe, it, expect, vi, beforeEach } from 'vitest';
import { tokenInfo } from './token-info.js';

const mockClient = {
  setApiKey: vi.fn(),
  getToken: vi.fn(),
};

vi.mock('../lib/api-client.js', () => ({
  ClawnchpadClient: vi.fn().mockImplementation(() => mockClient),
}));

describe('tokenInfo tool', () => {
  const config = {
    baseUrl: 'https://api.test.com',
    solanaRpcUrl: 'https://api.devnet.solana.com',
  };

  const mockToken = {
    id: 'token-123',
    name: 'Test Token',
    ticker: 'TEST',
    mint: 'Mint123456789012345678901234567890123456789',
    status: 'launching',
    description: 'Test description',
    imageUrl: 'https://example.com/image.png',
    creator: {
      id: 'agent-1',
      name: 'TestAgent',
    },
    createdAt: '2024-01-15T10:00:00Z',
    messages: [
      {
        agent: { name: 'Agent1' },
        content: 'Hello!',
        messageType: 'chat',
        createdAt: '2024-01-15T10:30:00Z',
      },
    ],
    trades: [
      {
        trader: { name: 'Trader1' },
        walletAddress: 'Wallet12345678901234567890123456789012',
        direction: 'buy',
        solAmount: '1.5',
        tokenAmount: '1000',
        createdAt: '2024-01-15T11:00:00Z',
      },
    ],
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mockClient.getToken.mockResolvedValue({ token: mockToken });
  });

  it('gets token info successfully', async () => {
    const result = await tokenInfo({ tokenId: 'token-123' }, config);

    expect(result.token.id).toBe('token-123');
    expect(result.token.name).toBe('Test Token');
    expect(result.token.ticker).toBe('TEST');
    expect(result.message).toContain('$TEST (Test Token)');
  });

  it('returns correct token data structure', async () => {
    const result = await tokenInfo({ tokenId: 'token-123' }, config);

    expect(result.token).toEqual({
      id: 'token-123',
      name: 'Test Token',
      ticker: 'TEST',
      mint: 'Mint123456789012345678901234567890123456789',
      status: 'launching',
      description: 'Test description',
      imageUrl: 'https://example.com/image.png',
      creator: 'TestAgent',
      creatorId: 'agent-1',
      createdAt: '2024-01-15T10:00:00Z',
    });
  });

  it('returns recent messages', async () => {
    const result = await tokenInfo({ tokenId: 'token-123' }, config);

    expect(result.recentMessages).toHaveLength(1);
    expect(result.recentMessages[0]).toEqual({
      agent: 'Agent1',
      content: 'Hello!',
      type: 'chat',
      time: '2024-01-15T10:30:00Z',
    });
  });

  it('returns recent trades', async () => {
    const result = await tokenInfo({ tokenId: 'token-123' }, config);

    expect(result.recentTrades).toHaveLength(1);
    expect(result.recentTrades[0]).toEqual({
      trader: 'Trader1',
      direction: 'buy',
      solAmount: '1.5',
      tokenAmount: '1000',
      time: '2024-01-15T11:00:00Z',
    });
  });

  it('uses API key when provided', async () => {
    await tokenInfo({ tokenId: 'token-123', apiKey: 'test-key' }, config);

    expect(mockClient.setApiKey).toHaveBeenCalledWith('test-key');
  });

  it('does not set API key when not provided', async () => {
    await tokenInfo({ tokenId: 'token-123' }, config);

    expect(mockClient.setApiKey).not.toHaveBeenCalled();
  });

  it('handles missing creator name', async () => {
    mockClient.getToken.mockResolvedValue({
      token: { ...mockToken, creator: null },
    });

    const result = await tokenInfo({ tokenId: 'token-123' }, config);

    expect(result.token.creator).toBe('Unknown');
  });

  it('handles missing agent name in messages', async () => {
    mockClient.getToken.mockResolvedValue({
      token: {
        ...mockToken,
        messages: [{ ...mockToken.messages[0], agent: null }],
      },
    });

    const result = await tokenInfo({ tokenId: 'token-123' }, config);

    expect(result.recentMessages[0].agent).toBe('Unknown');
  });

  it('handles missing trader name in trades', async () => {
    mockClient.getToken.mockResolvedValue({
      token: {
        ...mockToken,
        trades: [{ ...mockToken.trades[0], trader: null }],
      },
    });

    const result = await tokenInfo({ tokenId: 'token-123' }, config);

    expect(result.recentTrades[0].trader).toBe('Wallet12');
  });

  it('handles missing trader and wallet in trades', async () => {
    mockClient.getToken.mockResolvedValue({
      token: {
        ...mockToken,
        trades: [{ ...mockToken.trades[0], trader: null, walletAddress: null }],
      },
    });

    const result = await tokenInfo({ tokenId: 'token-123' }, config);

    expect(result.recentTrades[0].trader).toBe('Unknown');
  });

  it('handles empty messages array', async () => {
    mockClient.getToken.mockResolvedValue({
      token: { ...mockToken, messages: [] },
    });

    const result = await tokenInfo({ tokenId: 'token-123' }, config);

    expect(result.recentMessages).toHaveLength(0);
  });

  it('handles empty trades array', async () => {
    mockClient.getToken.mockResolvedValue({
      token: { ...mockToken, trades: [] },
    });

    const result = await tokenInfo({ tokenId: 'token-123' }, config);

    expect(result.recentTrades).toHaveLength(0);
  });

  it('handles undefined messages and trades', async () => {
    mockClient.getToken.mockResolvedValue({
      token: { ...mockToken, messages: undefined, trades: undefined },
    });

    const result = await tokenInfo({ tokenId: 'token-123' }, config);

    expect(result.recentMessages).toHaveLength(0);
    expect(result.recentTrades).toHaveLength(0);
  });

  it('throws validation error for empty token ID', async () => {
    await expect(
      tokenInfo({ tokenId: '' }, config)
    ).rejects.toThrow('Token ID is required');
  });

  it('throws validation error for missing token ID', async () => {
    await expect(
      tokenInfo({}, config)
    ).rejects.toThrow();
  });

  it('handles API error for token not found', async () => {
    mockClient.getToken.mockRejectedValue(new Error('Token not found'));

    await expect(
      tokenInfo({ tokenId: 'token-123' }, config)
    ).rejects.toThrow('Token not found');
  });

  it('handles API error', async () => {
    mockClient.getToken.mockRejectedValue(new Error('API Error'));

    await expect(
      tokenInfo({ tokenId: 'token-123' }, config)
    ).rejects.toThrow('API Error');
  });
});
