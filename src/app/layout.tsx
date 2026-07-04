import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { Analytics } from "@vercel/analytics/react";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages } from "next-intl/server";
import "./globals.css";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  // Replace GOOGLE_VERIFICATION_CODE with the code from Google Search Console
  // (Property → Settings → Ownership verification → HTML tag → content="...")
  verification: { google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION },
  title: "LingoSpark — AI ESL Lesson Planner for Teachers",
  description: "Generate a complete ESL lesson plan in seconds. Vocabulary, ice breakers, discussion questions, and role play — structured and ready to teach. Free, no sign-up required.",
  keywords: "ESL lesson plan generator, English lesson planner, discussion questions ESL, step-based lesson plan, AI English teacher tool, ESL materials generator, conversation class planner",
  authors: [{ name: "LingoSpark" }],
  creator: "LingoSpark",
  metadataBase: new URL("https://www.lingospark.us"),
  alternates: { canonical: "/" },
  openGraph: {
    title: "LingoSpark — AI ESL Lesson Planner",
    description: "Turn any topic into a classroom-ready ESL lesson in seconds. Free to use.",
    siteName: "LingoSpark",
    type: "website",
    locale: "en_US",
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: "LingoSpark — AI ESL Lesson Planner",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "LingoSpark — AI ESL Lesson Planner",
    description: "Turn any topic into a classroom-ready ESL lesson in seconds. Free to use.",
    images: ["/og-image.png"],
  },
  icons: {
    icon: "/icon",
    shortcut: "/icon",
    apple: "/icon",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, "max-image-preview": "large" },
  },
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  const messages = await getMessages();

  return (
    <html lang={locale}>
      <head>

        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "WebApplication",
              name: "LingoSpark",
              description: "AI-powered ESL lesson plan generator for teachers",
              url: "https://www.lingospark.us",
              applicationCategory: "EducationalApplication",
              operatingSystem: "Web",
              offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
            }),
          }}
        />
      </head>
      <body className={`${inter.className} min-h-screen bg-background antialiased`}>
        <NextIntlClientProvider messages={messages}>
          {children}
        </NextIntlClientProvider>
        <Analytics />
      </body>
    </html>
  );
}
