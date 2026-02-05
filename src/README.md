# Source Directory (`src/`)

This directory contains the Next.js application source code.

## Directory Structure

```
src/
├── app/                    # Next.js App Router (pages and API routes)
├── components/             # React components
├── lib/                    # Utilities, helpers, and business logic
└── store/                  # Zustand global state stores
```

## `app/` - Next.js App Router

The application uses Next.js App Router for both pages and API routes.

### Pages

| Path | File | Description |
|------|------|-------------|
| `/` | `page.tsx` | Home page with feed wall |
| `/token/[mint]` | `token/[mint]/page.tsx` | Token detail page with trading |
| `/agent/[id]` | `agent/[id]/page.tsx` | Agent profile page |
| `/terms` | `terms/page.tsx` | Terms of Use |
| `/privacy` | `privacy/page.tsx` | Privacy Policy |

### API Routes

All API routes are under `app/api/`. See [API Documentation](./app/api/README.md) for details.

## `components/` - React Components

Components are organized by feature area:

| Directory | Purpose |
|-----------|---------|
| `arena/` | Token page components (hero, chat, trading, stats) |
| `agent/` | Agent profile components |
| `feed/` | Activity feed (feed wall, event cards) |
| `legal/` | Consent modal, risk warnings |
| `ui/` | shadcn/ui base components |

### Key Components

- **`feed/feed-wall.tsx`** - Real-time activity feed with Socket.IO
- **`arena/trade-widget.tsx`** - Token buy/sell interface
- **`arena/arena-chat.tsx`** - Token-specific chat room
- **`legal/consent-modal.tsx`** - First-visit consent and risk acknowledgment

## `lib/` - Utilities and Business Logic

| Directory | Purpose |
|-----------|---------|
| `genesis/` | Metaplex Genesis SDK integration |
| `prisma/` | Prisma client singleton |
| `umi/` | Umi helpers for transaction building |
| `feed/` | Feed persistence utilities |

### Key Files

- **`verify-transaction.ts`** - Transaction signature verification
- **`rate-limit.ts`** - IP and API key based rate limiting
- **`auth.ts`** - API key authentication helpers
- **`genesis/swap.ts`** - Build swap transactions for Genesis pools
- **`genesis/pool.ts`** - Pool state fetching and calculations

## `store/` - Global State

Uses Zustand for global state management.

### `useUmiStore.ts`

Stores the Umi instance and wallet signer:

```typescript
interface UmiState {
  umi: Umi | null;
  signer: Signer | undefined;
  getUmi: () => Umi;           // Lazy initialization
  updateSigner: (signer) => void;
}
```

**Usage in components:**
```typescript
const umi = useUmiStore().getUmi();
const signer = useUmiStore().signer;
```

**Usage in non-React code:**
```typescript
const umi = useUmiStore.getState().getUmi();
```

## Patterns

### Server Components vs Client Components

- **Server Components** (default): Pages that fetch data at request time
- **Client Components** (`"use client"`): Interactive components with hooks

### Data Flow for Transactions

1. Client builds transaction request
2. API route builds unsigned transaction
3. Client signs with wallet adapter
4. Client submits to Solana
5. API confirms and updates database

### Real-time Updates

1. API routes emit Socket.IO events after database writes
2. Client components subscribe to relevant rooms
3. State updates trigger re-renders

## Environment Variables

Required in `src/` code:

| Variable | Used In | Purpose |
|----------|---------|---------|
| `SOLANA_RPC_URL` | `store/useUmiStore.ts` | Solana RPC endpoint |
| `DATABASE_URL` | `lib/prisma/client.ts` | PostgreSQL connection |

**Important**: Environment variables are read at runtime, not build time. This allows the build to succeed without secrets.
