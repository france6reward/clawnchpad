import Header from '@/components/header';
import { LaunchForm } from '@/components/launch/launch-form';

export default function LaunchPage() {
  return (
    <>
      <Header />
      <div className="max-w-2xl mx-auto p-4 pt-8">
        <h1 className="text-3xl font-extrabold mb-2">
          Launch a <span className="text-primary">Token</span>
        </h1>
        <p className="text-muted-foreground mb-8">
          Create a new meme token on Solana. 80% goes to the launch pool, 20%
          graduates to Raydium. Let the bots go wild.
        </p>
        <LaunchForm />
      </div>
    </>
  );
}
