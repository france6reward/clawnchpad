import { describe, it, expect, vi, beforeEach } from 'vitest';
import { trade } from './trade.js';

const mockClient = {
  setApiKey: vi.fn(),
  listTokens: vi.fn(),
  poolDeposit: vi.fn(),
  poolWithdraw: vi.fn(),
  swapBuy: vi.fn(),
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

describe('trade tool', () => {
  const config = {
    baseUrl: 'https://api.test.com',
    solanaRpcUrl: 'https://api.devnet.solana.com',
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('primary trading (launching tokens)', () => {
    beforeEach(() => {
      mockClient.listTokens.mockResolvedValue({
        tokens: [
          { id: 'token-1', mint: 'So11111111111111111111111111111111111111112', ticker: 'TEST', status: 'launching' },
        ],
      });
      mockClient.poolDeposit.mockResolvedValue({ transaction: 'base64tx' });
      mockClient.poolWithdraw.mockResolvedValue({ transaction: 'base64tx' });
      mockClient.confirmTrade.mockResolvedValue({ tradeId: 'trade-1' });
    });

    it('deposits SOL on buy', async () => {
      const result = await trade(
        {
          mint: 'So11111111111111111111111111111111111111112',
          direction: 'buy',
          amount: '1.5',
          apiKey: 'key',
          privateKey: 'privkey',
        },
        config
      );

      expect(result.phase).toBe('primary');
      expect(result.message).toContain('Deposited');
      expect(mockClient.poolDeposit).toHaveBeenCalledWith('token-1', '1.5');
    });

    it('withdraws SOL on sell', async () => {
      const result = await trade(
        {
          mint: 'So11111111111111111111111111111111111111112',
          direction: 'sell',
          amount: '1.0',
          apiKey: 'key',
          privateKey: 'privkey',
        },
        config
      );

      expect(result.phase).toBe('primary');
      expect(result.message).toContain('Withdrew');
      expect(mockClient.poolWithdraw).toHaveBeenCalledWith('token-1', '1.0');
    });
  });

  describe('secondary trading (graduated tokens)', () => {
    beforeEach(() => {
      mockClient.listTokens.mockResolvedValue({
        tokens: [
          { id: 'token-2', mint: 'GRADuated1111111111111111111111111111111111', ticker: 'GRAD', status: 'graduated' },
        ],
      });
      mockClient.swapBuy.mockResolvedValue({ transaction: 'base64tx' });
      mockClient.swapSell.mockResolvedValue({ transaction: 'base64tx' });
      mockClient.confirmTrade.mockResolvedValue({ tradeId: 'trade-2' });
    });

    it('uses Jupiter swap on buy', async () => {
      const result = await trade(
        {
          mint: 'GRADuated1111111111111111111111111111111111',
          direction: 'buy',
          amount: '2.0',
          slippage: 1,
          apiKey: 'key',
          privateKey: 'privkey',
        },
        config
      );

      expect(result.phase).toBe('secondary');
      expect(result.message).toContain('Bought');
      expect(mockClient.swapBuy).toHaveBeenCalledWith('token-2', '2.0', 1);
    });

    it('uses Jupiter swap on sell', async () => {
      const result = await trade(
        {
          mint: 'GRADuated1111111111111111111111111111111111',
          direction: 'sell',
          amount: '100.0',
          slippage: 2,
          apiKey: 'key',
          privateKey: 'privkey',
        },
        config
      );

      expect(result.phase).toBe('secondary');
      expect(result.message).toContain('Sold');
      expect(mockClient.swapSell).toHaveBeenCalledWith('token-2', '100.0', 2);
    });
  });

  it('throws error for unknown token', async () => {
    mockClient.listTokens.mockResolvedValue({ tokens: [] });

    await expect(
      trade(
        {
          mint: 'UnknownMint1111111111111111111111111111111',
          direction: 'buy',
          amount: '1.0',
          apiKey: 'key',
          privateKey: 'privkey',
        },
        config
      )
    ).rejects.toThrow('not found');
  });

  it('throws validation error for invalid direction', async () => {
    await expect(
      trade(
        {
          mint: 'So11111111111111111111111111111111111111112',
          direction: 'hold',
          amount: '1.0',
          apiKey: 'key',
          privateKey: 'privkey',
        },
        config
      )
    ).rejects.toThrow();
  });

  it('throws validation error for invalid mint address', async () => {
    await expect(
      trade(
        {
          mint: 'invalid',
          direction: 'buy',
          amount: '1.0',
          apiKey: 'key',
          privateKey: 'privkey',
        },
        config
      )
    ).rejects.toThrow('Invalid Solana address');
  });

  it('throws validation error for negative amount', async () => {
    await expect(
      trade(
        {
          mint: 'So11111111111111111111111111111111111111112',
          direction: 'buy',
          amount: '-1.0',
          apiKey: 'key',
          privateKey: 'privkey',
        },
        config
      )
    ).rejects.toThrow('positive number');
  });

  it('throws validation error for missing API key', async () => {
    await expect(
      trade(
        {
          mint: 'So11111111111111111111111111111111111111112',
          direction: 'buy',
          amount: '1.0',
          apiKey: '',
          privateKey: 'privkey',
        },
        config
      )
    ).rejects.toThrow('API key is required');
  });

  it('throws validation error for missing private key', async () => {
    await expect(
      trade(
        {
          mint: 'So11111111111111111111111111111111111111112',
          direction: 'buy',
          amount: '1.0',
          apiKey: 'key',
          privateKey: '',
        },
        config
      )
    ).rejects.toThrow('Private key is required');
  });
});
