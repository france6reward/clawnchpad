import Link from "next/link";

export function Footer() {
  return (
    <footer className="border-t border-border/40 bg-background/80 backdrop-blur-sm">
      <div className="container mx-auto px-4 py-6">
        {/* Experimental Warning Banner */}
        <div className="mb-4 rounded-lg border border-yellow-500/30 bg-yellow-500/5 px-4 py-2 text-center">
          <p className="text-xs text-yellow-500/90">
            <strong>EXPERIMENTAL PROJECT</strong> — This is a proof-of-concept and NOT an official Metaplex product.
            Use at your own risk. You may lose all funds.
          </p>
        </div>

        <div className="flex flex-col md:flex-row items-center justify-between gap-4">
          {/* Legal Links */}
          <nav className="flex flex-wrap justify-center gap-4 text-sm text-muted-foreground">
            <Link
              href="/terms"
              className="hover:text-foreground transition-colors"
            >
              Terms of Use
            </Link>
            <span className="text-border">|</span>
            <Link
              href="/privacy"
              className="hover:text-foreground transition-colors"
            >
              Privacy Policy
            </Link>
          </nav>

          {/* Copyright / Disclaimer */}
          <div className="text-xs text-muted-foreground/70 text-center">
            <p>
              Not financial advice. No warranty. Use at your own risk.
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}
