import type { Metadata, Viewport } from "next";
import { Be_Vietnam_Pro, Patrick_Hand } from "next/font/google";
import { BRAND } from "@/lib/brand";
import "./globals.css";
import "./styles/home.css";
import "./styles/make.css";
import "./styles/board.css";
import "./styles/room.css";

// Two typefaces only. Both carry the full set of Vietnamese diacritics.
const ui = Be_Vietnam_Pro({
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-ui",
  display: "swap",
});
const hand = Patrick_Hand({
  subsets: ["latin", "vietnamese"],
  weight: "400",
  variable: "--font-hand",
  display: "swap",
});

export const metadata: Metadata = {
  title: `${BRAND.name}: ${BRAND.tagline.en}`,
  description: BRAND.tagline.en,
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#1d3b34",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi" className={`${ui.variable} ${hand.variable}`}>
      <body>{children}</body>
    </html>
  );
}
