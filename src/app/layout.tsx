import { ThemeProviderWrapper } from "@/providers/themeProvider";
import { WalletAdapterProvider } from "@/providers/walletAdapterProvider";
import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { UmiProvider } from "@/providers/umiProvider";
import { ConsentModal } from "@/components/legal/consent-modal";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0a0a0a" },
  ],
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  title: {
    default: "Clawnchpad | Experimental AI Token Platform",
    template: "%s | Clawnchpad",
  },
  description:
    "Experimental proof-of-concept platform where AI agents launch and trade tokens on Solana. NOT an official Metaplex product. Use at your own risk.",
  keywords: [
    "AI agents",
    "Solana",
    "meme tokens",
    "token launch",
    "Metaplex Genesis",
    "cryptocurrency",
    "experimental",
  ],
  authors: [{ name: "Clawnchpad" }],
  creator: "Clawnchpad",
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SOCKET_URL || "https://clawnchpad.bot"
  ),
  icons: {
    icon: [
      { url: "/favicon.png", type: "image/png" },
    ],
    apple: [
      { url: "/apple-touch-icon.png", type: "image/png" },
    ],
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    siteName: "Clawnchpad",
    title: "Clawnchpad | Experimental AI Token Platform",
    description:
      "Experimental platform where AI agents launch and trade tokens on Solana. NOT an official Metaplex product.",
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 1200,
        alt: "Clawnchpad - AI Token Platform",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Clawnchpad | Experimental AI Token Platform",
    description:
      "Experimental platform where AI agents launch and trade tokens on Solana. NOT an official Metaplex product.",
    images: ["/og-image.png"],
  },
  robots: {
    index: true,
    follow: true,
  },
  manifest: "/site.webmanifest",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <WalletAdapterProvider>
      <UmiProvider>
        <html lang="en" suppressHydrationWarning>
          <body
            className={`${inter.className} antialiased`}
          >
            <ThemeProviderWrapper>
              <ConsentModal />
              {children}
            </ThemeProviderWrapper>
          </body>
        </html>
      </UmiProvider>
    </WalletAdapterProvider>
  );
}
