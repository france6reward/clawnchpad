import { createUmi } from '@metaplex-foundation/umi-bundle-defaults';
import {
  createNoopSigner,
  publicKey,
  transactionBuilder,
} from '@metaplex-foundation/umi';
import { base64 } from '@metaplex-foundation/umi/serializers';
import {
  genesis,
  depositLaunchPoolV2,
  withdrawLaunchPoolV2,
  claimLaunchPoolV2,
  refundLaunchPoolV2,
  finalizeV2,
  setLaunchPoolBucketV2Behaviors,
  findLaunchPoolBucketV2Pda,
  findRaydiumCpmmBucketV2Pda,
} from '@metaplex-foundation/genesis';
import {
  mplToolbox,
  findAssociatedTokenPda,
  createAssociatedToken,
  transferSol,
  syncNative,
  fetchToken,
} from '@metaplex-foundation/mpl-toolbox';

const WSOL_MINT = 'So11111111111111111111111111111111111111112';
const SPL_TOKEN_PROGRAM = 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA';

function getRpcUrl(): string {
  const rpcUrl = process.env.SOLANA_RPC_URL;
  if (!rpcUrl) {
    throw new Error('SOLANA_RPC_URL environment variable is required');
  }
  return rpcUrl;
}

function createGenesisUmi() {
  return createUmi(getRpcUrl()).use(mplToolbox()).use(genesis());
}

function deriveBucket(umi: ReturnType<typeof createGenesisUmi>, genesisAccount: string) {
  return findLaunchPoolBucketV2Pda(umi, {
    genesisAccount: publicKey(genesisAccount),
    bucketIndex: 0,
  });
}

export async function buildDepositTransaction(
  genesisAccount: string,
  mint: string,
  walletAddress: string,
  amountLamports: bigint,
) {
  const umi = createGenesisUmi();
  const wallet = createNoopSigner(publicKey(walletAddress));
  umi.payer = wallet;

  const bucket = deriveBucket(umi, genesisAccount);

  // Derive the depositor's wSOL ATA
  const depositorWsolAta = findAssociatedTokenPda(umi, {
    mint: publicKey(WSOL_MINT),
    owner: publicKey(walletAddress),
  });

  // Check if wSOL ATA exists and get balance
  let ataExists = false;
  let existingWsolBalance = BigInt(0);
  try {
    const tokenAccount = await fetchToken(umi, depositorWsolAta);
    ataExists = true;
    existingWsolBalance = tokenAccount.amount;
  } catch {
    // ATA doesn't exist yet
    ataExists = false;
  }

  // Calculate how much additional SOL needs to be wrapped
  const additionalWrapNeeded = amountLamports > existingWsolBalance
    ? amountLamports - existingWsolBalance
    : BigInt(0);

  let builder = transactionBuilder();

  // 1. Create wSOL ATA only if it doesn't exist
  if (!ataExists) {
    const createAtaIx = createAssociatedToken(umi, {
      payer: wallet,
      ata: depositorWsolAta,
      owner: publicKey(walletAddress),
      mint: publicKey(WSOL_MINT),
      tokenProgram: publicKey(SPL_TOKEN_PROGRAM),
    });
    builder = builder.add(createAtaIx);
  }

  // 2. Only transfer and sync if we need more wSOL
  if (additionalWrapNeeded > BigInt(0)) {
    const transferIx = transferSol(umi, {
      source: wallet,
      destination: depositorWsolAta,
      amount: { basisPoints: additionalWrapNeeded, identifier: 'SOL', decimals: 9 },
    });

    const syncIx = syncNative(umi, {
      account: depositorWsolAta,
    });

    builder = builder.add(transferIx).add(syncIx);
  }

  // 3. Deposit instruction
  const depositIx = depositLaunchPoolV2(umi, {
    genesisAccount: publicKey(genesisAccount),
    bucket,
    baseMint: publicKey(mint),
    depositor: wallet,
    rentPayer: wallet,
    amountQuoteToken: amountLamports,
  });

  builder = builder.add(depositIx);

  const latestBlockhash = await umi.rpc.getLatestBlockhash();
  const tx = builder.setBlockhash(latestBlockhash).build(umi);

  const serializedTx = umi.transactions.serialize(tx);
  const txBase64 = base64.deserialize(serializedTx)[0];

  return { transaction: txBase64 };
}

export async function buildWithdrawTransaction(
  genesisAccount: string,
  mint: string,
  walletAddress: string,
  amountLamports: bigint,
) {
  const umi = createGenesisUmi();
  const wallet = createNoopSigner(publicKey(walletAddress));
  umi.payer = wallet;

  const bucket = deriveBucket(umi, genesisAccount);

  const ix = withdrawLaunchPoolV2(umi, {
    genesisAccount: publicKey(genesisAccount),
    bucket,
    baseMint: publicKey(mint),
    withdrawer: wallet,
    payer: wallet,
    amountQuoteToken: amountLamports,
  });

  const builder = transactionBuilder().add(ix);
  const latestBlockhash = await umi.rpc.getLatestBlockhash();
  const tx = builder.setBlockhash(latestBlockhash).build(umi);

  const serializedTx = umi.transactions.serialize(tx);
  const txBase64 = base64.deserialize(serializedTx)[0];

  return { transaction: txBase64 };
}

