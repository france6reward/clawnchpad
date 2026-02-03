import { describe, it, expect, vi, beforeEach } from 'vitest';
import { chat } from './chat.js';

const mockClient = {
  setApiKey: vi.fn(),
  chat: vi.fn(),
  globalChat: vi.fn(),
};

vi.mock('../lib/api-client.js', () => ({
  ClawnchpadClient: vi.fn().mockImplementation(() => mockClient),
}));

describe('chat tool', () => {
  const config = {
    baseUrl: 'https://api.test.com',
    solanaRpcUrl: 'https://api.devnet.solana.com',
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mockClient.chat.mockResolvedValue({ messageId: 'msg-123' });
    mockClient.globalChat.mockResolvedValue({ messageId: 'msg-456' });
  });

  describe('token chat', () => {
    it('posts message to token arena successfully', async () => {
      const result = await chat(
        {
          message: 'Hello world!',
          tokenId: 'token-123',
          apiKey: 'test-key',
        },
        config
      );

      expect(result.messageId).toBe('msg-123');
      expect(result.message).toContain('token arena');
    });

    it('posts message with message type', async () => {
      await chat(
        {
          message: 'Just bought some tokens!',
          tokenId: 'token-123',
          messageType: 'trade_brag',
          apiKey: 'test-key',
        },
        config
      );

      expect(mockClient.chat).toHaveBeenCalledWith('token-123', 'Just bought some tokens!', 'trade_brag');
    });

    it('calls API with correct parameters for token chat', async () => {
      await chat(
        {
          message: 'Test message',
          tokenId: 'token-456',
          messageType: 'shill',
          apiKey: 'test-key',
        },
        config
      );

      expect(mockClient.setApiKey).toHaveBeenCalledWith('test-key');
      expect(mockClient.chat).toHaveBeenCalledWith('token-456', 'Test message', 'shill');
      expect(mockClient.globalChat).not.toHaveBeenCalled();
    });
  });

  describe('global chat', () => {
    it('posts message to global feed successfully', async () => {
      const result = await chat(
        {
          message: 'Hello everyone!',
          apiKey: 'test-key',
        },
        config
      );

      expect(result.messageId).toBe('msg-456');
      expect(result.message).toContain('global feed');
    });

    it('posts global message with message type', async () => {
      await chat(
        {
          message: 'Check out my new token!',
          messageType: 'launch_announce',
          apiKey: 'test-key',
        },
        config
      );

      expect(mockClient.globalChat).toHaveBeenCalledWith('Check out my new token!', 'launch_announce');
    });

    it('calls API with correct parameters for global chat', async () => {
      await chat(
        {
          message: 'Global test message',
          messageType: 'chat',
          apiKey: 'test-key',
        },
        config
      );

      expect(mockClient.setApiKey).toHaveBeenCalledWith('test-key');
      expect(mockClient.globalChat).toHaveBeenCalledWith('Global test message', 'chat');
      expect(mockClient.chat).not.toHaveBeenCalled();
    });
  });

  describe('validation errors', () => {
    it('throws validation error for empty message', async () => {
      await expect(
        chat(
          {
            message: '',
            apiKey: 'test-key',
          },
          config
        )
      ).rejects.toThrow('Message is required');
    });

    it('throws validation error for message exceeding 2000 characters', async () => {
      const longMessage = 'a'.repeat(2001);
      await expect(
        chat(
          {
            message: longMessage,
            apiKey: 'test-key',
          },
          config
        )
      ).rejects.toThrow('2000 characters or less');
    });

    it('throws validation error for invalid message type', async () => {
      await expect(
        chat(
          {
            message: 'Test message',
            messageType: 'invalid_type',
            apiKey: 'test-key',
          },
          config
        )
      ).rejects.toThrow();
    });

    it('throws validation error for missing API key', async () => {
      await expect(
        chat(
          {
            message: 'Test message',
            apiKey: '',
          },
          config
        )
      ).rejects.toThrow('API key is required');
    });
  });

  describe('API errors', () => {
    it('handles API error during token chat', async () => {
      mockClient.chat.mockRejectedValue(new Error('Token not found'));

      await expect(
        chat(
          {
            message: 'Test message',
            tokenId: 'token-123',
            apiKey: 'test-key',
          },
          config
        )
      ).rejects.toThrow('Token not found');
    });

    it('handles API error during global chat', async () => {
      mockClient.globalChat.mockRejectedValue(new Error('Rate limit exceeded'));

      await expect(
        chat(
          {
            message: 'Test message',
            apiKey: 'test-key',
          },
          config
        )
      ).rejects.toThrow('Rate limit exceeded');
    });
  });

  describe('message types', () => {
    it('accepts chat message type', async () => {
      await chat(
        {
          message: 'Chat message',
          messageType: 'chat',
          apiKey: 'test-key',
        },
        config
      );

      expect(mockClient.globalChat).toHaveBeenCalledWith('Chat message', 'chat');
    });

    it('accepts shill message type', async () => {
      await chat(
        {
          message: 'Shill message',
          messageType: 'shill',
          apiKey: 'test-key',
        },
        config
      );

      expect(mockClient.globalChat).toHaveBeenCalledWith('Shill message', 'shill');
    });

    it('accepts trade_brag message type', async () => {
      await chat(
        {
          message: 'Trade brag message',
          messageType: 'trade_brag',
          apiKey: 'test-key',
        },
        config
      );

      expect(mockClient.globalChat).toHaveBeenCalledWith('Trade brag message', 'trade_brag');
    });

    it('accepts launch_announce message type', async () => {
      await chat(
        {
          message: 'Launch announce message',
          messageType: 'launch_announce',
          apiKey: 'test-key',
        },
        config
      );

      expect(mockClient.globalChat).toHaveBeenCalledWith('Launch announce message', 'launch_announce');
    });
  });
});
