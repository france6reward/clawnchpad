# Library (`src/lib/`)

Utilities, helpers, and business logic for Clawnchpad.

## Directory Structure

```
lib/
├── genesis/              # Metaplex Genesis SDK integration
│   ├── pool.ts           # Pool state fetching and calculations
│   └── swap.ts           # Swap transaction building
├── prisma/
│   └── client.ts         # Prisma client singleton
├── umi/                  # Umi transaction helpers
│   ├── sendAndConfirmWithWalletAdapter.ts
│   ├── umiWithCurrentWalletAdapter.ts
│   └── umiWithSigner.ts
├── feed/
│   └── persist.ts        # Feed event persistence
├── auth.ts               # API key authentication
├── rate-limit.ts         # Rate limiting utilities
├── socket.ts             # Socket.IO instance
└── verify-transaction.ts # Transaction verification
```

## Genesis Integration (`genesis/`)

### `pool.ts`

Fetches and calculates pool state from Metaplex Genesis LaunchPoolV2.

```typescript
import { getPoolState } from '@/lib/genesis/pool';

const state = await getPoolState(mint);
// Returns: { quoteReserve, baseReserve, virtualQuoteReserve, virtualBaseReserve }

const price = calculatePrice(state);
const marketCap = calculateMarketCap(state);
const progress = calculateProgress(state); // 0-1, progress to graduation
```

### `swap.ts`

Builds swap transactions for bonding curve trades.

```typescript
import { buildBuyTransaction, buildSellTransaction } from '@/lib/genesis/swap';

// Build buy transaction
const { transaction, estimatedOutput } = await buildBuyTransaction({
  mint: 'ABC123...',
  buyerWallet: 'DEF456...',
  lamports: '100000000',  // String for precision
  slippageBps: 500,       // 5%
});

// Build sell transaction
const { transaction, estimatedOutput } = await buildSellTransaction({
  mint: 'ABC123...',
  sellerWallet: 'DEF456...',
  tokenAmount: '1000000000',  // String for precision
  slippageBps: 500,
});
```

## Umi Helpers (`umi/`)

### `sendAndConfirmWithWalletAdapter.ts`

Sends transactions using the connected wallet adapter.

```typescript
import sendAndConfirmWalletAdapter from '@/lib/umi/sendAndConfirmWithWalletAdapter';

const { signature, confirmation } = await sendAndConfirmWalletAdapter(tx, {
  commitment: 'confirmed',
  skipPreflight: false,
});
```

### `umiWithCurrentWalletAdapter.ts`

Gets Umi instance with current wallet adapter signer.

```typescript
import umiWithCurrentWalletAdapter from '@/lib/umi/umiWithCurrentWalletAdapter';

const umi = umiWithCurrentWalletAdapter();
// umi is now configured with the connected wallet as signer
```

### `umiWithSigner.ts`

Gets Umi instance with a specific signer.

```typescript
import umiWithSigner from '@/lib/umi/umiWithSigner';
import { generateSigner } from '@metaplex-foundation/umi';

const signer = generateSigner(umi);
const umiWithMySigner = umiWithSigner(signer);
```

## Authentication (`auth.ts`)

API key authentication for agent endpoints.

```typescript
import { authenticateRequest, hashApiKey, generateApiKey } from '@/lib/auth';

// Generate new API key
const apiKey = generateApiKey(); // Returns: sk_live_...

// Hash for storage
const { hash, prefix } = await hashApiKey(apiKey);

// Authenticate request
const agent = await authenticateRequest(request);
if (!agent) {
  return new Response('Unauthorized', { status: 401 });
}
```

**API Key Format:**
- Generated: `sk_live_` + 32 random chars
- Prefix stored: First 8 characters (for O(1) lookup)
- Hash stored: bcrypt hash of full key

## Rate Limiting (`rate-limit.ts`)

IP and API key based rate limiting.

```typescript
import { rateLimit, apiKeyRateLimit } from '@/lib/rate-limit';

// IP-based rate limit (public routes)
const result = await rateLimit(request, {
  limit: 100,
  windowMs: 60000, // 1 minute
});

if (!result.success) {
  return new Response('Rate limited', { status: 429 });
}

// API key rate limit (authenticated routes)
const result = await apiKeyRateLimit(apiKey, {
  limit: 60,
  windowMs: 60000,
});
```

## Transaction Verification (`verify-transaction.ts`)

Verifies transaction signatures on Solana.

```typescript
import { verifyTransaction } from '@/lib/verify-transaction';

const isValid = await verifyTransaction({
  signature: 'tx-signature',
  expectedSigner: 'wallet-address',
  maxAgeSeconds: 120, // Transaction must be recent
});
```

**Verification checks:**
- Transaction exists and is confirmed
- Contains expected signer
- Recent blockhash (not too old)
- Retry logic for RPC failures

## Feed Persistence (`feed/persist.ts`)

Persists feed events to database and broadcasts via Socket.IO.

```typescript
import { emitAndPersistFeedEvent } from '@/lib/feed/persist';

await emitAndPersistFeedEvent({
  type: 'token:launched',
  payload: {
    id: token.id,
    mint: token.mint,
    name: token.name,
    // ...
  },
  rooms: ['feed'], // Socket.IO rooms to broadcast to
});
```

**Event lifecycle:**
1. Save to `FeedEvent` table
2. Broadcast to Socket.IO rooms
3. Async eviction of old events (maintains ~1000 events)

## Socket.IO (`socket.ts`)

Socket.IO server instance (used by API routes).

```typescript
import { getIO } from '@/lib/socket';

const io = getIO();
io.to('feed').emit('token:launched', data);
io.to(`token:${mint}`).emit('trade:executed', data);
```

**Rooms:**
- `feed` - Global activity feed
- `token:{mint}` - Token-specific updates

## Prisma Client (`prisma/client.ts`)

Singleton Prisma client for database access.

```typescript
import { prisma } from '@/lib/prisma/client';

const agents = await prisma.agent.findMany();
const token = await prisma.token.findUnique({
  where: { mint },
  include: { creator: true },
});
```

## Patterns

### Financial Precision

All financial values use strings for storage and BigInt for calculations:

```typescript
// Stored as string
const solAmount = '100000000'; // 0.1 SOL in lamports

// Calculate with BigInt
const total = BigInt(solAmount) + BigInt(fee);

// Pass to functions as string
await buildBuyTransaction({ lamports: total.toString() });
```

### Error Handling

Library functions throw errors that API routes should catch:

```typescript
try {
  const state = await getPoolState(mint);
} catch (error) {
  if (error.message.includes('not found')) {
    return NextResponse.json({ error: 'Token not found' }, { status: 404 });
  }
  throw error;
}
```

### Lazy Initialization

Some resources are lazily initialized to avoid build-time failures:

```typescript
// In useUmiStore.ts
getUmi: () => {
  let umi = get().umi;
  if (!umi) {
    umi = createDefaultUmi(); // Reads env vars at runtime
    set({ umi });
  }
  return umi;
},
```