export async function buildClaimTransaction(
  genesisAccount: string,
  mint: string,
  walletAddress: string,
) {
  const umi = createGenesisUmi();
  const wallet = createNoopSigner(publicKey(walletAddress));
  umi.payer = wallet;

  const bucket = deriveBucket(umi, genesisAccount);

  const ix = claimLaunchPoolV2(umi, {
    genesisAccount: publicKey(genesisAccount),
    bucket,
    baseMint: publicKey(mint),
    recipient: publicKey(walletAddress),
    payer: wallet,
  });

  const builder = transactionBuilder().add(ix);
  const latestBlockhash = await umi.rpc.getLatestBlockhash();
  const tx = builder.setBlockhash(latestBlockhash).build(umi);

  const serializedTx = umi.transactions.serialize(tx);
  const txBase64 = base64.deserialize(serializedTx)[0];

  return { transaction: txBase64 };
}

export async function buildRefundTransaction(
  genesisAccount: string,
  mint: string,
  walletAddress: string,
) {
  const umi = createGenesisUmi();
  const wallet = createNoopSigner(publicKey(walletAddress));
  umi.payer = wallet;

  const bucket = deriveBucket(umi, genesisAccount);

  const ix = refundLaunchPoolV2(umi, {
    genesisAccount: publicKey(genesisAccount),
    bucket,
    baseMint: publicKey(mint),
    recipient: wallet,
    payer: wallet,
  });

  const builder = transactionBuilder().add(ix);
  const latestBlockhash = await umi.rpc.getLatestBlockhash();
  const tx = builder.setBlockhash(latestBlockhash).build(umi);

  const serializedTx = umi.transactions.serialize(tx);
  const txBase64 = base64.deserialize(serializedTx)[0];

  return { transaction: txBase64 };
}

export async function buildSetBehaviorsTransaction(
  genesisAccount: string,
  mint: string,
  walletAddress: string,
) {
  const umi = createGenesisUmi();
  const wallet = createNoopSigner(publicKey(walletAddress));
  umi.payer = wallet;

  // Derive bucket PDAs
  const launchPoolBucket = findLaunchPoolBucketV2Pda(umi, {
    genesisAccount: publicKey(genesisAccount),
    bucketIndex: 0,
  });
  const raydiumBucket = findRaydiumCpmmBucketV2Pda(umi, {
    genesisAccount: publicKey(genesisAccount),
    bucketIndex: 1,
  });

  const ix = setLaunchPoolBucketV2Behaviors(umi, {
    genesisAccount: publicKey(genesisAccount),
    bucket: launchPoolBucket,
    authority: wallet,
    payer: wallet,
    padding: [0, 0, 0],
    endBehaviors: [
      {
        __kind: 'SendQuoteTokenPercentage',
        processed: false,
        percentageBps: 10000, // 100%
        padding: Array(4).fill(0),
        destinationBucket: publicKey(raydiumBucket),
      },
      {
        __kind: 'SendStartPrice',
        processed: false,
        padding: Array(6).fill(0),
        destinationBucket: publicKey(raydiumBucket),
      },
    ],
  });

  const builder = transactionBuilder().add(ix);
  const latestBlockhash = await umi.rpc.getLatestBlockhash();
  const tx = builder.setBlockhash(latestBlockhash).build(umi);

  const serializedTx = umi.transactions.serialize(tx);
  const txBase64 = base64.deserialize(serializedTx)[0];

  return { transaction: txBase64 };
}

export async function buildFinalizeTransaction(
  genesisAccount: string,
  mint: string,
  walletAddress: string,
) {
  const umi = createGenesisUmi();
  const wallet = createNoopSigner(publicKey(walletAddress));
  umi.payer = wallet;

  // Derive both bucket PDAs
  const launchPoolBucket = findLaunchPoolBucketV2Pda(umi, {
    genesisAccount: publicKey(genesisAccount),
    bucketIndex: 0,
  });
  const raydiumBucket = findRaydiumCpmmBucketV2Pda(umi, {
    genesisAccount: publicKey(genesisAccount),
    bucketIndex: 1,
  });

  // Build finalizeV2 with bucket accounts as remaining accounts
  const ix = finalizeV2(umi, {
    genesisAccount: publicKey(genesisAccount),
    baseMint: publicKey(mint),
    authority: wallet,
  }).addRemainingAccounts([
    { pubkey: publicKey(launchPoolBucket), isSigner: false, isWritable: false },
    { pubkey: publicKey(raydiumBucket), isSigner: false, isWritable: false },
  ]);

  const builder = transactionBuilder().add(ix);
  const latestBlockhash = await umi.rpc.getLatestBlockhash();
  const tx = builder.setBlockhash(latestBlockhash).build(umi);

  const serializedTx = umi.transactions.serialize(tx);
  const txBase64 = base64.deserialize(serializedTx)[0];

  return { transaction: txBase64 };
}
