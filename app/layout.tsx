import type { Metadata, Viewport } from "next";
import { IBM_Plex_Mono, IBM_Plex_Sans, Instrument_Serif } from "next/font/google";
import "./globals.css";

const sans = IBM_Plex_Sans({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-plex-sans", display: "swap" });
const mono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-plex-mono", display: "swap" });
const serif = Instrument_Serif({ subsets: ["latin"], weight: ["400"], style: ["normal", "italic"], variable: "--font-display", display: "swap" });

export const metadata: Metadata = {
  title: "Long-Tail Breakout Radar — Solana micro-cap breakout desk",
  description:
    "A live research desk for Solana's long tail: every trending, new and top DEX pool ranked 0–100 on volume velocity, buyer flow, momentum and liquidity health. Data from the CoinGecko / GeckoTerminal onchain API.",
  openGraph: {
    title: "Long-Tail Breakout Radar",
    description: "Live Solana micro-cap breakout leaderboard. Data: CoinGecko / GeckoTerminal onchain API.",
    type: "website",
  },
  twitter: { card: "summary_large_image", title: "Long-Tail Breakout Radar", creator: "@Nova_lyn90" },
};

export const viewport: Viewport = { themeColor: "#f4f2ec", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable} ${serif.variable}`}>
      <body className="min-h-screen font-sans antialiased">{children}</body>
    </html>
  );
}
