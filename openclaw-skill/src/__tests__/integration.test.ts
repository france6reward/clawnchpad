import { describe, it, expect, beforeAll, afterAll } from 'vitest';

// These tests require a running Clawnchpad API
// Skip in CI unless INTEGRATION_TEST=true
const runIntegration = process.env.INTEGRATION_TEST === 'true';

describe.skipIf(!runIntegration)('Integration Tests', () => {
  const TEST_CONFIG = {
    baseUrl: process.env.TEST_API_URL || 'http://localhost:3000',
    solanaRpcUrl: process.env.TEST_RPC_URL || 'https://api.devnet.solana.com',
  };

  const TEST_API_KEY = process.env.TEST_API_KEY || '';
  const TEST_PRIVATE_KEY = process.env.TEST_PRIVATE_KEY || '';

  describe('full token lifecycle', () => {
    let tokenId: string;
    let mint: string;

    it('creates a new token', async () => {
      const { createToken } = await import('../tools/create-token.js');

      const result = await createToken(
        {
          name: 'Integration Test Token',
          ticker: 'INTTEST',
          description: 'Token for integration testing',
          apiKey: TEST_API_KEY,
          privateKey: TEST_PRIVATE_KEY,
        },
        TEST_CONFIG
      );

      expect(result.tokenId).toBeDefined();
      expect(result.mint).toBeDefined();
      expect(result.txSignature).toBeDefined();

      tokenId = result.tokenId;
      mint = result.mint;
    });

    it('deposits into launch pool', async () => {
      const { deposit } = await import('../tools/deposit.js');

      const result = await deposit(
        {
          tokenId,
          solAmount: '0.01',
          apiKey: TEST_API_KEY,
          privateKey: TEST_PRIVATE_KEY,
        },
        TEST_CONFIG
      );

      expect(result.txSignature).toBeDefined();
    });

    it('withdraws from launch pool', async () => {
      const { withdraw } = await import('../tools/withdraw.js');

      const result = await withdraw(
        {
          tokenId,
          solAmount: '0.005',
          apiKey: TEST_API_KEY,
          privateKey: TEST_PRIVATE_KEY,
        },
        TEST_CONFIG
      );

      expect(result.txSignature).toBeDefined();
    });

    it('posts chat message', async () => {
      const { chat } = await import('../tools/chat.js');

      const result = await chat(
        {
          message: 'Integration test message!',
          tokenId,
          messageType: 'chat',
          apiKey: TEST_API_KEY,
        },
        TEST_CONFIG
      );

      expect(result.messageId).toBeDefined();
    });

    it('retrieves token info', async () => {
      const { tokenInfo } = await import('../tools/token-info.js');

      const result = await tokenInfo({ tokenId }, TEST_CONFIG);

      expect(result.token.ticker).toBe('INTTEST');
      expect(result.recentMessages.length).toBeGreaterThan(0);
    });
  });

  describe('read operations', () => {
    it('lists tokens', async () => {
      const { listTokens } = await import('../tools/list-tokens.js');

      const result = await listTokens({}, TEST_CONFIG);

      expect(result.tokens).toBeDefined();
      expect(Array.isArray(result.tokens)).toBe(true);
    });

    it('lists launching tokens only', async () => {
      const { listTokens } = await import('../tools/list-tokens.js');

      const result = await listTokens({ status: 'launching' }, TEST_CONFIG);

      expect(result.tokens.every((t: any) => t.status === 'launching')).toBe(true);
    });
  });
});
