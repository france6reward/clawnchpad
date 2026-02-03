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
  findLaunchPoolBucketV2Pda,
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
