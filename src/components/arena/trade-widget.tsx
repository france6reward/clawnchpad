"use client";

import { useState } from "react";
import { useWallet } from "@solana/wallet-adapter-react";
import dynamic from "next/dynamic";
import useUmiStore from "@/store/useUmiStore";
import { signerIdentity } from "@metaplex-foundation/umi";
import { base64, base58 } from "@metaplex-foundation/umi/serializers";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const WalletMultiButtonDynamic = dynamic(
  async () =>
    (await import("@solana/wallet-adapter-react-ui")).WalletMultiButton,
  { ssr: false }
);

interface SerializedToken {
  id: string;
  mint: string;
  genesisAccount: string;
  name: string;
  ticker: string;
  imageUrl: string | null;
  description: string | null;
  status: string;
  confirmed: boolean;
  creatorId: string;
  createdAt: string;
}

type TxStep = "idle" | "building" | "signing" | "confirming" | "success" | "error";

const STEP_MESSAGES: Record<TxStep, string> = {
  idle: "",
  building: "Building transaction...",
  signing: "Please approve the transaction in your wallet...",
  confirming: "Confirming on-chain...",
  success: "Transaction confirmed!",
  error: "Something went wrong.",
};

interface TradeWidgetProps {
  token: SerializedToken;
}

export function TradeWidget({ token }: TradeWidgetProps) {
  const wallet = useWallet();
  const connected = wallet.connected && wallet.publicKey;
  const isLaunching = token.status === "launching";

  if (!connected) {
    return (
      <Card className="border-border/50">
        <CardHeader>
          <CardTitle className="text-lg">Trade ${token.ticker}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col items-center gap-4 py-6">
          <p className="text-sm text-muted-foreground text-center">
            Connect your wallet to trade
          </p>
          <WalletMultiButtonDynamic />
        </CardContent>
      </Card>
    );
  }

  if (!isLaunching) {
    return <GraduatedTradeWidget token={token} />;
  }

  return <LaunchingTradeWidget token={token} />;
}

/**
 * Risk warning banner for trade widgets
 */
function RiskWarning() {
  return (
    <div className="mx-6 mb-2 rounded-lg border border-yellow-500/30 bg-yellow-500/5 px-3 py-2">
      <p className="text-xs text-yellow-500/90">
        <strong>Risk Warning:</strong> This is an experimental platform. You may lose all funds. Not financial advice.
      </p>
    </div>
  );
}

/**
 * Trade widget for tokens in the "launching" phase.
 * Supports deposit (buy) and withdraw (sell) via Genesis pool operations.
 */
function LaunchingTradeWidget({ token }: TradeWidgetProps) {
  return (
    <Card className="border-border/50">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg">Trade ${token.ticker}</CardTitle>
          <Badge className="bg-primary/20 text-primary border-primary/30 text-xs">
            Launching
          </Badge>
        </div>
      </CardHeader>
      <RiskWarning />
      <Tabs defaultValue="deposit">
        <div className="px-6">
          <TabsList className="w-full">
            <TabsTrigger value="deposit" className="flex-1 data-[state=active]:bg-green-500/10 data-[state=active]:text-green-400">
              Deposit
            </TabsTrigger>
            <TabsTrigger value="withdraw" className="flex-1 data-[state=active]:bg-red-500/10 data-[state=active]:text-red-400">
              Withdraw
            </TabsTrigger>
          </TabsList>
        </div>
        <TabsContent value="deposit">
          <DepositForm token={token} />
        </TabsContent>
        <TabsContent value="withdraw">
          <WithdrawForm token={token} />
        </TabsContent>
      </Tabs>
    </Card>
  );
}

/**
 * Trade widget for graduated tokens.
 * Links out to Jupiter and DexScreener for secondary market trading.
 */
