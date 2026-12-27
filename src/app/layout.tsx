import type { Metadata, Viewport } from "next";
import { Be_Vietnam_Pro, Patrick_Hand } from "next/font/google";
import { BRAND } from "@/lib/brand";
import "./globals.css";
import "./styles/home.css";
import "./styles/make.css";
import "./styles/board.css";
import "./styles/room.css";
import "./styles/junction.css";
import "./styles/drive.css";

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

// The browser tab, and the card a chat app draws for a link before anyone opens it.
const TITLE = `${BRAND.name}: the AI is the pupil`;
const DESCRIPTION =
  "A child of 9 to 12 teaches today's lesson to a goldfish that knows nothing, and the goldfish sits the quiz with only what it was told.";
// public/og.png, drawn by pitch/render-og.mjs.
const PICTURE = {
  url: "/og.png",
  width: 1200,
  height: 630,
  alt: "In this classroom, the AI is the pupil. A goldfish beside its marked paper: 3/6, and one answer wrong, “Because you said: clouds are smoke”.",
};

export const metadata: Metadata = {
  // A link preview needs the picture's whole address.
  metadataBase: new URL("https://ca-vang.vercel.app"),
  title: TITLE,
  description: DESCRIPTION,
  openGraph: {
    type: "website",
    siteName: BRAND.name,
    locale: "en_US",
    title: TITLE,
    description: DESCRIPTION,
    images: [PICTURE],
  },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION, images: [PICTURE] },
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
