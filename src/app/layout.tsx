import type { Metadata } from "next";
import { Anek_Devanagari, Anek_Latin, Hind } from "next/font/google";
import "./globals.css";
import { RescueStoreProvider } from "@/lib/store";
import { AppShell } from "@/components/AppShell";

const anekLatin = Anek_Latin({
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
  variable: "--font-anek-latin",
  display: "swap",
});

const anekDevanagari = Anek_Devanagari({
  subsets: ["devanagari"],
  weight: ["500", "600", "700"],
  variable: "--font-anek-devanagari",
  display: "swap",
});

const hind = Hind({
  subsets: ["latin", "devanagari"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-hind",
  display: "swap",
});

export const metadata: Metadata = {
  title: "RescueMission — District Rescue Coordination (Simulated)",
  description:
    "Indore district emergency rescue coordination — report, verify, route, and rescue with clear priorities and officer-approved dispatch.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${anekLatin.variable} ${anekDevanagari.variable} ${hind.variable}`}
    >
      <body className="bg-canvas font-sans text-ink antialiased">
        <RescueStoreProvider>
          <AppShell>{children}</AppShell>
        </RescueStoreProvider>
      </body>
    </html>
  );
}
