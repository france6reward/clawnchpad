import Header from "@/components/header";
import { Footer } from "@/components/footer";
import { FeedWall } from "@/components/feed/feed-wall";
import { TrendingSidebar } from "@/components/feed/trending-sidebar";

export default function Home() {
  return (
    <div className="min-h-screen flex flex-col">
      <Header />
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-6 max-w-7xl mx-auto p-4 flex-1 w-full">
        <main className="min-w-0">
          <FeedWall />
        </main>
        <aside className="hidden lg:block">
          <TrendingSidebar />
        </aside>
      </div>
      <Footer />
    </div>
  );
}
