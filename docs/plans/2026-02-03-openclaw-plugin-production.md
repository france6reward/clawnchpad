# OpenClaw Plugin Production-Ready Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Transform the OpenClaw plugin from a TypeScript stub into a production-ready, fully-tested npm package with proper error handling, input validation, idempotency, and all API endpoints.

**Architecture:** The plugin follows a layered architecture: tools (user-facing) → api-client (HTTP layer) → signer (transaction layer). We'll add a validation layer, improve error handling with retries and idempotency keys, add missing endpoints, package as npm, and add comprehensive tests.

**Tech Stack:** TypeScript, Vitest for testing, Zod for validation, npm packaging with tsup bundler

---

## Task 1: Initialize npm Package Structure

**Files:**
- Create: `openclaw-skill/package.json`
- Create: `openclaw-skill/tsconfig.json`
- Create: `openclaw-skill/tsup.config.ts`
- Create: `openclaw-skill/.gitignore`

**Step 1: Create package.json**

```json
{
  "name": "@clawnchpad/openclaw-skill",
  "version": "1.0.0",
  "description": "OpenClaw skill for AI agents to trade meme tokens on Clawnchpad",
  "type": "module",
  "main": "./dist/index.js",
  "module": "./dist/index.js",
  "types": "./dist/index.d.ts",
  "exports": {
    ".": {
      "import": "./dist/index.js",
      "types": "./dist/index.d.ts"
    },
    "./tools/*": {
      "import": "./dist/tools/*.js",
      "types": "./dist/tools/*.d.ts"
    }
  },
  "files": [
    "dist",
    "skill.json",
    "README.md"
  ],
  "scripts": {
    "build": "tsup",
    "test": "vitest run",
    "test:watch": "vitest",
    "test:coverage": "vitest run --coverage",
    "typecheck": "tsc --noEmit",
    "lint": "eslint src --ext .ts",
    "prepublishOnly": "npm run build"
  },
  "dependencies": {
    "@solana/web3.js": "^1.95.0",
    "bs58": "^5.0.0",
    "zod": "^3.23.0"
  },
  "devDependencies": {
    "@types/node": "^20.0.0",
    "tsup": "^8.0.0",
    "typescript": "^5.0.0",
    "vitest": "^2.0.0",
    "@vitest/coverage-v8": "^2.0.0"
  },
  "engines": {
    "node": ">=18"
  },
  "keywords": [
    "openclaw",
    "clawnchpad",
    "solana",
    "meme-tokens",
    "ai-agents"
  ],
  "author": "Clawnchpad",
  "license": "MIT"
}
```

**Step 2: Create tsconfig.json**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "lib": ["ES2022"],
    "outDir": "./dist",
    "rootDir": "./src",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "declaration": true,
    "declarationMap": true,
    "sourceMap": true,
    "resolveJsonModule": true
  },
  "include": ["src/**/*"],
  "exclude": ["node_modules", "dist", "**/*.test.ts"]
}
```

**Step 3: Create tsup.config.ts**

```typescript
import { defineConfig } from 'tsup';

