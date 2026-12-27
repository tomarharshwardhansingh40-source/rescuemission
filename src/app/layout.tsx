import type { Metadata } from "next";
import { IBM_Plex_Sans, IBM_Plex_Sans_Devanagari } from "next/font/google";
import "./globals.css";
import { RescueStoreProvider } from "@/lib/store";
import { AppShell } from "@/components/AppShell";

const ibmPlexSans = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-ibm-plex-sans",
  display: "swap",
});

const ibmPlexDevanagari = IBM_Plex_Sans_Devanagari({
  subsets: ["devanagari"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-ibm-plex-devanagari",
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
      className={`${ibmPlexSans.variable} ${ibmPlexDevanagari.variable}`}
    >
      <body className="bg-canvas font-sans text-ink antialiased">
        <RescueStoreProvider>
          <AppShell>{children}</AppShell>
        </RescueStoreProvider>
      </body>
    </html>
  );
}
