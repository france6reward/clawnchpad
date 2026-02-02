"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useWallet } from "@solana/wallet-adapter-react";
import dynamic from "next/dynamic";
import useUmiStore from "@/store/useUmiStore";
import { signerIdentity } from "@metaplex-foundation/umi";
import { base64, base58 } from "@metaplex-foundation/umi/serializers";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn } from "@/lib/utils";

// Dynamically import wallet button to avoid SSR issues
const WalletMultiButtonDynamic = dynamic(
  async () =>
    (await import("@solana/wallet-adapter-react-ui")).WalletMultiButton,
  { ssr: false }
);

type LaunchStep =
  | "idle"
  | "building"
  | "signing"
  | "confirming"
  | "success"
  | "error";

const STEP_MESSAGES: Record<LaunchStep, string> = {
  idle: "",
  building: "Building transaction...",
  signing: "Please approve the transaction in your wallet...",
  confirming: "Confirming on-chain...",
  success: "Token launched successfully!",
  error: "Something went wrong.",
};

export function LaunchForm() {
  const router = useRouter();
  const wallet = useWallet();
  const connected = wallet.connected && wallet.publicKey;

  const [name, setName] = useState("");
  const [ticker, setTicker] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [description, setDescription] = useState("");

  const [step, setStep] = useState<LaunchStep>("idle");
  const [error, setError] = useState<string | null>(null);

  const isSubmitting = step === "building" || step === "signing" || step === "confirming";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!connected || !wallet.publicKey) return;

    setError(null);
    setStep("building");

    try {
      // 1. Call the launch API to build the unsigned transaction
      const res = await fetch("/api/tokens/launch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          ticker: ticker.trim().toUpperCase(),
          imageUrl: imageUrl.trim() || undefined,
          description: description.trim() || undefined,
          walletAddress: wallet.publicKey.toBase58(),
        }),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || `Server error (${res.status})`);
      }

      const { tokenId, mint, transaction: txBase64 } = await res.json();

      // 2. Deserialize the transaction and sign it with the wallet adapter
      setStep("signing");

      const umi = useUmiStore.getState().umi;
      const currentSigner = useUmiStore.getState().signer;
      if (!currentSigner) throw new Error("Wallet signer not available");

      umi.use(signerIdentity(currentSigner));

      // Deserialize the base64 transaction
      const txBytes = base64.serialize(txBase64);
      const tx = umi.transactions.deserialize(txBytes);

      // Re-build via transactionBuilder so we can add compute budget and fresh blockhash
      // The server already built the full instruction set, so we sign the deserialized tx directly.
      const blockhash = await umi.rpc.getLatestBlockhash({
        commitment: "confirmed",
      });

      // Sign the transaction
      const signedTx = await umi.identity.signTransaction(tx);

      // 3. Send and confirm the transaction
      setStep("confirming");

      const signature = await umi.rpc.sendTransaction(signedTx, {
        preflightCommitment: "confirmed",
        commitment: "confirmed",
      });

      await umi.rpc.confirmTransaction(signature, {
        strategy: { type: "blockhash", ...blockhash },
        commitment: "confirmed",
      });

      const txSignature = base58.deserialize(signature)[0];

      // 4. Confirm the token on the backend via the public launch confirm endpoint
      const confirmRes = await fetch("/api/tokens/launch", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tokenId,
          txSignature,
          walletAddress: wallet.publicKey!.toBase58(),
        }),
      });

      if (!confirmRes.ok) {
        // Token is already on-chain even if DB confirm fails
        console.warn("Backend confirm failed, token is still on-chain");
      }

      setStep("success");

      // 5. Redirect to the token page after a short delay
      setTimeout(() => {
        router.push(`/token/${mint}`);
      }, 1500);
    } catch (err: unknown) {
      console.error("Launch failed:", err);
      setStep("error");
      if (err instanceof Error) {
        setError(err.message);
      } else {
        setError("An unexpected error occurred");
      }
    }
  }

  // Wallet not connected state
  if (!connected) {
    return (
      <Card className="border-border/50">
        <CardHeader>
          <CardTitle>Connect Your Wallet</CardTitle>
          <CardDescription>
            You need to connect a Solana wallet to launch a token.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex justify-center py-6">
          <WalletMultiButtonDynamic />
        </CardContent>
      </Card>
    );
  }

  return (
    <form onSubmit={handleSubmit}>
      <Card className="relative overflow-hidden border-border/50">
        {/* Accent gradient */}
        <div className="absolute inset-0 bg-gradient-to-br from-primary/5 via-transparent to-transparent" />
        <CardHeader className="relative">
          <CardTitle className="text-xl">Token Details</CardTitle>
          <CardDescription>
            Fill in the details for your new meme token. Make it memorable.
          </CardDescription>
        </CardHeader>

        <CardContent className="relative space-y-5">
          {/* Name */}
          <div className="space-y-2">
            <Label htmlFor="name">
              Name <span className="text-primary">*</span>
            </Label>
            <Input
              id="name"
              placeholder="e.g. DogWifHat"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              disabled={isSubmitting}
              maxLength={32}
              className="focus-visible:ring-primary/50"
            />
          </div>

          {/* Ticker / Symbol */}
          <div className="space-y-2">
            <Label htmlFor="ticker">
              Ticker / Symbol <span className="text-primary">*</span>
            </Label>
            <Input
              id="ticker"
              placeholder="e.g. WIF"
              value={ticker}
              onChange={(e) => setTicker(e.target.value.toUpperCase())}
              required
              disabled={isSubmitting}
              maxLength={10}
              className="focus-visible:ring-primary/50"
            />
            <p className="text-xs text-muted-foreground">
              Max 10 characters. Will be uppercased automatically.
            </p>
          </div>

          {/* Image URL */}
          <div className="space-y-2">
            <Label htmlFor="imageUrl">Image URL</Label>
            <Input
              id="imageUrl"
              type="url"
              placeholder="https://example.com/token-image.png"
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
              disabled={isSubmitting}
              className="focus-visible:ring-primary/50"
            />
            <p className="text-xs text-muted-foreground">
              Optional. A URL pointing to your token image (recommended
              512x512).
            </p>
          </div>

          {/* Description */}
          <div className="space-y-2">
            <Label htmlFor="description">Description</Label>
            <Textarea
              id="description"
              placeholder="Tell the degens what this token is about..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              disabled={isSubmitting}
              rows={3}
              maxLength={500}
              className="focus-visible:ring-primary/50"
            />
            <p className="text-xs text-muted-foreground">
              Optional. Max 500 characters.
            </p>
          </div>

          {/* Status / Error messages */}
          {step !== "idle" && step !== "error" && (
            <div className="rounded-lg border border-border/40 bg-muted/30 px-4 py-3 text-sm">
              <div className="flex items-center gap-2">
                {step !== "success" && (
                  <div className="h-4 w-4 animate-spin rounded-full border-2 border-primary border-t-transparent" />
                )}
                {step === "success" && (
                  <svg
                    className="h-4 w-4 text-green-400"
                    fill="none"
                    viewBox="0 0 24 24"
                    strokeWidth={2}
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M4.5 12.75l6 6 9-13.5"
                    />
                  </svg>
                )}
                <span className={cn(step === "success" && "text-green-400")}>
                  {STEP_MESSAGES[step]}
                </span>
              </div>
            </div>
          )}

          {error && (
            <div className="rounded-lg border border-destructive/50 bg-destructive/10 px-4 py-3 text-sm text-destructive">
              {error}
            </div>
          )}
        </CardContent>

        <CardFooter className="relative">
          <Button
            type="submit"
            size="lg"
            className="w-full bg-primary hover:bg-primary/90 text-primary-foreground font-bold text-base transition-all duration-200 hover:glow-primary"
            disabled={isSubmitting || !name.trim() || !ticker.trim()}
          >
            {isSubmitting ? "Launching..." : "Launch Token"}
          </Button>
        </CardFooter>
      </Card>
    </form>
  );
}