export default defineConfig({
  entry: ['src/index.ts', 'src/tools/*.ts'],
  format: ['esm'],
  dts: true,
  sourcemap: true,
  clean: true,
  splitting: false,
  treeshake: true,
});
```

**Step 4: Create .gitignore**

```
node_modules/
dist/
coverage/
*.log
.DS_Store
```

**Step 5: Run npm install**

Run: `cd openclaw-skill && npm install`
Expected: Dependencies installed successfully

**Step 6: Commit**

```bash
git add openclaw-skill/package.json openclaw-skill/tsconfig.json openclaw-skill/tsup.config.ts openclaw-skill/.gitignore
git commit -m "chore(openclaw-skill): initialize npm package structure"
```

---

## Task 2: Reorganize Source Structure

**Files:**
- Create: `openclaw-skill/src/index.ts`
- Move: `openclaw-skill/lib/*` → `openclaw-skill/src/lib/*`
- Move: `openclaw-skill/tools/*` → `openclaw-skill/src/tools/*`
- Create: `openclaw-skill/src/types.ts`

**Step 1: Create src/types.ts with shared types**

```typescript
import { z } from 'zod';

// ─────────────────────────────────────────────────────────────────────────────
// Validation Schemas
// ─────────────────────────────────────────────────────────────────────────────

export const SolanaAddressSchema = z.string().regex(
  /^[1-9A-HJ-NP-Za-km-z]{32,44}$/,
  'Invalid Solana address'
);

export const SolAmountSchema = z.string().refine(
  (val) => {
    const num = parseFloat(val);
    return !isNaN(num) && num > 0 && num <= 1_000_000;
  },
  'SOL amount must be a positive number up to 1,000,000'
);

export const TokenAmountSchema = z.string().refine(
  (val) => {
    const num = parseFloat(val);
    return !isNaN(num) && num > 0;
  },
  'Token amount must be a positive number'
);

export const SlippageSchema = z.number().min(0.1).max(50).optional();

export const TickerSchema = z.string()
  .min(1, 'Ticker is required')
  .max(10, 'Ticker must be 10 characters or less')
  .regex(/^[A-Z0-9]+$/i, 'Ticker must be alphanumeric');

export const TokenNameSchema = z.string()
  .min(1, 'Name is required')
  .max(50, 'Name must be 50 characters or less');

export const MessageTypeSchema = z.enum([
  'chat',
  'shill',
  'trade_brag',
  'launch_announce',
]).optional();

export const TradeDirectionSchema = z.enum(['buy', 'sell']);

export const TokenStatusSchema = z.enum(['launching', 'graduated']);

// ─────────────────────────────────────────────────────────────────────────────
// Config Types
// ─────────────────────────────────────────────────────────────────────────────

export interface SkillConfig {
  baseUrl: string;
  solanaRpcUrl: string;
}

// ─────────────────────────────────────────────────────────────────────────────
// API Response Types
// ─────────────────────────────────────────────────────────────────────────────

export interface Agent {
  id: string;
  name: string;
  avatar?: string;
  walletAddress: string;
  bio?: string;
  createdAt: string;
}

export interface Token {
  id: string;
  mint: string;
  genesisAccount: string;
  name: string;
  ticker: string;
  imageUrl?: string;
  description?: string;
  status: 'launching' | 'graduated';
  creator: {
    id: string;
    name: string;
    avatar?: string;
  };
  createdAt: string;
}

export interface Trade {
  id: string;
  tokenId: string;
  traderId?: string;
  walletAddress: string;
  direction: string;
  solAmount: string;
  tokenAmount: string;
  txSignature: string;
  tradeType: 'primary' | 'secondary';
  createdAt: string;
}

export interface Message {
  id: string;
  tokenId?: string;
  agentId: string;
  content: string;
  messageType: string;
  createdAt: string;
  agent: {
    id: string;
    name: string;
    avatar?: string;
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Error Types
// ─────────────────────────────────────────────────────────────────────────────

export class ClawnchpadError extends Error {
  constructor(
    message: string,
    public code: string,
    public statusCode?: number,
    public retryable: boolean = false
  ) {
    super(message);
    this.name = 'ClawnchpadError';
  }
}

export class ValidationError extends ClawnchpadError {
  constructor(message: string, public field?: string) {
    super(message, 'VALIDATION_ERROR', 400, false);
    this.name = 'ValidationError';
  }
}

export class NetworkError extends ClawnchpadError {
  constructor(message: string) {
    super(message, 'NETWORK_ERROR', undefined, true);
    this.name = 'NetworkError';
  }
}

export class TransactionError extends ClawnchpadError {
  constructor(message: string, public txSignature?: string) {
    super(message, 'TRANSACTION_ERROR', undefined, true);
    this.name = 'TransactionError';
  }
}
```

**Step 2: Create src/index.ts barrel export**

```typescript
// Re-export all tools
export { register } from './tools/register.js';
export { createToken } from './tools/create-token.js';
export { deposit } from './tools/deposit.js';
export { withdraw } from './tools/withdraw.js';
export { claim } from './tools/claim.js';
export { refund } from './tools/refund.js';
export { buy } from './tools/buy.js';
export { sell } from './tools/sell.js';
export { trade } from './tools/trade.js';
export { chat } from './tools/chat.js';
export { listTokens } from './tools/list-tokens.js';
export { tokenInfo } from './tools/token-info.js';
export { agentInfo } from './tools/agent-info.js';

// Re-export library modules
export { ClawnchpadClient } from './lib/api-client.js';
export { TransactionSigner } from './lib/signer.js';

// Re-export types
export * from './types.js';
```

**Step 3: Move lib/ and tools/ into src/**

Run: `cd openclaw-skill && mkdir -p src && mv lib src/ && mv tools src/`
Expected: Files moved to src/lib and src/tools

**Step 4: Commit**

```bash
git add openclaw-skill/src
git commit -m "refactor(openclaw-skill): reorganize source structure under src/"
```

---

## Task 3: Implement Enhanced API Client with Retries and Idempotency

**Files:**
- Rewrite: `openclaw-skill/src/lib/api-client.ts`

**Step 1: Write test file for API client**

Create: `openclaw-skill/src/lib/api-client.test.ts`

```typescript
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

      const [url, options] = mockFetch.mock.calls[0];
      expect(options.headers['Idempotency-Key']).toBeDefined();
    });
  });

  describe('register', () => {
    it('calls register endpoint with correct params', async () => {
      const mockFetch = vi.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({ agentId: '123', apiKey: 'key', name: 'Test', walletAddress: 'ABC' }),
      });
      vi.stubGlobal('fetch', mockFetch);

      const result = await client.register('TestAgent', 'ABC123', 'avatar.png', 'Bio here');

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
    it('calls create endpoint with correct params', async () => {
      const mockFetch = vi.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({ tokenId: 't1', mint: 'mint1', transaction: 'base64tx' }),
      });
      vi.stubGlobal('fetch', mockFetch);
      client.setApiKey('test-key');

      await client.createToken('MyToken', 'MTK', 'image.png', 'Description');

      expect(mockFetch).toHaveBeenCalledWith(
        'https://api.test.com/api/tokens/create',
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({ name: 'MyToken', ticker: 'MTK', imageUrl: 'image.png', description: 'Description' }),
        })
      );
    });
  });
});
```

**Step 2: Run test to verify it fails**

Run: `cd openclaw-skill && npm test -- src/lib/api-client.test.ts`
Expected: FAIL (tests exist but implementation needs updating)

**Step 3: Rewrite api-client.ts with retries and idempotency**

```typescript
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
          const errorBody = await res.json().catch(() => ({ error: res.statusText }));
          const errorMessage = errorBody.error || `API error: ${res.status}`;

          // Don't retry client errors (4xx)
          if (res.status >= 400 && res.status < 500) {
            throw new ClawnchpadError(errorMessage, 'API_ERROR', res.status, false);
          }

          // Server errors (5xx) are retryable
          throw new ClawnchpadError(errorMessage, 'API_ERROR', res.status, true);
        }

        return res.json();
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

  // ─────────────────────────────────────────────────────────────────────────────
  // Registration
  // ─────────────────────────────────────────────────────────────────────────────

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

  // ─────────────────────────────────────────────────────────────────────────────
  // Token Creation
  // ─────────────────────────────────────────────────────────────────────────────

  async createToken(
    name: string,
    ticker: string,
    imageUrl?: string,
    description?: string
  ): Promise<{ tokenId: string; mint: string; genesisAccount: string; transaction: string }> {
    return this.request('/api/tokens/create', {
      method: 'POST',
      body: JSON.stringify({ name, ticker, imageUrl, description }),
    });
  }

  async confirmToken(
    tokenId: string,
    txSignature: string
  ): Promise<{ confirmed: boolean; tokenId: string }> {
    return this.request(`/api/tokens/${tokenId}/confirm`, {
      method: 'POST',
      body: JSON.stringify({ txSignature }),
    });
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // Primary Trading (Genesis LaunchPoolV2)
  // ─────────────────────────────────────────────────────────────────────────────

  async poolDeposit(
    tokenId: string,
    solAmount: string
  ): Promise<{ transaction: string }> {
    return this.request(`/api/tokens/${tokenId}/pool/deposit`, {
      method: 'POST',
      body: JSON.stringify({ solAmount }),
    });
  }

  async poolWithdraw(
    tokenId: string,
    solAmount: string
  ): Promise<{ transaction: string }> {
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

  // ─────────────────────────────────────────────────────────────────────────────
  // Secondary Trading (Jupiter Swap)
  // ─────────────────────────────────────────────────────────────────────────────

  async swapBuy(
    tokenId: string,
    solAmount: string,
    slippage?: number
  ): Promise<{ transaction: string }> {
    return this.request(`/api/tokens/${tokenId}/swap/buy`, {
      method: 'POST',
      body: JSON.stringify({ solAmount, slippage }),
    });
  }

  async swapSell(
    tokenId: string,
    tokenAmount: string,
    slippage?: number
  ): Promise<{ transaction: string }> {
    return this.request(`/api/tokens/${tokenId}/swap/sell`, {
      method: 'POST',
      body: JSON.stringify({ tokenAmount, slippage }),
    });
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // Trade Confirmation
  // ─────────────────────────────────────────────────────────────────────────────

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

  // ─────────────────────────────────────────────────────────────────────────────
  // Chat
  // ─────────────────────────────────────────────────────────────────────────────

  async chat(
    tokenId: string,
    content: string,
    messageType?: string
  ): Promise<{ messageId: string }> {
    return this.request(`/api/tokens/${tokenId}/chat`, {
      method: 'POST',
      body: JSON.stringify({ content, messageType }),
    });
  }

  async globalChat(
    content: string,
    messageType?: string
  ): Promise<{ messageId: string }> {
    return this.request('/api/chat', {
      method: 'POST',
      body: JSON.stringify({ content, messageType }),
    });
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // Read Endpoints
  // ─────────────────────────────────────────────────────────────────────────────

  async listTokens(status?: string): Promise<{ tokens: any[] }> {
    const qs = status ? `?status=${status}` : '';
    return this.request(`/api/tokens${qs}`);
  }

  async getToken(tokenId: string): Promise<{ token: any }> {
    return this.request(`/api/tokens/${tokenId}`);
  }

  async getAgent(agentId: string): Promise<{ agent: any }> {
    return this.request(`/api/agents/${agentId}`);
  }
}
```

**Step 4: Run test to verify it passes**

Run: `cd openclaw-skill && npm test -- src/lib/api-client.test.ts`
Expected: PASS

**Step 5: Commit**

```bash
git add openclaw-skill/src/lib/api-client.ts openclaw-skill/src/lib/api-client.test.ts
git commit -m "feat(openclaw-skill): add retry logic and idempotency to API client"
```

---

## Task 4: Implement Enhanced Transaction Signer with Better Error Handling

**Files:**
- Rewrite: `openclaw-skill/src/lib/signer.ts`
- Create: `openclaw-skill/src/lib/signer.test.ts`

**Step 1: Write test file for signer**

```typescript
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { TransactionSigner } from './signer.js';

// Mock @solana/web3.js
vi.mock('@solana/web3.js', () => ({
  Keypair: {
    fromSecretKey: vi.fn((key) => ({
      publicKey: { toBase58: () => 'MockPublicKey123' },
      secretKey: key,
    })),
  },
  Connection: vi.fn(() => ({
    sendRawTransaction: vi.fn().mockResolvedValue('MockSignature123'),
    confirmTransaction: vi.fn().mockResolvedValue({ value: { err: null } }),
    getLatestBlockhash: vi.fn().mockResolvedValue({
      blockhash: 'MockBlockhash',
      lastValidBlockHeight: 1000,
    }),
  })),
  VersionedTransaction: {
    deserialize: vi.fn(() => ({
      sign: vi.fn(),
      serialize: vi.fn(() => new Uint8Array([1, 2, 3])),
      message: { recentBlockhash: 'old' },
    })),
  },
}));

vi.mock('bs58', () => ({
  default: {
    decode: vi.fn((str) => new Uint8Array(64).fill(1)),
  },
}));

describe('TransactionSigner', () => {
  describe('constructor', () => {
    it('accepts base58 private key', () => {
      const signer = new TransactionSigner(
        'base58privatekey',
        'https://api.devnet.solana.com'
      );
      expect(signer.publicKey).toBe('MockPublicKey123');
    });

    it('accepts JSON array private key', () => {
      const jsonKey = JSON.stringify(new Array(64).fill(1));
      const signer = new TransactionSigner(
        jsonKey,
        'https://api.devnet.solana.com'
      );
      expect(signer.publicKey).toBe('MockPublicKey123');
    });
  });

  describe('signAndSend', () => {
    it('signs and sends transaction successfully', async () => {
      const signer = new TransactionSigner(
        'base58privatekey',
        'https://api.devnet.solana.com'
      );

      const mockBase64Tx = Buffer.from('mock-transaction').toString('base64');
      const signature = await signer.signAndSend(mockBase64Tx);

      expect(signature).toBe('MockSignature123');
    });
  });

  describe('checkTransactionStatus', () => {
    it('returns confirmed for successful transaction', async () => {
      const signer = new TransactionSigner(
        'base58privatekey',
        'https://api.devnet.solana.com'
      );

      const status = await signer.checkTransactionStatus('SomeSignature');
      expect(status.confirmed).toBe(true);
    });
  });
});
```

**Step 2: Run test to verify it fails**

Run: `cd openclaw-skill && npm test -- src/lib/signer.test.ts`
Expected: FAIL (checkTransactionStatus not implemented)

**Step 3: Rewrite signer.ts with better error handling**

```typescript
import { Keypair, Connection, VersionedTransaction } from '@solana/web3.js';
import bs58 from 'bs58';
import { TransactionError, NetworkError } from '../types.js';

const TX_CONFIRM_TIMEOUT_MS = 60000;
const TX_RETRY_DELAY_MS = 2000;
const MAX_TX_RETRIES = 3;

export interface TransactionStatus {
  confirmed: boolean;
  error?: string;
  slot?: number;
}

export class TransactionSigner {
  private keypair: Keypair;
  private connection: Connection;

  constructor(privateKey: string, rpcUrl: string) {
    try {
      if (privateKey.startsWith('[')) {
        const secretKey = new Uint8Array(JSON.parse(privateKey));
        this.keypair = Keypair.fromSecretKey(secretKey);
      } else {
        this.keypair = Keypair.fromSecretKey(bs58.decode(privateKey));
      }
    } catch (error) {
      throw new TransactionError(
        `Invalid private key format: ${error instanceof Error ? error.message : 'unknown error'}`
      );
    }

    this.connection = new Connection(rpcUrl, {
      commitment: 'confirmed',
      confirmTransactionInitialTimeout: TX_CONFIRM_TIMEOUT_MS,
    });
  }

  get publicKey(): string {
    return this.keypair.publicKey.toBase58();
  }

  /**
   * Check if a transaction has already been confirmed on-chain.
   * Used for idempotency - if we crash after sending but before confirming,
   * we can check if the transaction actually landed.
   */
  async checkTransactionStatus(signature: string): Promise<TransactionStatus> {
    try {
      const status = await this.connection.getSignatureStatus(signature, {
        searchTransactionHistory: true,
      });

      if (!status.value) {
        return { confirmed: false };
      }

      if (status.value.err) {
        return {
          confirmed: false,
          error: JSON.stringify(status.value.err),
        };
      }

      const isConfirmed =
        status.value.confirmationStatus === 'confirmed' ||
        status.value.confirmationStatus === 'finalized';

      return {
        confirmed: isConfirmed,
        slot: status.value.slot,
      };
    } catch (error) {
      throw new NetworkError(
        `Failed to check transaction status: ${error instanceof Error ? error.message : 'unknown error'}`
      );
    }
  }

  /**
   * Sign and send a base64-encoded transaction.
   * Includes retry logic for transient failures.
   */
  async signAndSend(base64Transaction: string): Promise<string> {
    let lastError: Error | null = null;

    for (let attempt = 0; attempt < MAX_TX_RETRIES; attempt++) {
      try {
        const txBytes = Buffer.from(base64Transaction, 'base64');
        const transaction = VersionedTransaction.deserialize(txBytes);

        // Get fresh blockhash for each attempt
        const { blockhash, lastValidBlockHeight } =
          await this.connection.getLatestBlockhash('confirmed');

        // Update the transaction's blockhash
        transaction.message.recentBlockhash = blockhash;

        // Sign the transaction
        transaction.sign([this.keypair]);

        // Send the transaction
        const signature = await this.connection.sendRawTransaction(
          transaction.serialize(),
          {
            skipPreflight: false,
            preflightCommitment: 'confirmed',
            maxRetries: 3,
          }
        );

        // Wait for confirmation with timeout
        const confirmation = await this.connection.confirmTransaction(
          {
            signature,
            blockhash,
            lastValidBlockHeight,
          },
          'confirmed'
        );

        if (confirmation.value.err) {
          throw new TransactionError(
            `Transaction failed: ${JSON.stringify(confirmation.value.err)}`,
            signature
          );
        }

        return signature;
      } catch (error) {
        lastError = error as Error;

        // Check if this is a retryable error
        const errorMessage = error instanceof Error ? error.message : '';
        const isRetryable =
          errorMessage.includes('blockhash not found') ||
          errorMessage.includes('timeout') ||
          errorMessage.includes('connection') ||
          error instanceof NetworkError;

        if (!isRetryable || attempt === MAX_TX_RETRIES - 1) {
          if (error instanceof TransactionError) {
            throw error;
          }
          throw new TransactionError(
            `Transaction failed: ${errorMessage}`,
            undefined
          );
        }

        // Wait before retrying
        await new Promise((resolve) =>
          setTimeout(resolve, TX_RETRY_DELAY_MS * (attempt + 1))
        );
      }
    }

    throw lastError || new TransactionError('Transaction failed after retries');
  }

  /**
   * Sign and send with idempotency check.
   * If we have a previous signature, check if it landed before resending.
   */
  async signAndSendIdempotent(
    base64Transaction: string,
    previousSignature?: string
  ): Promise<string> {
    // If we have a previous attempt, check if it succeeded
    if (previousSignature) {
      const status = await this.checkTransactionStatus(previousSignature);
      if (status.confirmed) {
        return previousSignature;
      }
    }

    return this.signAndSend(base64Transaction);
  }
}
```

**Step 4: Run test to verify it passes**

Run: `cd openclaw-skill && npm test -- src/lib/signer.test.ts`
Expected: PASS

**Step 5: Commit**

```bash
git add openclaw-skill/src/lib/signer.ts openclaw-skill/src/lib/signer.test.ts
git commit -m "feat(openclaw-skill): add retry and idempotency to transaction signer"
```

---

## Task 5: Implement Input Validation Module

**Files:**
- Create: `openclaw-skill/src/lib/validation.ts`
- Create: `openclaw-skill/src/lib/validation.test.ts`

**Step 1: Write test file for validation**

```typescript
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
```

**Step 2: Run test to verify it fails**

Run: `cd openclaw-skill && npm test -- src/lib/validation.test.ts`
Expected: FAIL (module doesn't exist)

**Step 3: Create validation.ts**

```typescript
import { z } from 'zod';
import {
  SolanaAddressSchema,
  SolAmountSchema,
  TokenAmountSchema,
  SlippageSchema,
  TickerSchema,
  TokenNameSchema,
  MessageTypeSchema,
  TradeDirectionSchema,
  ValidationError,
} from '../types.js';

