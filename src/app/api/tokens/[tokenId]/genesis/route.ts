import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma/client';
import { createUmi } from '@metaplex-foundation/umi-bundle-defaults';
import { publicKey } from '@metaplex-foundation/umi';
import {
  genesis,
  fetchGenesisAccountV2,
  safeFetchLaunchPoolBucketV2,
  safeFetchRaydiumCpmmBucketV2,
  findLaunchPoolBucketV2Pda,
  findRaydiumCpmmBucketV2Pda,
} from '@metaplex-foundation/genesis';

function createGenesisUmi() {
  const rpcUrl = process.env.SOLANA_RPC_URL;
  if (!rpcUrl) {
    throw new Error('SOLANA_RPC_URL environment variable is required');
  }
  return createUmi(rpcUrl).use(genesis());
}


function extractConditionTime(condition: { __kind: string; time?: bigint; triggeredTimestamp?: bigint } | null): number | null {
  if (!condition) return null;
  if (condition.__kind === 'TimeAbsolute' && condition.time) {
    return Number(condition.time);
  }
  return null;
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ tokenId: string }> }
) {
  const { tokenId } = await params;

  const token = await prisma.token.findUnique({
    where: { id: tokenId },
    select: { genesisAccount: true, status: true },
  });

  if (!token) {
    return NextResponse.json({ error: 'Token not found' }, { status: 404 });
  }

  try {
    const umi = createGenesisUmi();
    const genesisAccountPk = publicKey(token.genesisAccount);

    // Fetch genesis account
    const genesisAccount = await fetchGenesisAccountV2(umi, genesisAccountPk);

    // Derive and fetch launch pool bucket (index 0)
    const launchPoolPda = findLaunchPoolBucketV2Pda(umi, {
      genesisAccount: genesisAccountPk,
      bucketIndex: 0,
    });
    const launchPool = await safeFetchLaunchPoolBucketV2(umi, launchPoolPda);

    // Derive and fetch Raydium bucket (index 1)
    const raydiumPda = findRaydiumCpmmBucketV2Pda(umi, {
      genesisAccount: genesisAccountPk,
      bucketIndex: 1,
    });
    const raydiumBucket = await safeFetchRaydiumCpmmBucketV2(umi, raydiumPda);

    // Calculate key metrics
    const totalSupply = Number(genesisAccount.totalSupplyBaseToken) / 1e9;
    const totalProceeds = Number(genesisAccount.totalProceedsQuoteToken) / 1e9;

    // Launch pool metrics
    const depositTotal = launchPool ? Number(launchPool.quoteTokenDepositTotal) / 1e9 : 0;
    const depositCount = launchPool ? Number(launchPool.depositCount) : 0;
    const claimCount = launchPool ? Number(launchPool.claimCount) : 0;
    const refundCount = launchPool ? Number(launchPool.refundCount) : 0;

    // Token allocation
    const launchPoolAllocation = launchPool?.bucket
      ? Number(launchPool.bucket.baseTokenAllocation) / 1e9
      : 0;
    const launchPoolBalance = launchPool?.bucket
      ? Number(launchPool.bucket.baseTokenBalance) / 1e9
      : 0;

    // Raydium/liquidity metrics
    const liquidityAllocation = raydiumBucket?.bucket
      ? Number(raydiumBucket.bucket.baseTokenAllocation) / 1e9
      : 0;
    const liquidityQuoteBalance = raydiumBucket?.bucket
      ? Number(raydiumBucket.bucket.quoteTokenBalance) / 1e9
      : 0;

    // Calculate implied price (SOL per token)
    const impliedPrice = depositTotal > 0 && launchPoolAllocation > 0
      ? depositTotal / launchPoolAllocation
      : 0;

    // Timeline (Unix timestamps in seconds)
    const depositStartTime = launchPool?.depositStartCondition
      ? extractConditionTime(launchPool.depositStartCondition as { __kind: string; time?: bigint })
      : null;
    const depositEndTime = launchPool?.depositEndCondition
      ? extractConditionTime(launchPool.depositEndCondition as { __kind: string; time?: bigint })
      : null;
    const claimStartTime = launchPool?.claimStartCondition
      ? extractConditionTime(launchPool.claimStartCondition as { __kind: string; time?: bigint })
      : null;

    // Fees (in basis points, divide by 100 for percentage)
    const depositFeeBps = launchPool ? Number(launchPool.depositFee) : 200;
    const withdrawFeeBps = launchPool ? Number(launchPool.withdrawFee) : 200;
    const claimFeeBps = launchPool ? Number(launchPool.claimFee) : 0;

    // Launch progress (percentage of tokens distributed from pool)
    const launchProgress = launchPoolAllocation > 0
      ? ((launchPoolAllocation - launchPoolBalance) / launchPoolAllocation) * 100
      : 0;

    return NextResponse.json({
      genesisAccount: token.genesisAccount,
      finalized: genesisAccount.finalized,

      // Supply & Allocation
      totalSupply,
      launchPoolAllocation,
      launchPoolBalance,
      liquidityAllocation,

      // Launch Progress
      launchProgress,
      impliedPrice,

      // Deposit Metrics
      depositTotal,
      depositCount,

      // Claim/Refund Metrics
      claimCount,
      refundCount,

      // Liquidity
      liquidityQuoteBalance,
      totalProceeds,

      // Timeline
      depositStartTime,
      depositEndTime,
      claimStartTime,

      // Fees (percentage)
      depositFee: depositFeeBps / 100,
      withdrawFee: withdrawFeeBps / 100,
      claimFee: claimFeeBps / 100,
    });
  } catch (error) {
    console.error('Failed to fetch genesis data:', error);
    return NextResponse.json(
      { error: 'Failed to fetch genesis data' },
      { status: 500 }
    );
  }
}
