import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "FindIt AI | Search and compare",
  description: "Find products, compare offers, and save price targets with FindIt AI.",
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