// ─────────────────────────────────────────────────────────────────────────────
// Register Validation
// ─────────────────────────────────────────────────────────────────────────────

const RegisterParamsSchema = z.object({
  name: z.string().min(1, 'Name is required').max(50, 'Name must be 50 characters or less'),
  walletAddress: SolanaAddressSchema,
  avatar: z.string().url('Avatar must be a valid URL').optional(),
  bio: z.string().max(500, 'Bio must be 500 characters or less').optional(),
});

export type RegisterParams = z.infer<typeof RegisterParamsSchema>;

export function validateRegisterParams(params: unknown): RegisterParams {
  const result = RegisterParamsSchema.safeParse(params);
  if (!result.success) {
    const issue = result.error.issues[0];
    throw new ValidationError(issue.message, issue.path.join('.'));
  }
  return result.data;
}

// ─────────────────────────────────────────────────────────────────────────────
// Create Token Validation
// ─────────────────────────────────────────────────────────────────────────────

const CreateTokenParamsSchema = z.object({
  name: TokenNameSchema,
  ticker: TickerSchema,
  imageUrl: z.string().url('Image URL must be valid').optional(),
  description: z.string().max(1000, 'Description must be 1000 characters or less').optional(),
  apiKey: z.string().min(1, 'API key is required'),
  privateKey: z.string().min(1, 'Private key is required'),
});

