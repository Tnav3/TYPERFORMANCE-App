import { Suspense } from "react";
import { AppFeedback } from "@/components/AppFeedback";
import { ViewAsBanner } from "@/components/ViewAsBanner";
import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "TYPERFORMANCE",
  description:
    "Training load, testing and strength tools for TYPERFORMANCE athletes",
  applicationName: "TYPERFORMANCE",
  appleWebApp: {
    capable: true,
    title: "TYPERFORMANCE",
    statusBarStyle: "black-translucent",
  },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: "#0b0b0c",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en-AU">
      <body className="antialiased">
        <Suspense fallback={null}>
          <AppFeedback />
        </Suspense>
        <ViewAsBanner />
        {children}
      </body>
    </html>
  );
}
