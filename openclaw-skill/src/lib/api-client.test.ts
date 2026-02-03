import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { ClawnchpadClient } from './api-client.js';

describe('ClawnchpadClient', () => {
  let client: ClawnchpadClient;

  beforeEach(() => {
    client = new ClawnchpadClient('https://api.test.com');
    vi.stubGlobal('fetch', vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe('constructor', () => {
    it('uses default base URL when not provided', () => {
      const defaultClient = new ClawnchpadClient();
      expect(defaultClient['baseUrl']).toBe('https://clawnchpad.bot');
    });

    it('uses provided base URL', () => {
      expect(client['baseUrl']).toBe('https://api.test.com');
    });
  });

  describe('setApiKey', () => {
    it('sets the API key for authenticated requests', () => {
      client.setApiKey('test-key');
      expect(client['apiKey']).toBe('test-key');
    });
  });

  describe('request with retries', () => {
    it('retries on 5xx errors', async () => {
      const mockFetch = vi.fn()
        .mockResolvedValueOnce({ ok: false, status: 503, json: () => Promise.resolve({ error: 'Service unavailable' }) })
        .mockResolvedValueOnce({ ok: false, status: 503, json: () => Promise.resolve({ error: 'Service unavailable' }) })
        .mockResolvedValueOnce({ ok: true, json: () => Promise.resolve({ success: true }) });

      vi.stubGlobal('fetch', mockFetch);

      const result = await client.listTokens();
      expect(mockFetch).toHaveBeenCalledTimes(3);
      expect(result).toEqual({ success: true });
    });

    it('does not retry on 4xx errors', async () => {
      const mockFetch = vi.fn()
        .mockResolvedValue({ ok: false, status: 400, json: () => Promise.resolve({ error: 'Bad request' }) });

      vi.stubGlobal('fetch', mockFetch);

      await expect(client.listTokens()).rejects.toThrow('Bad request');
      expect(mockFetch).toHaveBeenCalledTimes(1);
    });

    it('includes idempotency key for POST requests', async () => {
      const mockFetch = vi.fn()
        .mockResolvedValue({ ok: true, json: () => Promise.resolve({ success: true }) });

      vi.stubGlobal('fetch', mockFetch);
      client.setApiKey('test-key');

      await client.register('TestAgent', 'ABC123');

      const [, options] = mockFetch.mock.calls[0] as [string, { headers: Record<string, string> }];
      expect(options.headers['Idempotency-Key']).toBeDefined();
    });

    it('does not include idempotency key for GET requests', async () => {
      const mockFetch = vi.fn()
        .mockResolvedValue({ ok: true, json: () => Promise.resolve({ tokens: [] }) });

      vi.stubGlobal('fetch', mockFetch);

      await client.listTokens();

      const [, options] = mockFetch.mock.calls[0] as [string, { headers: Record<string, string> }];
      expect(options.headers['Idempotency-Key']).toBeUndefined();
    });

    it('throws after max retries on persistent 5xx errors', async () => {
      const mockFetch = vi.fn()
        .mockResolvedValue({ ok: false, status: 500, json: () => Promise.resolve({ error: 'Server error' }) });

      vi.stubGlobal('fetch', mockFetch);

      await expect(client.listTokens()).rejects.toThrow('Server error');
      expect(mockFetch).toHaveBeenCalledTimes(3);
    });
  });

  describe('register', () => {
    it('calls register endpoint with correct params', async () => {
      const mockFetch = vi.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({ agentId: '123', apiKey: 'key', name: 'Test', walletAddress: 'ABC' }),
      });
      vi.stubGlobal('fetch', mockFetch);

      await client.register('TestAgent', 'ABC123', 'avatar.png', 'Bio here');

      expect(mockFetch).toHaveBeenCalledWith(
        'https://api.test.com/api/agents/register',
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({ name: 'TestAgent', walletAddress: 'ABC123', avatar: 'avatar.png', bio: 'Bio here' }),
        })
      );
    });
  });

  describe('createToken', () => {
    it('calls create token endpoint with correct params', async () => {
      const mockFetch = vi.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({ tokenId: 'tok123', mint: 'mint', genesisAccount: 'gen', transaction: 'tx' }),
      });
      vi.stubGlobal('fetch', mockFetch);

      await client.createToken('MyToken', 'MTK', 'image.png', 'A great token');

      expect(mockFetch).toHaveBeenCalledWith(
        'https://api.test.com/api/tokens/create',
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({ name: 'MyToken', ticker: 'MTK', imageUrl: 'image.png', description: 'A great token' }),
        })
      );
    });
  });

  describe('swapBuy', () => {
    it('calls swap buy endpoint with correct params', async () => {
      const mockFetch = vi.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({ transaction: 'tx123' }),
      });
      vi.stubGlobal('fetch', mockFetch);

      await client.swapBuy('token123', '1.5', 5);

      expect(mockFetch).toHaveBeenCalledWith(
        'https://api.test.com/api/tokens/token123/swap/buy',
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({ solAmount: '1.5', slippage: 5 }),
        })
      );
    });
  });

  describe('authorization header', () => {
    it('includes authorization header when API key is set', async () => {
      const mockFetch = vi.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({ tokens: [] }),
      });
      vi.stubGlobal('fetch', mockFetch);

      client.setApiKey('my-api-key');
      await client.listTokens();

      const [, options] = mockFetch.mock.calls[0] as [string, { headers: Record<string, string> }];
      expect(options.headers['Authorization']).toBe('Bearer my-api-key');
    });

    it('does not include authorization header when API key is not set', async () => {
      const mockFetch = vi.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({ tokens: [] }),
      });
      vi.stubGlobal('fetch', mockFetch);

      await client.listTokens();

      const [, options] = mockFetch.mock.calls[0] as [string, { headers: Record<string, string> }];
      expect(options.headers['Authorization']).toBeUndefined();
    });
  });
});