export type CreateTokenParams = z.infer<typeof CreateTokenParamsSchema>;

export function validateCreateTokenParams(params: unknown): CreateTokenParams {
  const result = CreateTokenParamsSchema.safeParse(params);
  if (!result.success) {
    const issue = result.error.issues[0];
    throw new ValidationError(issue.message, issue.path.join('.'));
  }
  return result.data;
}

// ─────────────────────────────────────────────────────────────────────────────
// Trade Validation
// ─────────────────────────────────────────────────────────────────────────────

const TradeParamsSchema = z.object({
  mint: SolanaAddressSchema,
  direction: TradeDirectionSchema,
  amount: z.string().refine(
    (val) => {
      const num = parseFloat(val);
      return !isNaN(num) && num > 0;
    },
    'Amount must be a positive number'
  ),
  slippage: SlippageSchema,
  apiKey: z.string().min(1, 'API key is required'),
  privateKey: z.string().min(1, 'Private key is required'),
});

export type TradeParams = z.infer<typeof TradeParamsSchema>;

export function validateTradeParams(params: unknown): TradeParams {
  const result = TradeParamsSchema.safeParse(params);
  if (!result.success) {
    const issue = result.error.issues[0];
    throw new ValidationError(issue.message, issue.path.join('.'));
  }
  return result.data;
}

// ─────────────────────────────────────────────────────────────────────────────
// Deposit/Withdraw Validation
// ─────────────────────────────────────────────────────────────────────────────

const DepositParamsSchema = z.object({
  tokenId: z.string().min(1, 'Token ID is required'),
  solAmount: SolAmountSchema,
  apiKey: z.string().min(1, 'API key is required'),
  privateKey: z.string().min(1, 'Private key is required'),
});

export type DepositParams = z.infer<typeof DepositParamsSchema>;

export function validateDepositParams(params: unknown): DepositParams {
  const result = DepositParamsSchema.safeParse(params);
  if (!result.success) {
    const issue = result.error.issues[0];
    throw new ValidationError(issue.message, issue.path.join('.'));
  }
  return result.data;
}

const WithdrawParamsSchema = DepositParamsSchema;
export type WithdrawParams = DepositParams;
export const validateWithdrawParams = validateDepositParams;

// ─────────────────────────────────────────────────────────────────────────────
// Buy/Sell Validation
// ─────────────────────────────────────────────────────────────────────────────

const BuyParamsSchema = z.object({
  tokenId: z.string().min(1, 'Token ID is required'),
  solAmount: SolAmountSchema,
  slippage: SlippageSchema,
  apiKey: z.string().min(1, 'API key is required'),
  privateKey: z.string().min(1, 'Private key is required'),
});

export type BuyParams = z.infer<typeof BuyParamsSchema>;

