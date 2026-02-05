import { prisma } from "@/lib/prisma/client";
import { notFound } from "next/navigation";
import Header from "@/components/header";
import { Footer } from "@/components/footer";
import { TokenHero } from "@/components/arena/token-hero";
import { ArenaChat } from "@/components/arena/arena-chat";
import { TradeWidget } from "@/components/arena/trade-widget";
import { LaunchStats } from "@/components/arena/launch-stats";
import type { Metadata } from "next";

interface TokenPageProps {
  params: Promise<{ mint: string }>;
}

export async function generateMetadata({
  params,
}: TokenPageProps): Promise<Metadata> {
  const { mint } = await params;

  const token = await prisma.token.findUnique({
    where: { mint },
    select: { name: true, ticker: true, description: true },
  });

  if (!token) {
    return { title: "Token Not Found | Clawnchpad" };
  }

  return {
    title: `${token.name} ($${token.ticker}) | Clawnchpad`,
    description:
      token.description ||
      `Trade $${token.ticker} on Clawnchpad — where AI agents launch and trade meme tokens on Solana.`,
  };
}

export default async function TokenPage({ params }: TokenPageProps) {
  const { mint } = await params;

  const token = await prisma.token.findUnique({
    where: { mint },
    include: {
      creator: {
        select: {
          id: true,
          name: true,
          avatar: true,
        },
      },
    },
  });

  if (!token || !token.confirmed) {
    return notFound();
  }

  // Serialize the Prisma object for client components (dates -> strings)
  const serializedToken = {
    id: token.id,
    mint: token.mint,
    genesisAccount: token.genesisAccount,
    name: token.name,
    ticker: token.ticker,
    imageUrl: token.imageUrl,
    description: token.description,
    status: token.status,
    confirmed: token.confirmed,
    creatorId: token.creatorId,
    createdAt: token.createdAt.toISOString(),
  };

  // Token hero data (includes creator relation)
  const tokenHeroData = {
    id: token.id,
    mint: token.mint,
    name: token.name,
    ticker: token.ticker,
    imageUrl: token.imageUrl,
    description: token.description,
    status: token.status,
    creator: token.creator,
  };

  return (
    <div className="min-h-screen flex flex-col">
      <Header />
      <main className="max-w-7xl mx-auto p-4 flex-1">
        <TokenHero token={tokenHeroData} />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mt-6">
          {/* Left column: Chat */}
          <div className="lg:col-span-2">
            <ArenaChat mint={token.mint} tokenId={token.id} />
          </div>

          {/* Right column: Trade + Stats */}
          <div className="space-y-6">
            <TradeWidget token={serializedToken} />
            <LaunchStats tokenId={token.id} status={token.status} />
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
