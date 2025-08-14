import "./globals.css";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "FitTrack Pro",
  description: "DB + 20kg Bar • PWA",
  appleWebApp: { capable: true, title: "FitTrack Pro" }
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body className="bg-neutral-950 text-neutral-100">{children}</body>
    </html>
  );
}
