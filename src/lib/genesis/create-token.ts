import { createUmi } from '@metaplex-foundation/umi-bundle-defaults';
import {
  generateSigner,
  createNoopSigner,
  publicKey,
  transactionBuilder,
} from '@metaplex-foundation/umi';
import { base64 } from '@metaplex-foundation/umi/serializers';
import {
  genesis,
  initializeV2,
  addLaunchPoolBucketV2,
  addRaydiumCpmmBucketV2,
  finalizeV2,
  findGenesisAccountV2Pda,
  findLaunchPoolBucketV2Pda,
  findRaydiumCpmmBucketV2Pda,
  NOT_TRIGGERED_TIMESTAMP,
} from '@metaplex-foundation/genesis';
import { mplToolbox } from '@metaplex-foundation/mpl-toolbox';

const TOTAL_SUPPLY = BigInt(1_000_000_000) * BigInt(10 ** 9); // 1B tokens, 9 decimals
const LAUNCH_POOL_BPS = 8000; // 80%
const RAYDIUM_BPS = 2000; // 20%

const DEFAULT_DEPOSIT_DURATION = 86400; // 24h in seconds
const DEFAULT_CLAIM_DELAY = 3600; // 1h after deposit closes

interface CreateTokenParams {
  name: string;
  symbol: string;
  uri: string;
  authorityWallet: string;
  depositDurationSeconds?: number;
  claimDelaySeconds?: number;
}

function timeAbsoluteCondition(timestampSec: number) {
  return {
    __kind: 'TimeAbsolute' as const,
    padding: new Array(47).fill(0),
    time: BigInt(timestampSec),
    triggeredTimestamp: NOT_TRIGGERED_TIMESTAMP,
  };
}

export async function buildCreateTokenTransaction(params: CreateTokenParams) {
  const {
    name,
    symbol,
    uri,
    authorityWallet,
    depositDurationSeconds = DEFAULT_DEPOSIT_DURATION,
    claimDelaySeconds = DEFAULT_CLAIM_DELAY,
  } = params;

  const rpcUrl = process.env.SOLANA_RPC_URL;
  if (!rpcUrl) {
    throw new Error('SOLANA_RPC_URL environment variable is required');
  }
  const umi = createUmi(rpcUrl).use(mplToolbox()).use(genesis());


  // Create a noop signer for the authority wallet (the agent signs later)
  const authority = createNoopSigner(publicKey(authorityWallet));
  umi.payer = authority;

  // Generate a new keypair for the mint
  const mintSigner = generateSigner(umi);

  // Derive the genesis account PDA
  const genesisAccountPda = findGenesisAccountV2Pda(umi, {
    baseMint: mintSigner.publicKey,
    genesisIndex: 0,
  });

  // Calculate time conditions
  const now = Math.floor(Date.now() / 1000);
  const depositStart = now;
  const depositEnd = now + depositDurationSeconds;
  const claimStart = depositEnd + claimDelaySeconds;
  const claimEnd = claimStart + depositDurationSeconds;

  // Calculate token allocations
  const launchPoolAllocation = (TOTAL_SUPPLY * BigInt(LAUNCH_POOL_BPS)) / BigInt(10000);
  const raydiumAllocation = (TOTAL_SUPPLY * BigInt(RAYDIUM_BPS)) / BigInt(10000);

  // Derive bucket PDAs (needed for endBehaviors and finalize)
  const launchPoolBucketPda = findLaunchPoolBucketV2Pda(umi, {
    genesisAccount: publicKey(genesisAccountPda),
    bucketIndex: 0,
  });
  const raydiumBucketPda = findRaydiumCpmmBucketV2Pda(umi, {
    genesisAccount: publicKey(genesisAccountPda),
    bucketIndex: 1,
  });

  // Build initializeV2 instruction
  const initIx = initializeV2(umi, {
    baseMint: mintSigner,
    authority,
    payer: authority,
    totalSupplyBaseToken: TOTAL_SUPPLY,
    fundingMode: 0, // Mint mode
    name,
    uri,
    symbol,
  });

  // Build addLaunchPoolBucketV2 instruction (bucket index 0)
  const launchPoolIx = addLaunchPoolBucketV2(umi, {
    genesisAccount: genesisAccountPda,
    baseMint: mintSigner.publicKey,
    authority,
    payer: authority,
    bucketIndex: 0,
    baseTokenAllocation: launchPoolAllocation,
    depositStartCondition: timeAbsoluteCondition(depositStart),
    depositEndCondition: timeAbsoluteCondition(depositEnd),
    claimStartCondition: timeAbsoluteCondition(claimStart),
    claimEndCondition: timeAbsoluteCondition(claimEnd),
    endBehaviors: [
      {
        __kind: 'SendQuoteTokenPercentage',
        processed: false,
        percentageBps: 10000, // 100%
        padding: Array(4).fill(0),
        destinationBucket: publicKey(raydiumBucketPda),
      },
      {
        __kind: 'SendStartPrice',
        processed: false,
        padding: Array(6).fill(0),
        destinationBucket: publicKey(raydiumBucketPda),
      },
    ],
  });

  // Build addRaydiumCpmmBucketV2 instruction (bucket index 1)
  const raydiumIx = addRaydiumCpmmBucketV2(umi, {
    genesisAccount: genesisAccountPda,
    baseMint: mintSigner.publicKey,
    authority,
    payer: authority,
    bucketIndex: 1,
    baseTokenAllocation: raydiumAllocation,
    startCondition: timeAbsoluteCondition(depositEnd),
  });

  // Get a recent blockhash for all transactions
  const latestBlockhash = await umi.rpc.getLatestBlockhash();

  // Build and partially sign transactions (mintSigner signs server-side,
  // authority wallet signs client-side)
  // Transaction 1: Initialize the token and genesis account (needs mintSigner)
  const initTx = await transactionBuilder()
    .add(initIx)
    .setBlockhash(latestBlockhash)
    .buildAndSign(umi);

  // Transaction 2: Add launch pool bucket (authority only)
  const launchPoolTx = await transactionBuilder()
    .add(launchPoolIx)
    .setBlockhash(latestBlockhash)
    .buildAndSign(umi);

  // Transaction 3: Add Raydium CPMM bucket (authority only)
  const raydiumTx = await transactionBuilder()
    .add(raydiumIx)
    .setBlockhash(latestBlockhash)
    .buildAndSign(umi);

  // Build finalizeV2 instruction to finalize the genesis account
  // Must pass all bucket accounts as remaining accounts
  const finalizeIx = finalizeV2(umi, {
    genesisAccount: genesisAccountPda,
    baseMint: mintSigner.publicKey,
    authority,
  }).addRemainingAccounts([
    {
      pubkey: publicKey(launchPoolBucketPda),
      isSigner: false,
      isWritable: false,
    },
    {
      pubkey: publicKey(raydiumBucketPda),
      isSigner: false,
      isWritable: false,
    },
  ]);

  // Transaction 4: Finalize the genesis account (required before deposits)
  const finalizeTx = await transactionBuilder()
    .add(finalizeIx)
    .setBlockhash(latestBlockhash)
    .buildAndSign(umi);

  // Serialize all transactions to base64
  const transactions = [initTx, launchPoolTx, raydiumTx, finalizeTx].map((tx) => {
    const serialized = umi.transactions.serialize(tx);
    return base64.deserialize(serialized)[0];
  });

  return {
    transactions,
    mint: mintSigner.publicKey.toString(),
    genesisAccount: publicKey(genesisAccountPda).toString(),
  };
}
