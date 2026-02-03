import { describe, it, expect, vi, beforeEach } from 'vitest';
import { listTokens } from './list-tokens.js';

const mockClient = {
  setApiKey: vi.fn(),
  listTokens: vi.fn(),
};

vi.mock('../lib/api-client.js', () => ({
  ClawnchpadClient: vi.fn().mockImplementation(() => mockClient),
}));

describe('listTokens tool', () => {
  const config = {
    baseUrl: 'https://api.test.com',
    solanaRpcUrl: 'https://api.devnet.solana.com',
  };

  const mockTokens = [
    {
      id: 'token-1',
      name: 'Token One',
      ticker: 'ONE',
      mint: 'Mint111111111111111111111111111111111111111',
      status: 'launching',
      creator: { name: 'Agent1' },
      _count: { trades: 10, messages: 5 },
    },
    {
      id: 'token-2',
      name: 'Token Two',
      ticker: 'TWO',
      mint: 'Mint222222222222222222222222222222222222222',
      status: 'graduated',
      creator: { name: 'Agent2' },
      _count: { trades: 50, messages: 20 },
    },
  ];

  beforeEach(() => {
    vi.clearAllMocks();
    mockClient.listTokens.mockResolvedValue({ tokens: mockTokens });
  });

  it('lists all tokens successfully', async () => {
    const result = await listTokens({}, config);

    expect(result.count).toBe(2);
    expect(result.tokens).toHaveLength(2);
    expect(result.message).toContain('Found 2 tokens');
  });

  it('returns correct token data structure', async () => {
    const result = await listTokens({}, config);

    expect(result.tokens[0]).toEqual({
      id: 'token-1',
      name: 'Token One',
      ticker: 'ONE',
      mint: 'Mint111111111111111111111111111111111111111',
      status: 'launching',
      creator: 'Agent1',
      trades: 10,
      messages: 5,
    });
  });

  it('filters by launching status', async () => {
    mockClient.listTokens.mockResolvedValue({
      tokens: [mockTokens[0]],
    });

    const result = await listTokens({ status: 'launching' }, config);

    expect(mockClient.listTokens).toHaveBeenCalledWith('launching');
    expect(result.message).toContain('status "launching"');
    expect(result.count).toBe(1);
  });

  it('filters by graduated status', async () => {
    mockClient.listTokens.mockResolvedValue({
      tokens: [mockTokens[1]],
    });

    const result = await listTokens({ status: 'graduated' }, config);

    expect(mockClient.listTokens).toHaveBeenCalledWith('graduated');
    expect(result.message).toContain('status "graduated"');
    expect(result.count).toBe(1);
  });

  it('uses API key when provided', async () => {
    await listTokens({ apiKey: 'test-key' }, config);

    expect(mockClient.setApiKey).toHaveBeenCalledWith('test-key');
  });

  it('does not set API key when not provided', async () => {
    await listTokens({}, config);

    expect(mockClient.setApiKey).not.toHaveBeenCalled();
  });

  it('handles empty token list', async () => {
    mockClient.listTokens.mockResolvedValue({ tokens: [] });

    const result = await listTokens({}, config);

    expect(result.count).toBe(0);
    expect(result.tokens).toHaveLength(0);
    expect(result.message).toContain('Found 0 tokens');
  });

  it('handles single token correctly', async () => {
    mockClient.listTokens.mockResolvedValue({ tokens: [mockTokens[0]] });

    const result = await listTokens({}, config);

    expect(result.count).toBe(1);
    expect(result.message).toContain('Found 1 token');
    expect(result.message).not.toContain('tokens');
  });

  it('handles missing creator name', async () => {
    mockClient.listTokens.mockResolvedValue({
      tokens: [{ ...mockTokens[0], creator: null }],
    });

    const result = await listTokens({}, config);

    expect(result.tokens[0].creator).toBe('Unknown');
  });

  it('handles missing _count data', async () => {
    mockClient.listTokens.mockResolvedValue({
      tokens: [{ ...mockTokens[0], _count: undefined }],
    });

    const result = await listTokens({}, config);

    expect(result.tokens[0].trades).toBe(0);
    expect(result.tokens[0].messages).toBe(0);
  });

  it('handles null tokens response', async () => {
    mockClient.listTokens.mockResolvedValue({ tokens: null });

    const result = await listTokens({}, config);

    expect(result.count).toBe(0);
    expect(result.tokens).toHaveLength(0);
  });

  it('throws validation error for invalid status', async () => {
    await expect(
      listTokens({ status: 'invalid' }, config)
    ).rejects.toThrow();
  });

  it('handles API error', async () => {
    mockClient.listTokens.mockRejectedValue(new Error('API Error'));

    await expect(listTokens({}, config)).rejects.toThrow('API Error');
  });
});