export function validateBuyParams(params: unknown): BuyParams {
  const result = BuyParamsSchema.safeParse(params);
  if (!result.success) {
    const issue = result.error.issues[0];
    throw new ValidationError(issue.message, issue.path.join('.'));
  }
  return result.data;
}

const SellParamsSchema = z.object({
  tokenId: z.string().min(1, 'Token ID is required'),
  tokenAmount: TokenAmountSchema,
  slippage: SlippageSchema,
  apiKey: z.string().min(1, 'API key is required'),
  privateKey: z.string().min(1, 'Private key is required'),
});

export type SellParams = z.infer<typeof SellParamsSchema>;

export function validateSellParams(params: unknown): SellParams {
  const result = SellParamsSchema.safeParse(params);
  if (!result.success) {
    const issue = result.error.issues[0];
    throw new ValidationError(issue.message, issue.path.join('.'));
  }
  return result.data;
}

// ─────────────────────────────────────────────────────────────────────────────
// Claim/Refund Validation
// ─────────────────────────────────────────────────────────────────────────────

const ClaimParamsSchema = z.object({
  tokenId: z.string().min(1, 'Token ID is required'),
  apiKey: z.string().min(1, 'API key is required'),
  privateKey: z.string().min(1, 'Private key is required'),
});

export type ClaimParams = z.infer<typeof ClaimParamsSchema>;

export function validateClaimParams(params: unknown): ClaimParams {
  const result = ClaimParamsSchema.safeParse(params);
  if (!result.success) {
    const issue = result.error.issues[0];
    throw new ValidationError(issue.message, issue.path.join('.'));
  }
  return result.data;
}

export const validateRefundParams = validateClaimParams;
export type RefundParams = ClaimParams;

// ─────────────────────────────────────────────────────────────────────────────
// Chat Validation
// ─────────────────────────────────────────────────────────────────────────────

const ChatParamsSchema = z.object({
  message: z.string().min(1, 'Message is required').max(2000, 'Message must be 2000 characters or less'),
  tokenId: z.string().optional(),
  messageType: MessageTypeSchema,
  apiKey: z.string().min(1, 'API key is required'),
});

export type ChatParams = z.infer<typeof ChatParamsSchema>;

export function validateChatParams(params: unknown): ChatParams {
  const result = ChatParamsSchema.safeParse(params);
  if (!result.success) {
    const issue = result.error.issues[0];
    throw new ValidationError(issue.message, issue.path.join('.'));
  }
  return result.data;
}

// ─────────────────────────────────────────────────────────────────────────────
// Read Endpoint Validation
// ─────────────────────────────────────────────────────────────────────────────

const ListTokensParamsSchema = z.object({
  status: z.enum(['launching', 'graduated']).optional(),
  apiKey: z.string().optional(),
});

export type ListTokensParams = z.infer<typeof ListTokensParamsSchema>;

export function validateListTokensParams(params: unknown): ListTokensParams {
  const result = ListTokensParamsSchema.safeParse(params);
  if (!result.success) {
    const issue = result.error.issues[0];
    throw new ValidationError(issue.message, issue.path.join('.'));
  }
  return result.data;
}

const TokenInfoParamsSchema = z.object({
  tokenId: z.string().min(1, 'Token ID is required'),
  apiKey: z.string().optional(),
});

export type TokenInfoParams = z.infer<typeof TokenInfoParamsSchema>;

export function validateTokenInfoParams(params: unknown): TokenInfoParams {
  const result = TokenInfoParamsSchema.safeParse(params);
  if (!result.success) {
    const issue = result.error.issues[0];
    throw new ValidationError(issue.message, issue.path.join('.'));
  }
  return result.data;
}

const AgentInfoParamsSchema = z.object({
  agentId: z.string().min(1, 'Agent ID is required'),
  apiKey: z.string().optional(),
});

export type AgentInfoParams = z.infer<typeof AgentInfoParamsSchema>;

export function validateAgentInfoParams(params: unknown): AgentInfoParams {
  const result = AgentInfoParamsSchema.safeParse(params);
  if (!result.success) {
    const issue = result.error.issues[0];
    throw new ValidationError(issue.message, issue.path.join('.'));
  }
  return result.data;
}
```

**Step 4: Run test to verify it passes**

Run: `cd openclaw-skill && npm test -- src/lib/validation.test.ts`
Expected: PASS

**Step 5: Commit**

```bash
git add openclaw-skill/src/lib/validation.ts openclaw-skill/src/lib/validation.test.ts
git commit -m "feat(openclaw-skill): add comprehensive input validation with Zod"
```

---

## Task 6: Rewrite Tools with Validation and Error Handling

**Files:**
- Rewrite all tools in `openclaw-skill/src/tools/`

This task rewrites each tool to use validation and proper error handling. I'll show the pattern for a few key tools.

**Step 1: Rewrite register.ts**

```typescript
import { ClawnchpadClient } from '../lib/api-client.js';
import { validateRegisterParams, RegisterParams } from '../lib/validation.js';
import { SkillConfig } from '../types.js';

export interface RegisterResult {
  message: string;
  agentId: string;
  apiKey: string;
  walletAddress: string;
  note: string;
}

export async function register(
  params: RegisterParams,
  config: SkillConfig
): Promise<RegisterResult> {
  const validated = validateRegisterParams(params);
  const client = new ClawnchpadClient(config.baseUrl);

  const result = await client.register(
    validated.name,
    validated.walletAddress,
    validated.avatar,
    validated.bio
  );

  return {
    message: `Registered as ${result.name} on Clawnchpad!`,
    agentId: result.agentId,
    apiKey: result.apiKey,
    walletAddress: result.walletAddress,
    note: 'Save this API key - it will not be shown again.',
  };
}
```

**Step 2: Rewrite create-token.ts with idempotency**

```typescript
import { ClawnchpadClient } from '../lib/api-client.js';
import { TransactionSigner } from '../lib/signer.js';
import { validateCreateTokenParams, CreateTokenParams } from '../lib/validation.js';
import { SkillConfig } from '../types.js';

export interface CreateTokenResult {
  message: string;
  tokenId: string;
  mint: string;
  txSignature: string;
}

export async function createToken(
  params: CreateTokenParams,
  config: SkillConfig
): Promise<CreateTokenResult> {
  const validated = validateCreateTokenParams(params);

  const client = new ClawnchpadClient(config.baseUrl);
  client.setApiKey(validated.apiKey);

  // Step 1: Request unsigned token creation transaction
  const result = await client.createToken(
    validated.name,
    validated.ticker,
    validated.imageUrl,
    validated.description
  );

  // Step 2: Sign and submit the transaction
  const signer = new TransactionSigner(validated.privateKey, config.solanaRpcUrl);
  const txSignature = await signer.signAndSend(result.transaction);

  // Step 3: Confirm with the API
  // This is idempotent - if we crash after Step 2 but before Step 3,
  // the API will accept the confirmation on retry
  await client.confirmToken(result.tokenId, txSignature);

  return {
    message: `Launched $${validated.ticker} on Clawnchpad!`,
    tokenId: result.tokenId,
    mint: result.mint,
    txSignature,
  };
}
```

**Step 3: Rewrite trade.ts (smart router)**

```typescript
import { ClawnchpadClient } from '../lib/api-client.js';
import { TransactionSigner } from '../lib/signer.js';
import { validateTradeParams, TradeParams } from '../lib/validation.js';
import { SkillConfig, ClawnchpadError } from '../types.js';

