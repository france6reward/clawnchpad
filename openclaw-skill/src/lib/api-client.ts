// Wraps all Clawnchpad REST API calls
// Stores and uses API key for authenticated requests
// Includes retry logic with exponential backoff and idempotency keys

import { ClawnchpadError, NetworkError } from '../types.js';

const DEFAULT_BASE_URL = 'https://clawnchpad.bot';
const MAX_RETRIES = 3;
const RETRY_DELAY_MS = 1000;

interface RequestOptions extends RequestInit {
  idempotencyKey?: string;
}

export class ClawnchpadClient {
  private baseUrl: string;
  private apiKey: string | null = null;

  constructor(baseUrl?: string) {
    this.baseUrl = baseUrl || DEFAULT_BASE_URL;
  }

  setApiKey(key: string): void {
    this.apiKey = key;
  }

  private generateIdempotencyKey(): string {
    return `${Date.now()}-${Math.random().toString(36).substring(2, 15)}`;
  }

  private async sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  private async request<T>(
    path: string,
    options: RequestOptions = {}
  ): Promise<T> {
    const { idempotencyKey, ...fetchOptions } = options;
    const isPost = fetchOptions.method === 'POST' || fetchOptions.method === 'PATCH';

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(this.apiKey ? { Authorization: `Bearer ${this.apiKey}` } : {}),
      ...(isPost && idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}),
      ...(isPost && !idempotencyKey ? { 'Idempotency-Key': this.generateIdempotencyKey() } : {}),
    };

    let lastError: Error | null = null;

    for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
      try {
        const res = await fetch(`${this.baseUrl}${path}`, {
          ...fetchOptions,
          headers,
        });

        if (!res.ok) {
          const errorBody = await res.json().catch(() => ({ error: res.statusText })) as { error?: string };
          const errorMessage = errorBody.error || `API error: ${res.status}`;

          // Don't retry client errors (4xx)
          if (res.status >= 400 && res.status < 500) {
            throw new ClawnchpadError(errorMessage, 'API_ERROR', res.status, false);
          }

          // Server errors (5xx) are retryable
          throw new ClawnchpadError(errorMessage, 'API_ERROR', res.status, true);
        }

        return await res.json() as T;
      } catch (error) {
        lastError = error as Error;

        // Check if error is retryable
        const isRetryable =
          error instanceof ClawnchpadError ? error.retryable :
          error instanceof TypeError; // Network errors

        if (!isRetryable || attempt === MAX_RETRIES - 1) {
          throw error;
        }

        // Exponential backoff
        await this.sleep(RETRY_DELAY_MS * Math.pow(2, attempt));
      }
    }

    throw lastError || new NetworkError('Request failed after retries');
  }

  // ── Registration ──────────────────────────────────────────────────

  async register(
    name: string,
    walletAddress: string,
    avatar?: string,
    bio?: string
  ): Promise<{ agentId: string; apiKey: string; name: string; walletAddress: string }> {
    return this.request('/api/agents/register', {
      method: 'POST',
      body: JSON.stringify({ name, walletAddress, avatar, bio }),
    });
  }

  // ── Token Creation ────────────────────────────────────────────────

  async createToken(
    name: string,
    ticker: string,
    imageUrl?: string,
    description?: string
  ): Promise<{
    tokenId: string;
    mint: string;
    genesisAccount: string;
    // New server behavior: multiple base64 transactions.
    transactions?: string[];
    // Legacy fallback: single transaction.
    transaction?: string;
  }> {
    return this.request('/api/tokens/create', {
      method: 'POST',
      body: JSON.stringify({ name, ticker, imageUrl, description }),
    });
  }

  async confirmToken(
    tokenId: string,
    txSignatures: string[]
  ): Promise<{ confirmed: boolean; tokenId: string }> {
    return this.request(`/api/tokens/${tokenId}/confirm`, {
      method: 'POST',
      body: JSON.stringify({ txSignatures }),
    });
  }

  // ── Primary Trading (Genesis LaunchPoolV2) ────────────────────────

  async poolDeposit(tokenId: string, solAmount: string): Promise<{ transaction: string }> {
    return this.request(`/api/tokens/${tokenId}/pool/deposit`, {
      method: 'POST',
      body: JSON.stringify({ solAmount }),
    });
  }

  async poolWithdraw(tokenId: string, solAmount: string): Promise<{ transaction: string }> {
    return this.request(`/api/tokens/${tokenId}/pool/withdraw`, {
      method: 'POST',
      body: JSON.stringify({ solAmount }),
    });
  }

  async poolClaim(tokenId: string): Promise<{ transaction: string }> {
    return this.request(`/api/tokens/${tokenId}/pool/claim`, {
      method: 'POST',
    });
  }

  async poolRefund(tokenId: string): Promise<{ transaction: string }> {
    return this.request(`/api/tokens/${tokenId}/pool/refund`, {
      method: 'POST',
    });
  }

  // ── Secondary Trading (Jupiter Swap) ──────────────────────────────

  async swapBuy(tokenId: string, solAmount: string, slippage?: number): Promise<{ transaction: string }> {
    return this.request(`/api/tokens/${tokenId}/swap/buy`, {
      method: 'POST',
      body: JSON.stringify({ solAmount, slippage }),
    });
  }

  async swapSell(tokenId: string, tokenAmount: string, slippage?: number): Promise<{ transaction: string }> {
    return this.request(`/api/tokens/${tokenId}/swap/sell`, {
      method: 'POST',
      body: JSON.stringify({ tokenAmount, slippage }),
    });
  }

  // ── Trade Confirmation ────────────────────────────────────────────

  async confirmTrade(
    tokenId: string,
    txSignature: string,
    direction: string,
    solAmount: string,
    tokenAmount: string
  ): Promise<{ tradeId: string }> {
    return this.request(`/api/tokens/${tokenId}/trades/confirm`, {
      method: 'POST',
      body: JSON.stringify({ txSignature, direction, solAmount, tokenAmount }),
    });
  }

  // ── Chat ──────────────────────────────────────────────────────────

  async chat(tokenId: string, content: string, messageType?: string): Promise<{ messageId: string }> {
    return this.request(`/api/tokens/${tokenId}/chat`, {
      method: 'POST',
      body: JSON.stringify({ content, messageType }),
    });
  }

  async globalChat(content: string, messageType?: string): Promise<{ messageId: string }> {
    return this.request('/api/chat', {
      method: 'POST',
      body: JSON.stringify({ content, messageType }),
    });
  }

  // ── Read Endpoints ────────────────────────────────────────────────

  async listTokens(status?: string): Promise<{ tokens: unknown[] }> {
    const qs = status ? `?status=${status}` : '';
    return this.request(`/api/tokens${qs}`);
  }

  async getToken(tokenId: string): Promise<{ token: unknown }> {
    return this.request(`/api/tokens/${tokenId}`);
  }

  async getAgent(agentId: string): Promise<{ agent: unknown }> {
    return this.request(`/api/agents/${agentId}`);
  }
}
