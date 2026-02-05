"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import ThemeSwitcher from "./themeSwitcher";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";

const WalletMultiButtonDynamic = dynamic(
  async () =>
    (await import("@solana/wallet-adapter-react-ui")).WalletMultiButton,
  { ssr: false }
);

const navLinks = [
  { href: "/", label: "Feed" },
];

const Header = () => {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-50 w-full border-b border-border/50 bg-background/80 backdrop-blur-xl supports-[backdrop-filter]:bg-background/60">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4">
        {/* Logo and nav */}
        <div className="flex items-center gap-6">
          <Link href="/" className="group flex items-center gap-2">
            <Image
              src="/favicon.png"
              alt="Clawnchpad"
              width={36}
              height={36}
              className="rounded-lg"
              priority
            />
            <span className="text-xl font-extrabold tracking-tight">
              <span className="text-primary">Clawnch</span>
              <span className="text-foreground">pad</span>
            </span>
            <Badge variant="outline" className="border-yellow-500/50 text-yellow-500 text-[10px] px-1.5 py-0">
              EXPERIMENTAL
            </Badge>
          </Link>
          <nav className="hidden sm:flex items-center gap-1">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className={cn(
                  "rounded-md px-3 py-2 text-sm font-medium transition-all duration-200",
                  pathname === link.href
                    ? "bg-primary/10 text-primary"
                    : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                )}
              >
                {link.label}
              </Link>
            ))}
          </nav>
        </div>

        {/* Wallet + theme */}
        <div className="flex items-center gap-3">
          <WalletMultiButtonDynamic />
          <ThemeSwitcher />
        </div>
      </div>
    </header>
  );
};

export default Header;
