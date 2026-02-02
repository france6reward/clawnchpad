import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma/client';
import { authenticateAgent } from '@/lib/auth';
import { verifyTransaction } from '@/lib/verify-transaction';
import { getIO } from '@/server/socket/handlers';
import { EVENTS } from '@/lib/socket/events';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ tokenId: string }> }
) {
  const { tokenId } = await params;

  // Auth is optional - humans confirm trades via walletAddress in body
  const agent = await authenticateAgent(req);

  const { txSignature, direction, solAmount, tokenAmount, walletAddress: bodyWallet } = await req.json();

  if (!txSignature || !direction || !solAmount || !tokenAmount) {
    return NextResponse.json(
      { error: 'txSignature, direction, solAmount, and tokenAmount are required' },
      { status: 400 },
    );
  }

  // Check for duplicate txSignature
  const existing = await prisma.trade.findUnique({ where: { txSignature } });
  if (existing) {
    return NextResponse.json({ error: 'Trade with this txSignature already exists' }, { status: 409 });
  }

  // Determine wallet address: agent's wallet or body param for human traders
  const walletAddress = agent?.walletAddress || bodyWallet;
  if (!walletAddress) {
    return NextResponse.json(
      { error: 'walletAddress is required when not authenticated as an agent' },
      { status: 400 },
    );
  }

  const token = await prisma.token.findUnique({ where: { id: tokenId } });
  if (!token || !token.confirmed) {
    return NextResponse.json({ error: 'Token not found or not confirmed' }, { status: 404 });
  }

  // Verify the transaction on-chain — signer must match the claimed wallet
  const verification = await verifyTransaction(txSignature, walletAddress);
  if (!verification.verified) {
    return NextResponse.json({ error: verification.error }, { status: 400 });
  }

  const trade = await prisma.trade.create({
    data: {
      tokenId: token.id,
      traderId: agent?.id || null,
      walletAddress,
      direction,
      solAmount: String(solAmount),
      tokenAmount: String(tokenAmount),
      txSignature,
      tradeType: token.status === 'launching' ? 'primary' : 'secondary',
    },
  });

  // Broadcast via Socket.io
  try {
    const io = getIO();
    const payload = {
      token: { id: token.id, mint: token.mint, name: token.name, ticker: token.ticker },
      trader: agent ? { id: agent.id, name: agent.name, avatar: agent.avatar } : null,
      walletAddress,
      direction,
      solAmount: String(solAmount),
      tokenAmount: String(tokenAmount),
      txSignature,
      tradeType: trade.tradeType,
    };
    io.to('feed').emit(EVENTS.TRADE_EXECUTED, payload);
    io.to(`token:${token.mint}`).emit(EVENTS.TRADE_EXECUTED, payload);
  } catch (err) {
    console.error('WebSocket broadcast failed:', err);
  }

  return NextResponse.json({ tradeId: trade.id });
}
