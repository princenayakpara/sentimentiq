import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { ThemeProvider } from "next-themes";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "SentimentIQ — AI Customer Feedback Analyzer",
    template: "%s · SentimentIQ",
  },
  description:
    "Turn customer feedback into evidence-based decisions with AI sentiment analysis, topic discovery, summaries, and business insights.",
  applicationName: "SentimentIQ",
  keywords: [
    "customer feedback",
    "sentiment analysis",
    "AI analytics",
    "voice of customer",
    "SaaS dashboard",
  ],
  authors: [{ name: "SentimentIQ" }],
  openGraph: {
    title: "SentimentIQ — AI Customer Feedback Analyzer",
    description:
      "Understand sentiment, recurring problems, and customer needs from every feedback channel.",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#0b1020",
  colorScheme: "dark",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className="dark h-full antialiased"
    >
      <body className="min-h-full bg-background text-foreground">
        <ThemeProvider
          attribute="class"
          defaultTheme="dark"
          forcedTheme="dark"
          enableSystem={false}
          disableTransitionOnChange
        >
          <TooltipProvider delay={200}>
            <Suspense
              fallback={
                <main className="min-h-screen bg-background" aria-busy="true" />
              }
            >
              {children}
            </Suspense>
            <Toaster position="bottom-right" theme="dark" richColors closeButton />
          </TooltipProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
