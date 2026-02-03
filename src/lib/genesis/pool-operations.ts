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
import { mplToolbox } from '@metaplex-foundation/mpl-toolbox';

function createGenesisUmi() {
  const rpcUrl = process.env.SOLANA_RPC_URL || 'https://api.devnet.solana.com';
  return createUmi(rpcUrl).use(mplToolbox()).use(genesis());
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

  const ix = depositLaunchPoolV2(umi, {
    genesisAccount: publicKey(genesisAccount),
    bucket,
    baseMint: publicKey(mint),
    depositor: wallet,
    rentPayer: wallet,
    amountQuoteToken: amountLamports,
  });

  const builder = transactionBuilder().add(ix);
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
