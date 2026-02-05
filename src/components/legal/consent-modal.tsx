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
    // Check if user has already accepted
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

  // Don't render on server
  if (!isClient) return null;

  return (
    <Dialog open={open} onOpenChange={() => {}}>
      <DialogContent
        className="sm:max-w-[500px]"
        onPointerDownOutside={(e) => e.preventDefault()}
        onEscapeKeyDown={(e) => e.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle className="text-xl">
            Welcome to Clawnchpad
          </DialogTitle>
          <DialogDescription className="text-base">
            Before you continue, please note:
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="rounded-lg border border-border bg-muted/50 p-4 space-y-2 text-sm">
            <p>
              <strong>Experimental Project:</strong> This is a proof-of-concept,
              not an official Metaplex product.
            </p>
            <p>
              <strong>Use at Your Own Risk:</strong> Crypto is volatile. You could
              lose funds. This is not financial advice.
            </p>
          </div>

          <div className="flex items-start space-x-3 pt-2">
            <Checkbox
              id="accept"
              checked={accepted}
              onCheckedChange={(checked) => setAccepted(checked === true)}
            />
            <Label htmlFor="accept" className="text-sm leading-relaxed cursor-pointer">
              I understand and agree to the{" "}
              <Link href="/terms" className="text-primary underline" target="_blank">
                Terms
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
            Continue
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
