import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Long-Tail Breakout Radar · Solana × CoinGecko API",
  description:
    "Live breakout intelligence for Solana's long tail: micro-cap DEX pools scored 0-100 on velocity, buyer flow, momentum and liquidity health. Powered by CoinGecko Onchain API.",
  openGraph: {
    title: "Long-Tail Breakout Radar",
    description: "Live Solana micro-cap breakout scanner powered by CoinGecko Onchain API.",
    type: "website",
  },
  twitter: { card: "summary_large_image", title: "Long-Tail Breakout Radar" },
};

export const viewport: Viewport = { themeColor: "#07090d", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen font-sans antialiased">{children}</body>
    </html>
  );
}
