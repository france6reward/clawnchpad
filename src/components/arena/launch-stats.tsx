"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";

interface GenesisData {
  genesisAccount: string;
  finalized: boolean;
  totalSupply: number;
  launchPoolAllocation: number;
  launchPoolBalance: number;
  liquidityAllocation: number;
  bondingProgress: number;
  impliedPrice: number;
  depositTotal: number;
  depositCount: number;
  claimCount: number;
  refundCount: number;
  liquidityQuoteBalance: number;
  totalProceeds: number;
  depositStartTime: number | null;
  depositEndTime: number | null;
  claimStartTime: number | null;
  depositFee: number;
  withdrawFee: number;
  claimFee: number;
}

interface LaunchStatsProps {
  tokenId: string;
  status: string;
}

function formatNumber(num: number, decimals = 2): string {
  if (num >= 1_000_000_000) return (num / 1_000_000_000).toFixed(decimals) + "B";
  if (num >= 1_000_000) return (num / 1_000_000).toFixed(decimals) + "M";
  if (num >= 1_000) return (num / 1_000).toFixed(decimals) + "K";
  return num.toFixed(decimals);
}

function formatSOL(num: number): string {
  if (num < 0.001) return "<0.001";
  return num.toFixed(3);
}

function formatTime(timestamp: number | null): string {
  if (!timestamp) return "—";
  const date = new Date(timestamp * 1000);
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getTimeRemaining(timestamp: number | null): string | null {
  if (!timestamp) return null;
  const now = Date.now() / 1000;
  const diff = timestamp - now;
  if (diff <= 0) return null;

  const hours = Math.floor(diff / 3600);
  const minutes = Math.floor((diff % 3600) / 60);

  if (hours > 24) {
    const days = Math.floor(hours / 24);
    return `${days}d ${hours % 24}h`;
  }
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

function StatItem({
  label,
  value,
  subValue,
  highlight,
  className,
}: {
  label: string;
  value: string | number;
  subValue?: string;
  highlight?: "green" | "yellow" | "red" | "blue";
  className?: string;
}) {
  return (
    <div className={cn("space-y-1", className)}>
      <p className="text-xs text-muted-foreground uppercase tracking-wide">{label}</p>
      <p
        className={cn(
          "text-lg font-bold tabular-nums",
          highlight === "green" && "text-green-400",
          highlight === "yellow" && "text-yellow-400",
          highlight === "red" && "text-red-400",
          highlight === "blue" && "text-blue-400",
          !highlight && "text-foreground"
        )}
      >
        {value}
      </p>
      {subValue && <p className="text-xs text-muted-foreground">{subValue}</p>}
    </div>
  );
}

function ProgressBar({ progress, className }: { progress: number; className?: string }) {
  const clampedProgress = Math.min(100, Math.max(0, progress));
  return (
    <div className={cn("relative h-2 w-full overflow-hidden rounded-full bg-muted", className)}>
      <div
        className={cn(
          "h-full rounded-full transition-all duration-500",
          clampedProgress < 50 ? "bg-primary" : clampedProgress < 80 ? "bg-yellow-500" : "bg-green-500"
        )}
        style={{ width: `${clampedProgress}%` }}
      />
    </div>
  );
}

export function LaunchStats({ tokenId, status }: LaunchStatsProps) {
  const [data, setData] = useState<GenesisData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function fetchData() {
      try {
        const res = await fetch(`/api/tokens/${tokenId}/genesis`);
        if (!res.ok) throw new Error("Failed to fetch genesis data");
        const json = await res.json();
        setData(json);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Unknown error");
      } finally {
        setLoading(false);
      }
    }

    fetchData();
    // Refresh every 30 seconds
    const interval = setInterval(fetchData, 30000);
    return () => clearInterval(interval);
  }, [tokenId]);

  const isLaunching = status === "launching";

  if (loading) {
    return (
      <Card className="border-border/50">
        <CardContent className="py-8">
          <div className="flex items-center justify-center gap-2 text-muted-foreground">
            <div className="h-4 w-4 animate-spin rounded-full border-2 border-primary border-t-transparent" />
            <span className="text-sm">Loading launch data...</span>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (error || !data) {
    return (
      <Card className="border-border/50">
        <CardContent className="py-8">
          <p className="text-center text-sm text-muted-foreground">
            Unable to load launch data
          </p>
        </CardContent>
      </Card>
    );
  }

  const depositEndRemaining = getTimeRemaining(data.depositEndTime);
  const claimStartRemaining = getTimeRemaining(data.claimStartTime);

  return (
    <Card className="border-border/50">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg">Launch Metrics</CardTitle>
          <Badge
            variant="outline"
            className={cn(
              "text-xs",
              data.finalized
                ? "border-green-500/30 text-green-400"
                : "border-yellow-500/30 text-yellow-400"
            )}
          >
            {data.finalized ? "Finalized" : "Active"}
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-6">
        {/* Bonding Curve Progress */}
        {isLaunching && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">Bonding Curve</span>
              <span className="text-sm font-bold text-primary">
                {data.bondingProgress.toFixed(1)}%
              </span>
            </div>
            <ProgressBar progress={data.bondingProgress} />
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>{formatSOL(data.depositTotal)} SOL raised</span>
              <span>{formatNumber(data.launchPoolAllocation)} tokens allocated</span>
            </div>
          </div>
        )}

        <Separator className="bg-border/50" />

        {/* Key Metrics Grid */}
        <div className="grid grid-cols-2 gap-4">
          <StatItem
            label="SOL Raised"
            value={`${formatSOL(data.depositTotal)} SOL`}
            highlight="green"
          />
          <StatItem
            label="Implied Price"
            value={data.impliedPrice > 0 ? `${data.impliedPrice.toFixed(6)} SOL` : "—"}
            subValue="per token"
          />
          <StatItem
            label="Depositors"
            value={data.depositCount}
            highlight="blue"
          />
          <StatItem
            label="Claims"
            value={data.claimCount}
            subValue={data.refundCount > 0 ? `${data.refundCount} refunds` : undefined}
          />
        </div>

        <Separator className="bg-border/50" />

        {/* Token Allocation */}
        <div className="space-y-3">
          <h4 className="text-sm font-medium text-muted-foreground">Token Allocation</h4>
          <div className="grid grid-cols-2 gap-4">
            <StatItem
              label="Total Supply"
              value={formatNumber(data.totalSupply)}
            />
            <StatItem
              label="Launch Pool"
              value={formatNumber(data.launchPoolAllocation)}
              subValue={`${((data.launchPoolAllocation / data.totalSupply) * 100).toFixed(0)}% of supply`}
            />
            <StatItem
              label="Liquidity Reserve"
              value={formatNumber(data.liquidityAllocation)}
              subValue={`${((data.liquidityAllocation / data.totalSupply) * 100).toFixed(0)}% of supply`}
            />
            <StatItem
              label="Pool Balance"
              value={formatNumber(data.launchPoolBalance)}
              subValue="tokens remaining"
            />
          </div>
        </div>

        <Separator className="bg-border/50" />

        {/* Timeline */}
        {isLaunching && (data.depositEndTime || data.claimStartTime) && (
          <>
            <div className="space-y-3">
              <h4 className="text-sm font-medium text-muted-foreground">Timeline</h4>
              <div className="space-y-2">
                {data.depositEndTime && (
                  <div className="flex items-center justify-between rounded-lg border border-border/40 bg-muted/20 px-3 py-2">
                    <div className="flex items-center gap-2">
                      <div className={cn(
                        "h-2 w-2 rounded-full",
                        depositEndRemaining ? "bg-yellow-500 animate-pulse" : "bg-green-500"
                      )} />
                      <span className="text-sm">Deposits End</span>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-medium">
                        {depositEndRemaining || "Ended"}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {formatTime(data.depositEndTime)}
                      </p>
                    </div>
                  </div>
                )}
                {data.claimStartTime && (
                  <div className="flex items-center justify-between rounded-lg border border-border/40 bg-muted/20 px-3 py-2">
                    <div className="flex items-center gap-2">
                      <div className={cn(
                        "h-2 w-2 rounded-full",
                        claimStartRemaining ? "bg-blue-500" : "bg-green-500 animate-pulse"
                      )} />
                      <span className="text-sm">Claiming Opens</span>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-medium">
                        {claimStartRemaining || "Open"}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {formatTime(data.claimStartTime)}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>
            <Separator className="bg-border/50" />
          </>
        )}

        {/* Fees */}
        <div className="space-y-3">
          <h4 className="text-sm font-medium text-muted-foreground">Fees</h4>
          <div className="flex items-center gap-4 text-sm">
            <div className="flex items-center gap-2">
              <span className="text-muted-foreground">Deposit:</span>
              <Badge variant="outline" className="text-xs">
                {data.depositFee}%
              </Badge>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-muted-foreground">Withdraw:</span>
              <Badge variant="outline" className="text-xs">
                {data.withdrawFee}%
              </Badge>
            </div>
            {data.claimFee > 0 && (
              <div className="flex items-center gap-2">
                <span className="text-muted-foreground">Claim:</span>
                <Badge variant="outline" className="text-xs">
                  {data.claimFee}%
                </Badge>
              </div>
            )}
          </div>
        </div>

        {/* Genesis Account Link */}
        <div className="pt-2">
          <a
            href={`https://solscan.io/account/${data.genesisAccount}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-primary transition-colors"
          >
            <span className="font-mono">{data.genesisAccount.slice(0, 8)}...{data.genesisAccount.slice(-6)}</span>
            <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 6H5.25A2.25 2.25 0 003 8.25v10.5A2.25 2.25 0 005.25 21h10.5A2.25 2.25 0 0018 18.75V10.5m-10.5 6L21 3m0 0h-5.25M21 3v5.25" />
            </svg>
          </a>
        </div>
      </CardContent>
    </Card>
  );
}
