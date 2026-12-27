import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { RescueStoreProvider } from "@/lib/store";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "RescueMission — Indore Flood Coordination (Simulated)",
  description:
    "AI-assisted flood rescue coordination dashboard for Indore district, India. Simulated demo data with transparent zone scoring, human-approved dispatch, and live OpenStreetMap view.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${inter.variable} ${jetbrainsMono.variable}`}>
      <body className="font-sans antialiased">
        <RescueStoreProvider>{children}</RescueStoreProvider>
      </body>
    </html>
  );
}
