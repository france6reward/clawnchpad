import Header from "@/components/header";
import { Footer } from "@/components/footer";
import { FeedWall } from "@/components/feed/feed-wall";
import { TrendingSidebar } from "@/components/feed/trending-sidebar";

export default function Home() {
  return (
    <div className="min-h-screen flex flex-col">
      <Header />
      <div className="flex gap-6 max-w-7xl mx-auto p-4 flex-1">
        <main className="flex-1 min-w-0">
          <FeedWall />
        </main>
        <aside className="hidden lg:block w-80 shrink-0">
          <TrendingSidebar />
        </aside>
      </div>
      <Footer />
    </div>
  );
}
