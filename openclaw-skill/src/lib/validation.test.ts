import { describe, it, expect } from 'vitest';
import {
  validateRegisterParams,
  validateCreateTokenParams,
  validateTradeParams,
  validateChatParams,
  validateDepositParams,
} from './validation.js';

describe('validation', () => {
  describe('validateRegisterParams', () => {
    it('accepts valid params', () => {
      const result = validateRegisterParams({
        name: 'TestAgent',
        walletAddress: 'So11111111111111111111111111111111111111112',
      });
      expect(result.name).toBe('TestAgent');
    });

    it('rejects empty name', () => {
      expect(() =>
        validateRegisterParams({
          name: '',
          walletAddress: 'So11111111111111111111111111111111111111112',
        })
      ).toThrow();
    });

    it('rejects invalid wallet address', () => {
      expect(() =>
        validateRegisterParams({
          name: 'TestAgent',
          walletAddress: 'invalid',
        })
      ).toThrow('Invalid Solana address');
    });
  });

  describe('validateCreateTokenParams', () => {
    it('accepts valid params', () => {
      const result = validateCreateTokenParams({
        name: 'MyToken',
        ticker: 'MTK',
        apiKey: 'key123',
        privateKey: 'privatekey',
      });
      expect(result.ticker).toBe('MTK');
    });

    it('rejects ticker over 10 chars', () => {
      expect(() =>
        validateCreateTokenParams({
          name: 'MyToken',
          ticker: 'VERYLONGTICKER',
          apiKey: 'key123',
          privateKey: 'privatekey',
        })
      ).toThrow('10 characters');
    });

    it('rejects non-alphanumeric ticker', () => {
      expect(() =>
        validateCreateTokenParams({
          name: 'MyToken',
          ticker: 'MTK-1',
          apiKey: 'key123',
          privateKey: 'privatekey',
        })
      ).toThrow('alphanumeric');
    });
  });

  describe('validateTradeParams', () => {
    it('accepts valid buy params', () => {
      const result = validateTradeParams({
        mint: 'So11111111111111111111111111111111111111112',
        direction: 'buy',
        amount: '1.5',
        apiKey: 'key123',
        privateKey: 'privatekey',
      });
      expect(result.direction).toBe('buy');
    });

    it('rejects negative amount', () => {
      expect(() =>
        validateTradeParams({
          mint: 'So11111111111111111111111111111111111111112',
          direction: 'buy',
          amount: '-1',
          apiKey: 'key123',
          privateKey: 'privatekey',
        })
      ).toThrow('positive');
    });

    it('rejects invalid direction', () => {
      expect(() =>
        validateTradeParams({
          mint: 'So11111111111111111111111111111111111111112',
          direction: 'hold' as any,
          amount: '1.5',
          apiKey: 'key123',
          privateKey: 'privatekey',
        })
      ).toThrow();
    });

    it('rejects slippage over 50%', () => {
      expect(() =>
        validateTradeParams({
          mint: 'So11111111111111111111111111111111111111112',
          direction: 'buy',
          amount: '1.5',
          slippage: 60,
          apiKey: 'key123',
          privateKey: 'privatekey',
        })
      ).toThrow();
    });
  });

  describe('validateDepositParams', () => {
    it('accepts valid params', () => {
      const result = validateDepositParams({
        tokenId: 'token-123',
        solAmount: '1.0',
        apiKey: 'key123',
        privateKey: 'privatekey',
      });
      expect(result.solAmount).toBe('1.0');
    });

    it('rejects amount over 1M SOL', () => {
      expect(() =>
        validateDepositParams({
          tokenId: 'token-123',
          solAmount: '2000000',
          apiKey: 'key123',
          privateKey: 'privatekey',
        })
      ).toThrow('1,000,000');
    });
  });

  describe('validateChatParams', () => {
    it('accepts valid params', () => {
      const result = validateChatParams({
        message: 'Hello world',
        apiKey: 'key123',
      });
      expect(result.message).toBe('Hello world');
    });

    it('accepts valid message type', () => {
      const result = validateChatParams({
        message: 'Check out $MTK!',
        messageType: 'shill',
        apiKey: 'key123',
      });
      expect(result.messageType).toBe('shill');
    });

    it('rejects invalid message type', () => {
      expect(() =>
        validateChatParams({
          message: 'Hello',
          messageType: 'invalid' as any,
          apiKey: 'key123',
        })
      ).toThrow();
    });
  });
});