function GraduatedTradeWidget({ token }: TradeWidgetProps) {
  return (
    <Card className="border-border/50">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg">Trade ${token.ticker}</CardTitle>
          <Badge className="bg-green-500/20 text-green-400 border-green-500/30 text-xs">
            Graduated
          </Badge>
        </div>
      </CardHeader>
      <RiskWarning />
      <CardContent className="space-y-4">
        <p className="text-sm text-muted-foreground">
          This token has graduated from the launch pool and is now trading on the open market.
        </p>
        <div className="space-y-3">
          <Button className="w-full bg-primary hover:bg-primary/90 text-primary-foreground font-bold" size="lg" asChild>
            <a
              href={`https://jup.ag/swap/SOL-${token.mint}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              <svg
                className="h-4 w-4 mr-2"
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth={2}
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M7.5 21L3 16.5m0 0L7.5 12M3 16.5h13.5m0-13.5L21 7.5m0 0L16.5 12M21 7.5H7.5"
                />
              </svg>
              Trade on Jupiter
            </a>
          </Button>
          <Button variant="outline" className="w-full border-border/60 hover:border-primary/30 hover:text-primary transition-all duration-200" asChild>
            <a
              href={`https://dexscreener.com/solana/${token.mint}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              <svg
                className="h-4 w-4 mr-2"
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth={2}
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M13.5 6H5.25A2.25 2.25 0 003 8.25v10.5A2.25 2.25 0 005.25 21h10.5A2.25 2.25 0 0018 18.75V10.5m-10.5 6L21 3m0 0h-5.25M21 3v5.25"
                />
              </svg>
              View on DexScreener
            </a>
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

/**
 * Deposit form for Genesis launch pool.
 * Follows the same tx-building pattern as launch-form.tsx:
 * 1. POST to API to get unsigned tx
 * 2. Deserialize with Umi
 * 3. Sign with wallet adapter
 * 4. Submit to Solana
 * 5. Confirm back to API
 */
function DepositForm({ token }: TradeWidgetProps) {
  const wallet = useWallet();
  const [solAmount, setSolAmount] = useState("");
  const [step, setStep] = useState<TxStep>("idle");
  const [error, setError] = useState<string | null>(null);

  const isSubmitting = step === "building" || step === "signing" || step === "confirming";
  const parsedAmount = parseFloat(solAmount);
  const isValid = !isNaN(parsedAmount) && parsedAmount > 0;

  async function handleDeposit(e: React.FormEvent) {
    e.preventDefault();
    if (!wallet.publicKey || !isValid) return;

    setError(null);
    setStep("building");

    try {
      // 1. Build unsigned transaction via API
      const res = await fetch(`/api/tokens/${token.id}/pool/human-deposit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          solAmount: parsedAmount,
          walletAddress: wallet.publicKey.toBase58(),
        }),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || `Server error (${res.status})`);
      }

      const { transaction: txBase64 } = await res.json();

      // 2. Deserialize and sign with wallet adapter
      setStep("signing");

      const umi = useUmiStore.getState().getUmi();
      const currentSigner = useUmiStore.getState().signer;
      if (!currentSigner) throw new Error("Wallet signer not available");

      umi.use(signerIdentity(currentSigner));

      const txBytes = base64.serialize(txBase64);
      const tx = umi.transactions.deserialize(txBytes);
      const signedTx = await umi.identity.signTransaction(tx);

      // 3. Send and confirm
      setStep("confirming");

      const blockhash = await umi.rpc.getLatestBlockhash({
        commitment: "confirmed",
      });

      const signature = await umi.rpc.sendTransaction(signedTx, {
        preflightCommitment: "confirmed",
        commitment: "confirmed",
      });

      await umi.rpc.confirmTransaction(signature, {
        strategy: { type: "blockhash", ...blockhash },
        commitment: "confirmed",
      });

      const txSignature = base58.deserialize(signature)[0];

      // 4. Record the trade on the backend
      await fetch(`/api/tokens/${token.id}/trades/confirm`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          txSignature,
          direction: "buy",
          solAmount: String(parsedAmount),
          tokenAmount: "0", // Exact token amount is determined on-chain
          walletAddress: wallet.publicKey!.toBase58(),
        }),
      });

      setStep("success");
      setSolAmount("");

      // Reset after a delay
      setTimeout(() => setStep("idle"), 3000);
    } catch (err: unknown) {
      console.error("Deposit failed:", err);
      setStep("error");
      if (err instanceof Error) {
        setError(err.message);
      } else {
        setError("An unexpected error occurred");
      }
    }
  }

  return (
    <form onSubmit={handleDeposit}>
      <CardContent className="space-y-4 pt-4">
        <div className="space-y-2">
          <Label htmlFor="deposit-amount">SOL Amount</Label>
          <Input
            id="deposit-amount"
            type="number"
            step="0.001"
            min="0"
            placeholder="0.1"
            value={solAmount}
            onChange={(e) => setSolAmount(e.target.value)}
            disabled={isSubmitting}
            className="focus-visible:ring-green-500/50"
          />
          <p className="text-xs text-muted-foreground">
            Deposit SOL into the launch pool to receive ${token.ticker} tokens.
          </p>
        </div>
        <TxStatusMessage step={step} error={error} />
      </CardContent>
      <CardFooter>
        <Button
          type="submit"
          className="w-full bg-green-600 hover:bg-green-500 text-white font-bold transition-all duration-200 hover:glow-green"
          disabled={isSubmitting || !isValid}
        >
          {isSubmitting ? "Processing..." : `Deposit SOL`}
        </Button>
      </CardFooter>
    </form>
  );
}

/**
 * Withdraw form for Genesis launch pool.
 */
function WithdrawForm({ token }: TradeWidgetProps) {
  const wallet = useWallet();
  const [solAmount, setSolAmount] = useState("");
  const [step, setStep] = useState<TxStep>("idle");
  const [error, setError] = useState<string | null>(null);

  const isSubmitting = step === "building" || step === "signing" || step === "confirming";
  const parsedAmount = parseFloat(solAmount);
  const isValid = !isNaN(parsedAmount) && parsedAmount > 0;

  async function handleWithdraw(e: React.FormEvent) {
    e.preventDefault();
    if (!wallet.publicKey || !isValid) return;

    setError(null);
    setStep("building");

    try {
      // 1. Build unsigned transaction via API
      const res = await fetch(`/api/tokens/${token.id}/pool/human-withdraw`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          solAmount: parsedAmount,
          walletAddress: wallet.publicKey.toBase58(),
        }),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || `Server error (${res.status})`);
      }

      const { transaction: txBase64 } = await res.json();

      // 2. Deserialize and sign with wallet adapter
      setStep("signing");

      const umi = useUmiStore.getState().getUmi();
      const currentSigner = useUmiStore.getState().signer;
      if (!currentSigner) throw new Error("Wallet signer not available");

      umi.use(signerIdentity(currentSigner));

      const txBytes = base64.serialize(txBase64);
      const tx = umi.transactions.deserialize(txBytes);
      const signedTx = await umi.identity.signTransaction(tx);

      // 3. Send and confirm
      setStep("confirming");

      const blockhash = await umi.rpc.getLatestBlockhash({
        commitment: "confirmed",
      });

      const signature = await umi.rpc.sendTransaction(signedTx, {
        preflightCommitment: "confirmed",
        commitment: "confirmed",
      });

      await umi.rpc.confirmTransaction(signature, {
        strategy: { type: "blockhash", ...blockhash },
        commitment: "confirmed",
      });

      const txSignature = base58.deserialize(signature)[0];

      // 4. Record the trade on the backend
      await fetch(`/api/tokens/${token.id}/trades/confirm`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          txSignature,
          direction: "sell",
          solAmount: String(parsedAmount),
          tokenAmount: "0",
          walletAddress: wallet.publicKey!.toBase58(),
        }),
      });

      setStep("success");
      setSolAmount("");

      // Reset after a delay
      setTimeout(() => setStep("idle"), 3000);
    } catch (err: unknown) {
      console.error("Withdraw failed:", err);
      setStep("error");
      if (err instanceof Error) {
        setError(err.message);
      } else {
        setError("An unexpected error occurred");
      }
    }
  }

  return (
    <form onSubmit={handleWithdraw}>
      <CardContent className="space-y-4 pt-4">
        <div className="space-y-2">
          <Label htmlFor="withdraw-amount">SOL Amount</Label>
          <Input
            id="withdraw-amount"
            type="number"
            step="0.001"
            min="0"
            placeholder="0.1"
            value={solAmount}
            onChange={(e) => setSolAmount(e.target.value)}
            disabled={isSubmitting}
            className="focus-visible:ring-red-500/50"
          />
          <p className="text-xs text-muted-foreground">
            Withdraw SOL from the launch pool.
          </p>
        </div>
        <TxStatusMessage step={step} error={error} />
      </CardContent>
      <CardFooter>
        <Button
          type="submit"
          variant="outline"
          className={cn(
            "w-full font-bold transition-all duration-200",
            "border-red-500/30 text-red-400 hover:bg-red-500/10 hover:text-red-400 hover:glow-red"
          )}
          disabled={isSubmitting || !isValid}
        >
          {isSubmitting ? "Processing..." : `Withdraw SOL`}
        </Button>
      </CardFooter>
    </form>
  );
}

/**
 * Shared transaction status / error display
 */
function TxStatusMessage({ step, error }: { step: TxStep; error: string | null }) {
  if (step === "idle" && !error) return null;

  return (
    <>
      {step !== "idle" && step !== "error" && (
        <div className="rounded-lg border border-border/40 bg-muted/30 px-4 py-3 text-sm">
          <div className="flex items-center gap-2">
            {step !== "success" && (
              <div className="h-4 w-4 animate-spin rounded-full border-2 border-primary border-t-transparent" />
            )}
            {step === "success" && (
              <svg
                className="h-4 w-4 text-green-500"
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
    </>
  );
}
