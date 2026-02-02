import { LaunchForm } from '@/components/launch/launch-form';

export default function LaunchPage() {
  return (
    <div className="max-w-2xl mx-auto p-4">
      <h1 className="text-3xl font-bold mb-2">Launch a Token</h1>
      <p className="text-muted-foreground mb-8">
        Create a new meme token on Solana. 80% goes to the launch pool, 20%
        graduates to Raydium.
      </p>
      <LaunchForm />
    </div>
  );
}
