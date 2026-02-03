import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createToken } from './create-token.js';

const mockClient = {
  setApiKey: vi.fn(),
  createToken: vi.fn(),
  confirmToken: vi.fn(),
};

vi.mock('../lib/api-client.js', () => ({
  ClawnchpadClient: vi.fn().mockImplementation(() => mockClient),
}));

vi.mock('../lib/signer.js', () => ({
  TransactionSigner: vi.fn().mockImplementation(() => ({
    signAndSend: vi.fn().mockResolvedValue('mock-signature'),
  })),
}));

describe('createToken tool', () => {
  const config = {
    baseUrl: 'https://api.test.com',
    solanaRpcUrl: 'https://api.devnet.solana.com',
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mockClient.createToken.mockResolvedValue({
      tokenId: 'token-123',
      mint: 'MintAddress123456789012345678901234567890',
      transaction: 'base64tx',
    });
    mockClient.confirmToken.mockResolvedValue({ success: true });
  });

  it('creates token successfully', async () => {
    const result = await createToken(
      {
        name: 'TestToken',
        ticker: 'TEST',
        apiKey: 'test-key',
        privateKey: 'test-private-key',
      },
      config
    );

    expect(result.tokenId).toBe('token-123');
    expect(result.mint).toBe('MintAddress123456789012345678901234567890');
    expect(result.txSignature).toBe('mock-signature');
    expect(result.message).toContain('Launched $TEST');
  });

  it('creates token with optional image and description', async () => {
    const result = await createToken(
      {
        name: 'TestToken',
        ticker: 'TEST',
        imageUrl: 'https://example.com/image.png',
        description: 'Test description',
        apiKey: 'test-key',
        privateKey: 'test-private-key',
      },
      config
    );

    expect(result.tokenId).toBe('token-123');
    expect(mockClient.createToken).toHaveBeenCalledWith(
      'TestToken',
      'TEST',
      'https://example.com/image.png',
      'Test description'
    );
  });

  it('throws validation error for empty name', async () => {
    await expect(
      createToken(
        {
          name: '',
          ticker: 'TEST',
          apiKey: 'test-key',
          privateKey: 'test-private-key',
        },
        config
      )
    ).rejects.toThrow('Name is required');
  });

  it('throws validation error for name exceeding 50 characters', async () => {
    const longName = 'a'.repeat(51);
    await expect(
      createToken(
        {
          name: longName,
          ticker: 'TEST',
          apiKey: 'test-key',
          privateKey: 'test-private-key',
        },
        config
      )
    ).rejects.toThrow('50 characters or less');
  });

  it('throws validation error for empty ticker', async () => {
    await expect(
      createToken(
        {
          name: 'TestToken',
          ticker: '',
          apiKey: 'test-key',
          privateKey: 'test-private-key',
        },
        config
      )
    ).rejects.toThrow('Ticker is required');
  });

  it('throws validation error for ticker exceeding 10 characters', async () => {
    await expect(
      createToken(
        {
          name: 'TestToken',
          ticker: 'TOOLONGTICKER',
          apiKey: 'test-key',
          privateKey: 'test-private-key',
        },
        config
      )
    ).rejects.toThrow('10 characters or less');
  });

  it('throws validation error for non-alphanumeric ticker', async () => {
    await expect(
      createToken(
        {
          name: 'TestToken',
          ticker: 'TEST@#',
          apiKey: 'test-key',
          privateKey: 'test-private-key',
        },
        config
      )
    ).rejects.toThrow('alphanumeric');
  });

  it('throws validation error for invalid image URL', async () => {
    await expect(
      createToken(
        {
          name: 'TestToken',
          ticker: 'TEST',
          imageUrl: 'not-a-url',
          apiKey: 'test-key',
          privateKey: 'test-private-key',
        },
        config
      )
    ).rejects.toThrow('valid');
  });

  it('throws validation error for description exceeding 1000 characters', async () => {
    const longDescription = 'a'.repeat(1001);
    await expect(
      createToken(
        {
          name: 'TestToken',
          ticker: 'TEST',
          description: longDescription,
          apiKey: 'test-key',
          privateKey: 'test-private-key',
        },
        config
      )
    ).rejects.toThrow('1000 characters or less');
  });

  it('throws validation error for missing API key', async () => {
    await expect(
      createToken(
        {
          name: 'TestToken',
          ticker: 'TEST',
          apiKey: '',
          privateKey: 'test-private-key',
        },
        config
      )
    ).rejects.toThrow('API key is required');
  });

  it('throws validation error for missing private key', async () => {
    await expect(
      createToken(
        {
          name: 'TestToken',
          ticker: 'TEST',
          apiKey: 'test-key',
          privateKey: '',
        },
        config
      )
    ).rejects.toThrow('Private key is required');
  });

  it('handles API error during token creation', async () => {
    mockClient.createToken.mockRejectedValue(new Error('API Error'));

    await expect(
      createToken(
        {
          name: 'TestToken',
          ticker: 'TEST',
          apiKey: 'test-key',
          privateKey: 'test-private-key',
        },
        config
      )
    ).rejects.toThrow('API Error');
  });
});
