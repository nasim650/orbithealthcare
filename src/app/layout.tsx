import type { Metadata } from "next";
import "./globals.css";
import { Toaster } from "@/components/ui/sonner";
import { Providers } from "@/components/Providers";

import { orbit } from "@/lib/orbit";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || process.env.APP_URL || "http://localhost:3000"),
  title: orbit.title,
  description: orbit.description,
  keywords: ["Orbit Healthcare", "laboratory equipment", "analyzers", "reagents", "Rangpur", "Bangladesh"],
  authors: [{ name: orbit.name }],
  icons: { icon: "/favicon.png", apple: "/apple-touch-icon.png" },
  openGraph: {
    title: orbit.title, description: orbit.description, siteName: orbit.name, type: "website",
    images: [{ url: orbit.cover, width: 1600, height: 600, alt: orbit.name }],
  },
  twitter: { card: "summary_large_image", title: orbit.title, description: orbit.description, images: [orbit.cover] },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`font-sans antialiased bg-background text-foreground`}
      >
        <Providers>{children}</Providers>
        <Toaster 
          position="top-right" 
          richColors={true}
          closeButton={true}
          duration={3500}
          expand={true}
        />
      </body>
    </html>
  );
}
