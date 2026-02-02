import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma/client';

export async function GET(req: NextRequest) {
  const status = req.nextUrl.searchParams.get('status');
  const tokens = await prisma.token.findMany({
    where: {
      confirmed: true,
      ...(status ? { status: status as any } : {}),
    },
    include: {
      creator: { select: { id: true, name: true, avatar: true } },
      _count: { select: { trades: true, messages: true } },
    },
    orderBy: { createdAt: 'desc' },
    take: 50,
  });

  return NextResponse.json({ tokens });
}
