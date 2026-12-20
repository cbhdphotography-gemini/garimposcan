import type { Metadata, Viewport } from "next";
import { PwaRegistrar } from "@/components/PwaRegistrar";
import "./globals.css";

export const metadata: Metadata = {
  title: "GarimpoScan",
  description:
    "Assistente móvel de revenda em Cabo Verde — varrimento ao vivo, inspeção detalhada e cálculo de lucro em CVE.",
  manifest: "/manifest.json",
  applicationName: "GarimpoScan",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "GarimpoScan",
  },
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
    ],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  themeColor: "#09090b",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt">
      <body className="min-h-[100dvh] bg-zinc-950 text-zinc-50 antialiased">
        <PwaRegistrar />
        {children}
      </body>
    </html>
  );
}
