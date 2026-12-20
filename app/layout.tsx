import type { Metadata } from "next";
import { Mukta } from "next/font/google";
import "./globals.css";

const mukta = Mukta({ variable: "--font-mukta", subsets: ["latin"], weight: ["400", "600", "700"] });

export const metadata: Metadata = {
  title: "SahiDaam: Sell where you take home more",
  description: "Find the mandi that leaves you with the most money after transport.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${mukta.variable} antialiased`}
    >
      <body className="font-sans">{children}</body>
    </html>
  );
}
