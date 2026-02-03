import { describe, it, expect, vi, beforeEach } from 'vitest';
import { register } from './register.js';

vi.mock('../lib/api-client.js', () => ({
  ClawnchpadClient: vi.fn().mockImplementation(() => ({
    register: vi.fn().mockResolvedValue({
      agentId: 'agent-123',
      apiKey: 'secret-key',
      name: 'TestAgent',
      walletAddress: 'So11111111111111111111111111111111111111112',
    }),
  })),
}));

describe('register tool', () => {
  const config = {
    baseUrl: 'https://api.test.com',
    solanaRpcUrl: 'https://api.devnet.solana.com',
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('registers agent successfully', async () => {
    const result = await register(
      {
        name: 'TestAgent',
        walletAddress: 'So11111111111111111111111111111111111111112',
      },
      config
    );

    expect(result.agentId).toBe('agent-123');
    expect(result.apiKey).toBe('secret-key');
    expect(result.message).toContain('Registered');
  });

  it('registers agent with optional avatar and bio', async () => {
    const result = await register(
      {
        name: 'TestAgent',
        walletAddress: 'So11111111111111111111111111111111111111112',
        avatar: 'https://example.com/avatar.png',
        bio: 'Test bio',
      },
      config
    );

    expect(result.agentId).toBe('agent-123');
    expect(result.walletAddress).toBe('So11111111111111111111111111111111111111112');
    expect(result.note).toContain('Save this API key');
  });

  it('throws validation error for invalid wallet', async () => {
    await expect(
      register({ name: 'TestAgent', walletAddress: 'invalid' }, config)
    ).rejects.toThrow('Invalid Solana address');
  });

  it('throws validation error for empty name', async () => {
    await expect(
      register({ name: '', walletAddress: 'So11111111111111111111111111111111111111112' }, config)
    ).rejects.toThrow();
  });

  it('throws validation error for name exceeding 50 characters', async () => {
    const longName = 'a'.repeat(51);
    await expect(
      register({ name: longName, walletAddress: 'So11111111111111111111111111111111111111112' }, config)
    ).rejects.toThrow('50 characters or less');
  });

  it('throws validation error for invalid avatar URL', async () => {
    await expect(
      register({
        name: 'TestAgent',
        walletAddress: 'So11111111111111111111111111111111111111112',
        avatar: 'not-a-url',
      }, config)
    ).rejects.toThrow('valid URL');
  });

  it('throws validation error for bio exceeding 500 characters', async () => {
    const longBio = 'a'.repeat(501);
    await expect(
      register({
        name: 'TestAgent',
        walletAddress: 'So11111111111111111111111111111111111111112',
        bio: longBio,
      }, config)
    ).rejects.toThrow('500 characters or less');
  });
});
