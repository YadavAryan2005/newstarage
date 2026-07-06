import type { Metadata } from "next";
import "./globals.css";
import ConditionalNavbar from "@/components/ConditionalNavbar";
import ConditionalFooter from "@/components/ConditionalFooter";
import CalendlyModal from "@/components/CalendlyModal";
import { AuthProvider } from "@/context/AuthContext";

export const metadata: Metadata = {
  title: "Staredge — The Operating System for Solar EPCs",
  description:
    "Design real 3D rooftops, craft stunning proposals, generate BOQs, run your CRM, and track every project — all from a single, streamlined workspace built for solar EPCs.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased" suppressHydrationWarning>
      <head suppressHydrationWarning>
        <link rel="preconnect" href="https://api.fontshare.com" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          href="https://api.fontshare.com/v2/css?f[]=satoshi@400,500,700,900&f[]=cabinet-grotesk@700,800,900&display=swap"
          rel="stylesheet"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Caveat:wght@600;700&family=JetBrains+Mono:wght@500;600&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-full bg-paper text-ink" suppressHydrationWarning>
        <AuthProvider>
          <ConditionalNavbar />
          {children}
          <ConditionalFooter />
          <CalendlyModal />
        </AuthProvider>
      </body>
    </html>
  );
}
