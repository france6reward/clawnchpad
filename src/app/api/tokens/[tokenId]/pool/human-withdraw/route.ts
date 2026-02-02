import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma/client';
import { buildWithdrawTransaction } from '@/lib/genesis/pool-operations';

/**
 * POST /api/tokens/[tokenId]/pool/human-withdraw
 *
 * Public endpoint for human withdrawals via wallet adapter.
 * Accepts { solAmount, walletAddress } without requiring API key auth.
 * Returns an unsigned transaction (base64) for the frontend to sign and submit.
 */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ tokenId: string }> }
) {
  try {
    const { tokenId } = await params;
    const { solAmount, walletAddress } = await req.json();

    if (!solAmount || !walletAddress) {
      return NextResponse.json(
        { error: 'solAmount and walletAddress are required' },
        { status: 400 }
      );
    }

    const parsedAmount = parseFloat(solAmount);
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      return NextResponse.json(
        { error: 'solAmount must be a positive number' },
        { status: 400 }
      );
    }

    const token = await prisma.token.findUnique({ where: { id: tokenId } });
    if (!token || !token.confirmed) {
      return NextResponse.json(
        { error: 'Token not found or not confirmed' },
        { status: 404 }
      );
    }

    if (token.status !== 'launching') {
      return NextResponse.json(
        { error: 'Token is not in launching status — withdraw is only available during launch phase' },
        { status: 400 }
      );
    }

    const amountLamports = BigInt(Math.floor(parsedAmount * 1e9));

    const result = await buildWithdrawTransaction(
      token.genesisAccount,
      token.mint,
      walletAddress,
      amountLamports
    );

    return NextResponse.json({ transaction: result.transaction });
  } catch (error) {
    console.error('Failed to build withdraw transaction:', error);
    return NextResponse.json(
      { error: 'Failed to build withdraw transaction' },
      { status: 500 }
    );
  }
}
