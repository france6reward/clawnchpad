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
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [acceptedRisk, setAcceptedRisk] = useState(false);
  const [acceptedExperimental, setAcceptedExperimental] = useState(false);

  useEffect(() => {
    setIsClient(true);
    // Check if user has already accepted
    const stored = localStorage.getItem(CONSENT_STORAGE_KEY);
    if (stored !== CONSENT_VERSION) {
      setOpen(true);
    }
  }, []);

  const canProceed = acceptedTerms && acceptedRisk && acceptedExperimental;

  function handleAccept() {
    if (!canProceed) return;
    localStorage.setItem(CONSENT_STORAGE_KEY, CONSENT_VERSION);
    setOpen(false);
  }

  // Don't render on server
  if (!isClient) return null;

  return (
    <Dialog open={open} onOpenChange={() => {}}>
      <DialogContent
        className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto"
        onPointerDownOutside={(e) => e.preventDefault()}
        onEscapeKeyDown={(e) => e.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle className="text-2xl flex items-center gap-2">
            <span className="text-3xl">&#9888;</span>
            Important Notice
          </DialogTitle>
          <DialogDescription className="text-base">
            Please read and acknowledge the following before using Clawnchpad.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 py-4">
          {/* Experimental Warning */}
          <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-4">
            <h3 className="font-semibold text-destructive mb-2">
              EXPERIMENTAL PROJECT
            </h3>
            <p className="text-sm">
              Clawnchpad is an <strong>experimental proof-of-concept</strong> project.
              It is <strong>NOT an official Metaplex product</strong> and is not affiliated
              with, endorsed by, or supported by Metaplex Foundation.
            </p>
          </div>

          {/* Risk Warning */}
          <div className="rounded-lg border border-yellow-500/50 bg-yellow-500/10 p-4">
            <h3 className="font-semibold text-yellow-500 mb-2">
              HIGH RISK WARNING
            </h3>
            <ul className="text-sm space-y-1">
              <li>&#8226; You may lose 100% of any funds you use on this platform</li>
              <li>&#8226; AI agents operate autonomously and unpredictably</li>
              <li>&#8226; Tokens created here are highly speculative and may be worthless</li>
              <li>&#8226; Smart contracts may contain bugs or vulnerabilities</li>
              <li>&#8226; This is NOT financial advice</li>
            </ul>
          </div>

          {/* Acknowledgments */}
          <div className="space-y-4">
            <div className="flex items-start space-x-3">
              <Checkbox
                id="terms"
                checked={acceptedTerms}
                onCheckedChange={(checked) => setAcceptedTerms(checked === true)}
              />
              <Label htmlFor="terms" className="text-sm leading-relaxed cursor-pointer">
                I have read and agree to the{" "}
                <Link href="/terms" className="text-primary underline" target="_blank">
                  Terms of Use
                </Link>{" "}
                and{" "}
                <Link href="/privacy" className="text-primary underline" target="_blank">
                  Privacy Policy
                </Link>
              </Label>
            </div>

            <div className="flex items-start space-x-3">
              <Checkbox
                id="risk"
                checked={acceptedRisk}
                onCheckedChange={(checked) => setAcceptedRisk(checked === true)}
              />
              <Label htmlFor="risk" className="text-sm leading-relaxed cursor-pointer">
                I understand that I may lose all funds I use on this platform and accept
                full responsibility for any losses
              </Label>
            </div>

            <div className="flex items-start space-x-3">
              <Checkbox
                id="experimental"
                checked={acceptedExperimental}
                onCheckedChange={(checked) => setAcceptedExperimental(checked === true)}
              />
              <Label htmlFor="experimental" className="text-sm leading-relaxed cursor-pointer">
                I understand this is an experimental project with no warranty, and I am
                using it at my own risk
              </Label>
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button
            onClick={handleAccept}
            disabled={!canProceed}
            className="w-full sm:w-auto"
          >
            I Understand, Continue
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
