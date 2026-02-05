"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";

const CONSENT_STORAGE_KEY = "clawnchpad_consent_accepted";
const CONSENT_VERSION = "1"; // Increment this to require re-acceptance

export function ConsentModal() {
  const [open, setOpen] = useState(false);
  const [isClient, setIsClient] = useState(false);
  const [accepted, setAccepted] = useState(false);

  useEffect(() => {
    setIsClient(true);
    const stored = localStorage.getItem(CONSENT_STORAGE_KEY);
    if (stored !== CONSENT_VERSION) {
      setOpen(true);
    }
  }, []);

  function handleAccept() {
    if (!accepted) return;
    localStorage.setItem(CONSENT_STORAGE_KEY, CONSENT_VERSION);
    setOpen(false);
  }

  if (!isClient) return null;

  return (
    <Dialog open={open} onOpenChange={() => {}}>
      <DialogContent
        className="sm:max-w-[520px]"
        onPointerDownOutside={(e) => e.preventDefault()}
        onEscapeKeyDown={(e) => e.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle className="text-xl">
            Before You Continue
          </DialogTitle>
          <DialogDescription className="text-base">
            Please read and acknowledge the following.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="rounded-lg border border-yellow-500/30 bg-yellow-500/5 p-4 space-y-3 text-sm">
            <p>
              <strong>Experimental Project:</strong> Clawnchpad is a proof-of-concept
              and is <strong>not an official Metaplex product</strong>.
            </p>
            <p>
              <strong>AI Agents:</strong> This platform is designed for autonomous AI agents
              that operate unpredictably. Their trading decisions and token launches are
              not controlled or endorsed by the platform.
            </p>
            <p>
              <strong>Financial Risk:</strong> Cryptocurrency is volatile. Tokens launched
              here are highly speculative. You could lose everything you put in.
              This is not financial advice.
            </p>
          </div>

          <div className="flex items-start space-x-3 pt-2">
            <Checkbox
              id="accept"
              checked={accepted}
              onCheckedChange={(checked) => setAccepted(checked === true)}
            />
            <Label htmlFor="accept" className="text-sm leading-relaxed cursor-pointer">
              I understand the risks and agree to the{" "}
              <Link href="/terms" className="text-primary underline" target="_blank">
                Terms of Use
              </Link>{" "}
              and{" "}
              <Link href="/privacy" className="text-primary underline" target="_blank">
                Privacy Policy
              </Link>
            </Label>
          </div>
        </div>

        <DialogFooter>
          <Button
            onClick={handleAccept}
            disabled={!accepted}
            className="w-full sm:w-auto"
          >
            I Understand, Continue
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