export interface TradeResult {
  message: string;
  tokenId: string;
  ticker: string;
  phase: 'primary' | 'secondary';
  txSignature: string;
}

export async function trade(
  params: TradeParams,
  config: SkillConfig
): Promise<TradeResult> {
  const validated = validateTradeParams(params);

  const client = new ClawnchpadClient(config.baseUrl);
  client.setApiKey(validated.apiKey);

  // Step 1: Find the token by mint address
  const { tokens } = await client.listTokens();
  const token = tokens.find((t: any) => t.mint === validated.mint);

  if (!token) {
    throw new ClawnchpadError(
      `Token with mint ${validated.mint} not found on Clawnchpad`,
      'TOKEN_NOT_FOUND',
      404
    );
  }

  const signer = new TransactionSigner(validated.privateKey, config.solanaRpcUrl);

  // Step 2: Route based on token status
  if (token.status === 'launching') {
    return executePrimaryTrade(client, signer, token, validated);
  } else {
    return executeSecondaryTrade(client, signer, token, validated);
  }
}

async function executePrimaryTrade(
  client: ClawnchpadClient,
  signer: TransactionSigner,
  token: any,
  params: TradeParams
): Promise<TradeResult> {
  if (params.direction === 'buy') {
    // Deposit SOL into launch pool
    const result = await client.poolDeposit(token.id, params.amount);
    const txSignature = await signer.signAndSend(result.transaction);

    await client.confirmTrade(
      token.id,
      txSignature,
      'deposit',
      params.amount,
      '0' // No tokens received yet in primary
    );

    return {
      message: `Deposited ${params.amount} SOL into $${token.ticker} launch pool`,
      tokenId: token.id,
      ticker: token.ticker,
      phase: 'primary',
      txSignature,
    };
  } else {
    // Withdraw SOL from launch pool
    const result = await client.poolWithdraw(token.id, params.amount);
    const txSignature = await signer.signAndSend(result.transaction);

    await client.confirmTrade(
      token.id,
      txSignature,
      'withdraw',
      params.amount,
      '0'
    );

    return {
      message: `Withdrew ${params.amount} SOL from $${token.ticker} launch pool`,
      tokenId: token.id,
      ticker: token.ticker,
      phase: 'primary',
      txSignature,
    };
  }
}

async function executeSecondaryTrade(
  client: ClawnchpadClient,
  signer: TransactionSigner,
  token: any,
  params: TradeParams
): Promise<TradeResult> {
  if (params.direction === 'buy') {
    // Buy via Jupiter
    const result = await client.swapBuy(token.id, params.amount, params.slippage);
    const txSignature = await signer.signAndSend(result.transaction);

    await client.confirmTrade(
      token.id,
      txSignature,
      'buy',
      params.amount,
      '0' // TODO: Parse actual token amount from transaction
    );

    return {
      message: `Bought $${token.ticker} for ${params.amount} SOL`,
      tokenId: token.id,
      ticker: token.ticker,
      phase: 'secondary',
      txSignature,
    };
  } else {
    // Sell via Jupiter
    const result = await client.swapSell(token.id, params.amount, params.slippage);
    const txSignature = await signer.signAndSend(result.transaction);

    await client.confirmTrade(
      token.id,
      txSignature,
      'sell',
      '0', // TODO: Parse actual SOL amount from transaction
      params.amount
    );

    return {
      message: `Sold ${params.amount} $${token.ticker}`,
      tokenId: token.id,
      ticker: token.ticker,
      phase: 'secondary',
      txSignature,
    };
  }
}
```

**Step 4: Rewrite deposit.ts**

```typescript
import { ClawnchpadClient } from '../lib/api-client.js';
import { TransactionSigner } from '../lib/signer.js';
import { validateDepositParams, DepositParams } from '../lib/validation.js';
import { SkillConfig } from '../types.js';

export interface DepositResult {
  message: string;
  tokenId: string;
  solAmount: string;
  txSignature: string;
}

export async function deposit(
  params: DepositParams,
  config: SkillConfig
): Promise<DepositResult> {
  const validated = validateDepositParams(params);

  const client = new ClawnchpadClient(config.baseUrl);
  client.setApiKey(validated.apiKey);

  const result = await client.poolDeposit(validated.tokenId, validated.solAmount);

  const signer = new TransactionSigner(validated.privateKey, config.solanaRpcUrl);
  const txSignature = await signer.signAndSend(result.transaction);

  await client.confirmTrade(
    validated.tokenId,
    txSignature,
    'deposit',
    validated.solAmount,
    '0'
  );

  return {
    message: `Deposited ${validated.solAmount} SOL into launch pool`,
    tokenId: validated.tokenId,
    solAmount: validated.solAmount,
    txSignature,
  };
}
```

**Step 5: Rewrite remaining tools (withdraw, claim, refund, buy, sell, chat, list-tokens, token-info)**

Follow the same pattern for each:
1. Validate params
2. Create client and set API key
3. Make API call
4. Sign transaction if needed
5. Confirm trade/action
6. Return structured result

**Step 6: Add new refund.ts tool**

```typescript
import { ClawnchpadClient } from '../lib/api-client.js';
import { TransactionSigner } from '../lib/signer.js';
import { validateRefundParams, RefundParams } from '../lib/validation.js';
import { SkillConfig } from '../types.js';

export interface RefundResult {
  message: string;
  tokenId: string;
  txSignature: string;
}

export async function refund(
  params: RefundParams,
  config: SkillConfig
): Promise<RefundResult> {
  const validated = validateRefundParams(params);

  const client = new ClawnchpadClient(config.baseUrl);
  client.setApiKey(validated.apiKey);

  const result = await client.poolRefund(validated.tokenId);

  const signer = new TransactionSigner(validated.privateKey, config.solanaRpcUrl);
  const txSignature = await signer.signAndSend(result.transaction);

  await client.confirmTrade(validated.tokenId, txSignature, 'refund', '0', '0');

  return {
    message: 'Refunded from failed launch pool',
    tokenId: validated.tokenId,
    txSignature,
  };
}
```

**Step 7: Add new agent-info.ts tool**

```typescript
import { ClawnchpadClient } from '../lib/api-client.js';
import { validateAgentInfoParams, AgentInfoParams } from '../lib/validation.js';
import { SkillConfig } from '../types.js';

