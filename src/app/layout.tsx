import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { Analytics } from "@vercel/analytics/react";
import "./globals.css";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "LingoSpark | AI ESL Lesson Planner",
  description: "Instantly generate ready-to-teach ESL lesson plans for full classes or 1-on-1 sessions.",
  icons: {
    icon: "/icon.png?v=2",
    shortcut: "/icon.png?v=2",
    apple: "/icon.png?v=2",
  },
  openGraph: {
    title: "LingoSpark | AI ESL Lesson Planner",
    description: "Instantly generate ready-to-teach ESL lesson plans for full classes or 1-on-1 sessions.",
    siteName: "LingoSpark",
    images: ["/logo.png"],
  },
  twitter: {
    card: "summary_large_image",
    title: "LingoSpark | AI ESL Lesson Planner",
    description: "Instantly generate ready-to-teach ESL lesson plans for full classes or 1-on-1 sessions.",
    images: ["/logo.png"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${inter.className} min-h-screen bg-background antialiased`}>{children}<Analytics /></body>
    </html>
  );
}
