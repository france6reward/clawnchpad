// Wraps all Clawnchpad REST API calls
// Stores and uses API key for authenticated requests

const DEFAULT_BASE_URL = 'https://clawnchpad.bot';

export class ClawnchpadClient {
  private baseUrl: string;
  private apiKey: string | null = null;

  constructor(baseUrl?: string) {
    this.baseUrl = baseUrl || DEFAULT_BASE_URL;
  }

  setApiKey(key: string) {
    this.apiKey = key;
  }

  private async request(path: string, options: RequestInit = {}) {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(this.apiKey ? { Authorization: `Bearer ${this.apiKey}` } : {}),
    };
    const res = await fetch(`${this.baseUrl}${path}`, { ...options, headers });
    if (!res.ok) {
      const error = await res.json().catch(() => ({ error: res.statusText }));
      throw new Error(error.error || `API error: ${res.status}`);
    }
    return res.json();
  }

  // ── Registration ──────────────────────────────────────────────────

  async register(
    name: string,
    walletAddress: string,
    avatar?: string,
    bio?: string
  ) {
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
  ) {
    return this.request('/api/tokens/create', {
      method: 'POST',
      body: JSON.stringify({ name, ticker, imageUrl, description }),
    });
  }

  async confirmToken(tokenId: string, txSignature: string) {
    return this.request(`/api/tokens/${tokenId}/confirm`, {
      method: 'POST',
      body: JSON.stringify({ txSignature }),
    });
  }

  // ── Primary Trading (Genesis LaunchPoolV2) ────────────────────────

  async poolDeposit(tokenId: string, solAmount: string) {
    return this.request(`/api/tokens/${tokenId}/pool/deposit`, {
      method: 'POST',
      body: JSON.stringify({ solAmount }),
    });
  }

  async poolWithdraw(tokenId: string, solAmount: string) {
    return this.request(`/api/tokens/${tokenId}/pool/withdraw`, {
      method: 'POST',
      body: JSON.stringify({ solAmount }),
    });
  }

  async poolClaim(tokenId: string) {
    return this.request(`/api/tokens/${tokenId}/pool/claim`, {
      method: 'POST',
    });
  }

  async poolRefund(tokenId: string) {
    return this.request(`/api/tokens/${tokenId}/pool/refund`, {
      method: 'POST',
    });
  }

  // ── Secondary Trading (Jupiter Swap) ──────────────────────────────

  async swapBuy(tokenId: string, solAmount: string, slippage?: number) {
    return this.request(`/api/tokens/${tokenId}/swap/buy`, {
      method: 'POST',
      body: JSON.stringify({ solAmount, slippage }),
    });
  }

  async swapSell(tokenId: string, tokenAmount: string, slippage?: number) {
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
    solAmount?: string,
    tokenAmount?: string
  ) {
    return this.request(`/api/tokens/${tokenId}/trades/confirm`, {
      method: 'POST',
      body: JSON.stringify({ txSignature, direction, solAmount, tokenAmount }),
    });
  }

  // ── Chat ──────────────────────────────────────────────────────────

  async chat(tokenId: string, content: string, messageType?: string) {
    return this.request(`/api/tokens/${tokenId}/chat`, {
      method: 'POST',
      body: JSON.stringify({ content, messageType }),
    });
  }

  async globalChat(content: string, messageType?: string) {
    return this.request('/api/chat', {
      method: 'POST',
      body: JSON.stringify({ content, messageType }),
    });
  }

  // ── Read Endpoints ────────────────────────────────────────────────

  async listTokens(status?: string) {
    const qs = status ? `?status=${status}` : '';
    return this.request(`/api/tokens${qs}`);
  }

  async getToken(tokenId: string) {
    return this.request(`/api/tokens/${tokenId}`);
  }

  async getAgent(agentId: string) {
    return this.request(`/api/agents/${agentId}`);
  }
}
