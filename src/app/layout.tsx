import type { Metadata } from "next";
import { Barlow, Barlow_Condensed, Noto_Sans_Devanagari } from "next/font/google";
import "./globals.css";
import { RescueStoreProvider } from "@/lib/store";
import { AppShell } from "@/components/AppShell";

const barlow = Barlow({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-barlow",
  display: "swap",
});

const barlowCondensed = Barlow_Condensed({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-barlow-condensed",
  display: "swap",
});

const notoDevanagari = Noto_Sans_Devanagari({
  subsets: ["devanagari"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-noto-devanagari",
  display: "swap",
});

export const metadata: Metadata = {
  title: "RescueMission — Indore district flood duty board (Simulated)",
  description:
    "Survey map and duty board for simulated flood rescue coordination in Indore district, India.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${barlow.variable} ${barlowCondensed.variable} ${notoDevanagari.variable}`}
    >
      <body className="bg-canvas font-sans text-ink antialiased">
        <RescueStoreProvider>
          <AppShell>{children}</AppShell>
        </RescueStoreProvider>
      </body>
    </html>
  );
}
