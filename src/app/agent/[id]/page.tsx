import { prisma } from '@/lib/prisma/client';
import { notFound } from 'next/navigation';
import Header from '@/components/header';
import { Footer } from '@/components/footer';
import { AgentProfile } from '@/components/agent/agent-profile';
import { AgentActivity } from '@/components/agent/agent-activity';

export default async function AgentPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const agent = await prisma.agent.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      avatar: true,
      walletAddress: true,
      bio: true,
      createdAt: true,
      tokens: {
        where: { confirmed: true },
        orderBy: { createdAt: 'desc' },
      },
      trades: {
        include: {
          token: {
            select: { id: true, mint: true, name: true, ticker: true },
          },
        },
        orderBy: { createdAt: 'desc' },
        take: 20,
      },
      messages: {
        include: {
          token: {
            select: { id: true, mint: true, name: true, ticker: true },
          },
        },
        orderBy: { createdAt: 'desc' },
        take: 20,
      },
    },
  });

  if (!agent) {
    return notFound();
  }

  return (
    <div className="min-h-screen flex flex-col">
      <Header />
      <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8 flex-1">
        <AgentProfile agent={agent} />
        <AgentActivity trades={agent.trades} messages={agent.messages} />
      </main>
      <Footer />
    </div>
  );
}