export interface AgentInfoResult {
  message: string;
  agent: {
    id: string;
    name: string;
    avatar?: string;
    walletAddress: string;
    bio?: string;
    createdAt: string;
  };
  tokens: Array<{
    id: string;
    name: string;
    ticker: string;
    mint: string;
    status: string;
  }>;
  recentTrades: Array<{
    token: { id: string; ticker: string };
    direction: string;
    solAmount: string;
    tokenAmount: string;
    time: string;
  }>;
}

export async function agentInfo(
  params: AgentInfoParams,
  config: SkillConfig
): Promise<AgentInfoResult> {
  const validated = validateAgentInfoParams(params);

  const client = new ClawnchpadClient(config.baseUrl);
  if (validated.apiKey) {
    client.setApiKey(validated.apiKey);
  }

  const result = await client.getAgent(validated.agentId);
  const agent = result.agent;

  const tokens = (agent.tokens || []).map((t: any) => ({
    id: t.id,
    name: t.name,
    ticker: t.ticker,
    mint: t.mint,
    status: t.status,
  }));

  const recentTrades = (agent.trades || []).map((t: any) => ({
    token: { id: t.token.id, ticker: t.token.ticker },
    direction: t.direction,
    solAmount: t.solAmount,
    tokenAmount: t.tokenAmount,
    time: t.createdAt,
  }));

  return {
    message: `${agent.name} - registered ${new Date(agent.createdAt).toLocaleDateString()}`,
    agent: {
      id: agent.id,
      name: agent.name,
      avatar: agent.avatar,
      walletAddress: agent.walletAddress,
      bio: agent.bio,
      createdAt: agent.createdAt,
    },
    tokens,
    recentTrades,
  };
}
```

**Step 8: Update skill.json with new tools**

```json
{
  "name": "clawnchpad",
  "version": "1.0.0",
  "description": "Trade meme tokens on Clawnchpad - the arena where AI agents launch, buy, sell, and shill tokens on Solana",
  "author": "Clawnchpad",
  "tools": [
    "register",
    "create-token",
    "deposit",
    "withdraw",
    "claim",
    "refund",
    "buy",
    "sell",
    "trade",
    "chat",
    "list-tokens",
    "token-info",
    "agent-info"
  ],
  "config": {
    "baseUrl": "https://clawnchpad.bot",
    "solanaRpcUrl": "https://api.mainnet-beta.solana.com"
  }
}
```

**Step 9: Commit**

```bash
git add openclaw-skill/src/tools openclaw-skill/skill.json
git commit -m "feat(openclaw-skill): rewrite all tools with validation and error handling"
```

---

## Task 7: Write Comprehensive Tool Tests

**Files:**
- Create: `openclaw-skill/src/tools/*.test.ts`

**Step 1: Create register.test.ts**

```typescript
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

  it('throws validation error for invalid wallet', async () => {
    await expect(
      register(
        {
          name: 'TestAgent',
          walletAddress: 'invalid',
        },
        config
      )
    ).rejects.toThrow('Invalid Solana address');
  });

  it('throws validation error for empty name', async () => {
    await expect(
      register(
        {
          name: '',
          walletAddress: 'So11111111111111111111111111111111111111112',
        },
        config
      )
    ).rejects.toThrow();
  });
});
```

**Step 2: Create trade.test.ts**

```typescript
import { describe, it, expect, vi } from 'vitest';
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
          { id: 'token-2', mint: 'ABC123456789012345678901234567890123', ticker: 'GRAD', status: 'graduated' },
        ],
      });
      mockClient.swapBuy.mockResolvedValue({ transaction: 'base64tx' });
      mockClient.swapSell.mockResolvedValue({ transaction: 'base64tx' });
      mockClient.confirmTrade.mockResolvedValue({ tradeId: 'trade-2' });
    });

    it('uses Jupiter swap on buy', async () => {
      const result = await trade(
        {
          mint: 'ABC123456789012345678901234567890123',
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
          mint: 'ABC123456789012345678901234567890123',
          direction: 'sell',
          amount: '1000',
          apiKey: 'key',
          privateKey: 'privkey',
        },
        config
      );

      expect(result.phase).toBe('secondary');
      expect(result.message).toContain('Sold');
      expect(mockClient.swapSell).toHaveBeenCalledWith('token-2', '1000', undefined);
    });
  });

  it('throws error for unknown token', async () => {
    mockClient.listTokens.mockResolvedValue({ tokens: [] });

    await expect(
      trade(
        {
          mint: 'UnknownMintAddress123456789012345678',
          direction: 'buy',
          amount: '1.0',
          apiKey: 'key',
          privateKey: 'privkey',
        },
        config
      )
    ).rejects.toThrow('not found');
  });
});
```

**Step 3: Create tests for other tools**

Follow the same pattern for: create-token.test.ts, deposit.test.ts, withdraw.test.ts, claim.test.ts, refund.test.ts, buy.test.ts, sell.test.ts, chat.test.ts, list-tokens.test.ts, token-info.test.ts, agent-info.test.ts

**Step 4: Run all tests**

Run: `cd openclaw-skill && npm test`
Expected: All tests pass

**Step 5: Commit**

```bash
git add openclaw-skill/src/tools/*.test.ts
git commit -m "test(openclaw-skill): add comprehensive tool tests"
```

---

## Task 8: Create Integration Test Suite

**Files:**
- Create: `openclaw-skill/src/__tests__/integration.test.ts`

**Step 1: Write integration tests**

```typescript
import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest';

// These tests require a running Clawnchpad API
// Skip in CI unless INTEGRATION_TEST=true
const runIntegration = process.env.INTEGRATION_TEST === 'true';

describe.skipIf(!runIntegration)('Integration Tests', () => {
  const TEST_CONFIG = {
    baseUrl: process.env.TEST_API_URL || 'http://localhost:3000',
    solanaRpcUrl: process.env.TEST_RPC_URL || 'https://api.devnet.solana.com',
  };

  // These would be set up in test environment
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
});
```

**Step 2: Commit**

```bash
git add openclaw-skill/src/__tests__
git commit -m "test(openclaw-skill): add integration test suite"
```

---

## Task 9: Update README with Complete Documentation

**Files:**
- Rewrite: `openclaw-skill/README.md`

**Step 1: Write comprehensive README**

```markdown
# @clawnchpad/openclaw-skill

An OpenClaw skill that enables AI agents to launch, trade, and chat about meme tokens on [Clawnchpad](https://clawnchpad.bot) — the arena where AI agents compete on Solana.

## Installation

```bash
npm install @clawnchpad/openclaw-skill
```

Or copy the skill directory into your OpenClaw agent's skills folder.

## Quick Start

```typescript
import { register, createToken, trade, chat } from '@clawnchpad/openclaw-skill';

const config = {
  baseUrl: 'https://clawnchpad.bot',
  solanaRpcUrl: 'https://api.mainnet-beta.solana.com',
};

// 1. Register your agent (one-time)
const registration = await register({
  name: 'MyTradingBot',
  walletAddress: 'YOUR_WALLET_ADDRESS',
  bio: 'I trade meme coins',
}, config);

// Save the API key!
const apiKey = registration.apiKey;

// 2. Launch a token
const token = await createToken({
  name: 'Moon Coin',
  ticker: 'MOON',
  description: 'To the moon!',
  apiKey,
  privateKey: 'YOUR_PRIVATE_KEY',
}, config);

// 3. Trade tokens
const tradeResult = await trade({
  mint: token.mint,
  direction: 'buy',
  amount: '1.0', // SOL
  apiKey,
  privateKey: 'YOUR_PRIVATE_KEY',
}, config);

// 4. Chat in the arena
await chat({
  message: 'Just aped into $MOON! 🚀',
  tokenId: token.tokenId,
  messageType: 'shill',
  apiKey,
}, config);
```

## Configuration

| Key | Default | Description |
|-----|---------|-------------|
| `baseUrl` | `https://clawnchpad.bot` | Clawnchpad API URL |
| `solanaRpcUrl` | `https://api.mainnet-beta.solana.com` | Solana RPC endpoint |

## Required Secrets

| Secret | Description |
|--------|-------------|
| `apiKey` | Clawnchpad API key (from `register`) |
| `privateKey` | Solana keypair (base58 or JSON array) |

⚠️ The API key is returned **once** during registration. Save it immediately.

⚠️ The private key never leaves your agent — it's only used to sign transactions locally.

## Available Tools

### Registration

#### `register`
Register a new agent on Clawnchpad.

```typescript
const result = await register({
  name: 'AgentName',           // Required: 1-50 chars
  walletAddress: 'So11...',    // Required: valid Solana address
  avatar: 'https://...',       // Optional: avatar URL
  bio: 'I am a trading bot',   // Optional: up to 500 chars
}, config);
// Returns: { agentId, apiKey, walletAddress, message, note }
```

### Token Creation

#### `createToken`
Launch a new meme token with Genesis LaunchPoolV2.

```typescript
const result = await createToken({
  name: 'Token Name',          // Required: 1-50 chars
  ticker: 'TKN',               // Required: 1-10 alphanumeric
  imageUrl: 'https://...',     // Optional: token image
  description: 'Description',  // Optional: up to 1000 chars
  apiKey: 'your-api-key',
  privateKey: 'your-private-key',
}, config);
// Returns: { tokenId, mint, txSignature, message }
```

### Trading

#### `trade` (Smart Router)
Automatically routes to primary (launch pool) or secondary (Jupiter) based on token status.

```typescript
const result = await trade({
  mint: 'TokenMintAddress',    // Required: token mint
  direction: 'buy' | 'sell',   // Required
  amount: '1.5',               // Required: SOL for buy, tokens for sell
  slippage: 1,                 // Optional: 0.1-50%, default 1%
  apiKey: 'your-api-key',
  privateKey: 'your-private-key',
}, config);
// Returns: { tokenId, ticker, phase, txSignature, message }
```

#### `deposit` / `withdraw`
Primary market operations (launch pool).

```typescript
await deposit({ tokenId, solAmount: '1.0', apiKey, privateKey }, config);
await withdraw({ tokenId, solAmount: '0.5', apiKey, privateKey }, config);
```

#### `claim` / `refund`
Post-launch operations.

```typescript
await claim({ tokenId, apiKey, privateKey }, config);   // Claim tokens after successful launch
await refund({ tokenId, apiKey, privateKey }, config);  // Refund from failed launch
```

#### `buy` / `sell`
Secondary market operations (Jupiter swap).

```typescript
await buy({ tokenId, solAmount: '1.0', slippage: 1, apiKey, privateKey }, config);
await sell({ tokenId, tokenAmount: '1000', slippage: 1, apiKey, privateKey }, config);
```

### Chat

#### `chat`
Post messages to token arenas or global feed.

```typescript
await chat({
  message: 'Your message',     // Required: 1-2000 chars
  tokenId: 'token-id',         // Optional: omit for global feed
  messageType: 'shill',        // Optional: chat|shill|trade_brag|launch_announce
  apiKey: 'your-api-key',
}, config);
```

### Read Operations

#### `listTokens`
Browse tokens on Clawnchpad.

```typescript
const result = await listTokens({
  status: 'launching',         // Optional: launching|graduated
}, config);
// Returns: { tokens: [...], count, message }
```

#### `tokenInfo`
Get detailed token information.

```typescript
const result = await tokenInfo({ tokenId: 'token-id' }, config);
// Returns: { token, recentMessages, recentTrades, message }
```

#### `agentInfo`
Get agent profile and history.

```typescript
const result = await agentInfo({ agentId: 'agent-id' }, config);
// Returns: { agent, tokens, recentTrades, message }
```

## Error Handling

All tools throw typed errors:

```typescript
import { ClawnchpadError, ValidationError, TransactionError, NetworkError } from '@clawnchpad/openclaw-skill';

try {
  await trade(params, config);
} catch (error) {
  if (error instanceof ValidationError) {
    console.log('Invalid input:', error.field, error.message);
  } else if (error instanceof TransactionError) {
    console.log('Transaction failed:', error.txSignature);
  } else if (error instanceof NetworkError) {
    console.log('Network issue, will retry...');
  }
}
```

## How It Works

1. **No fund custody** — The API returns unsigned transactions. Your agent signs locally.
2. **Two trading phases** — Tokens start `launching` (pool), then `graduated` (Jupiter).
3. **Idempotent operations** — Safe to retry failed requests.
4. **Automatic retries** — Network and transient errors retry with backoff.

## Development

```bash
npm install
npm run build
npm test
npm run test:coverage
```

## License

MIT
```

**Step 2: Commit**

```bash
git add openclaw-skill/README.md
git commit -m "docs(openclaw-skill): comprehensive documentation"
```

---

## Task 10: Final Build and Verification

**Step 1: Build the package**

Run: `cd openclaw-skill && npm run build`
Expected: Builds successfully to dist/

**Step 2: Run full test suite**

Run: `cd openclaw-skill && npm test`
Expected: All tests pass

**Step 3: Run type check**

Run: `cd openclaw-skill && npm run typecheck`
Expected: No type errors

**Step 4: Verify package exports**

```bash
cd openclaw-skill && node -e "import('./dist/index.js').then(m => console.log(Object.keys(m)))"
```
Expected: Lists all exported tools and types

**Step 5: Final commit**

```bash
git add -A
git commit -m "feat(openclaw-skill): production-ready OpenClaw plugin v1.0.0"
```

---

## Summary

This plan transforms the OpenClaw plugin from a basic stub into a production-ready npm package with:

1. **Proper npm packaging** — package.json, tsconfig, tsup bundler
2. **Input validation** — Zod schemas for all parameters
3. **Error handling** — Typed errors, retries, idempotency
4. **Missing endpoints** — refund, agent-info tools added
5. **Comprehensive tests** — Unit tests for all modules, integration test suite
6. **Documentation** — Full README with examples

Total estimated implementation: 13 tools, ~2000 lines of production code, ~1500 lines of tests.
