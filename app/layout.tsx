import type { Metadata, Viewport } from "next";
import "@fontsource-variable/martian-mono/wdth.css";
import "@fontsource/atkinson-hyperlegible/400.css";
import "@fontsource/atkinson-hyperlegible/700.css";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://anudeepb.tech"),
  title: "Sort Table",
  description: "For food pantry volunteers: keep, check, toss or ask the lead, with the reason under it.",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#17663B" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
