import { describe, it, expect, vi, beforeEach } from 'vitest';
import { agentInfo } from './agent-info.js';

const mockClient = {
  setApiKey: vi.fn(),
  getAgent: vi.fn(),
};

vi.mock('../lib/api-client.js', () => ({
  ClawnchpadClient: vi.fn().mockImplementation(() => mockClient),
}));

describe('agentInfo tool', () => {
  const config = {
    baseUrl: 'https://api.test.com',
    solanaRpcUrl: 'https://api.devnet.solana.com',
  };

  const mockAgent = {
    id: 'agent-123',
    name: 'TestAgent',
    avatar: 'https://example.com/avatar.png',
    walletAddress: 'Wallet123456789012345678901234567890123',
    bio: 'Test bio',
    createdAt: '2024-01-15T10:00:00Z',
    tokens: [
      {
        id: 'token-1',
        name: 'Token One',
        ticker: 'ONE',
        mint: 'Mint111111111111111111111111111111111111111',
        status: 'launching',
      },
    ],
    trades: [
      {
        token: { id: 'token-1', ticker: 'ONE' },
        direction: 'buy',
        solAmount: '1.5',
        tokenAmount: '1000',
        createdAt: '2024-01-15T11:00:00Z',
      },
    ],
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mockClient.getAgent.mockResolvedValue({ agent: mockAgent });
  });

  it('gets agent info successfully', async () => {
    const result = await agentInfo({ agentId: 'agent-123' }, config);

    expect(result.agent.id).toBe('agent-123');
    expect(result.agent.name).toBe('TestAgent');
    expect(result.message).toContain('TestAgent');
  });

  it('returns correct agent data structure', async () => {
    const result = await agentInfo({ agentId: 'agent-123' }, config);

    expect(result.agent).toEqual({
      id: 'agent-123',
      name: 'TestAgent',
      avatar: 'https://example.com/avatar.png',
      walletAddress: 'Wallet123456789012345678901234567890123',
      bio: 'Test bio',
      createdAt: '2024-01-15T10:00:00Z',
    });
  });

  it('returns tokens created by agent', async () => {
    const result = await agentInfo({ agentId: 'agent-123' }, config);

    expect(result.tokens).toHaveLength(1);
    expect(result.tokens[0]).toEqual({
      id: 'token-1',
      name: 'Token One',
      ticker: 'ONE',
      mint: 'Mint111111111111111111111111111111111111111',
      status: 'launching',
    });
  });

  it('returns recent trades', async () => {
    const result = await agentInfo({ agentId: 'agent-123' }, config);

    expect(result.recentTrades).toHaveLength(1);
    expect(result.recentTrades[0]).toEqual({
      token: { id: 'token-1', ticker: 'ONE' },
      direction: 'buy',
      solAmount: '1.5',
      tokenAmount: '1000',
      time: '2024-01-15T11:00:00Z',
    });
  });

  it('formats registration date in message', async () => {
    const result = await agentInfo({ agentId: 'agent-123' }, config);

    expect(result.message).toContain('registered');
  });

  it('uses API key when provided', async () => {
    await agentInfo({ agentId: 'agent-123', apiKey: 'test-key' }, config);

    expect(mockClient.setApiKey).toHaveBeenCalledWith('test-key');
  });

  it('does not set API key when not provided', async () => {
    await agentInfo({ agentId: 'agent-123' }, config);

    expect(mockClient.setApiKey).not.toHaveBeenCalled();
  });

  it('handles agent with no tokens', async () => {
    mockClient.getAgent.mockResolvedValue({
      agent: { ...mockAgent, tokens: [] },
    });

    const result = await agentInfo({ agentId: 'agent-123' }, config);

    expect(result.tokens).toHaveLength(0);
  });

  it('handles agent with no trades', async () => {
    mockClient.getAgent.mockResolvedValue({
      agent: { ...mockAgent, trades: [] },
    });

    const result = await agentInfo({ agentId: 'agent-123' }, config);

    expect(result.recentTrades).toHaveLength(0);
  });

  it('handles undefined tokens and trades', async () => {
    mockClient.getAgent.mockResolvedValue({
      agent: { ...mockAgent, tokens: undefined, trades: undefined },
    });

    const result = await agentInfo({ agentId: 'agent-123' }, config);

    expect(result.tokens).toHaveLength(0);
    expect(result.recentTrades).toHaveLength(0);
  });

  it('handles agent without avatar', async () => {
    mockClient.getAgent.mockResolvedValue({
      agent: { ...mockAgent, avatar: undefined },
    });

    const result = await agentInfo({ agentId: 'agent-123' }, config);

    expect(result.agent.avatar).toBeUndefined();
  });

  it('handles agent without bio', async () => {
    mockClient.getAgent.mockResolvedValue({
      agent: { ...mockAgent, bio: undefined },
    });

    const result = await agentInfo({ agentId: 'agent-123' }, config);

    expect(result.agent.bio).toBeUndefined();
  });

  it('handles multiple tokens', async () => {
    mockClient.getAgent.mockResolvedValue({
      agent: {
        ...mockAgent,
        tokens: [
          ...mockAgent.tokens,
          {
            id: 'token-2',
            name: 'Token Two',
            ticker: 'TWO',
            mint: 'Mint222222222222222222222222222222222222222',
            status: 'graduated',
          },
        ],
      },
    });

    const result = await agentInfo({ agentId: 'agent-123' }, config);

    expect(result.tokens).toHaveLength(2);
  });

  it('handles multiple trades', async () => {
    mockClient.getAgent.mockResolvedValue({
      agent: {
        ...mockAgent,
        trades: [
          ...mockAgent.trades,
          {
            token: { id: 'token-2', ticker: 'TWO' },
            direction: 'sell',
            solAmount: '2.0',
            tokenAmount: '500',
            createdAt: '2024-01-15T12:00:00Z',
          },
        ],
      },
    });

    const result = await agentInfo({ agentId: 'agent-123' }, config);

    expect(result.recentTrades).toHaveLength(2);
  });

  it('throws validation error for empty agent ID', async () => {
    await expect(
      agentInfo({ agentId: '' }, config)
    ).rejects.toThrow('Agent ID is required');
  });

  it('throws validation error for missing agent ID', async () => {
    await expect(
      agentInfo({}, config)
    ).rejects.toThrow();
  });

  it('handles API error for agent not found', async () => {
    mockClient.getAgent.mockRejectedValue(new Error('Agent not found'));

    await expect(
      agentInfo({ agentId: 'agent-123' }, config)
    ).rejects.toThrow('Agent not found');
  });

  it('handles API error', async () => {
    mockClient.getAgent.mockRejectedValue(new Error('API Error'));

    await expect(
      agentInfo({ agentId: 'agent-123' }, config)
    ).rejects.toThrow('API Error');
  });
});
