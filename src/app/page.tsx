import type { Metadata } from "next";
import { DriveScreen } from "@/components/drive/DriveScreen";

const TITLE = "Cá Vàng học lái · say the rule, watch it drive";
const DESCRIPTION =
  "Say a road rule. A goldfish drives the junction on exactly your words, and a wrong rule ends in a ticket that quotes you, the law and the fine.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  openGraph: { type: "website", siteName: "Cá Vàng học lái", locale: "vi_VN", title: TITLE, description: DESCRIPTION },
  twitter: { card: "summary", title: TITLE, description: DESCRIPTION },
};

export default function Home() {
  return <DriveScreen />;
}
