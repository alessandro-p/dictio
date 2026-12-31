import type { Metadata } from "next";
import { Nunito } from "next/font/google";
import { DatabaseNotice } from "@/components/database-notice";
import { PlaygroundBanner } from "@/components/playground-banner";
import { SinglePress } from "@/components/single-press";
import { ThemeSync } from "@/components/theme-sync";
import { TopBar } from "@/components/top-bar";
import { UndoBar } from "@/components/undo-bar";
import { THEME_SCRIPT } from "@/lib/theme";
import "./globals.css";

const nunito = Nunito({
  variable: "--font-nunito",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "dictio",
  description: "dictio",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${nunito.variable} h-full antialiased md:scroll-pt-16`}
      // The script adds the theme's class before React hydrates.
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="flex min-h-full flex-col">
        <PlaygroundBanner />
        <TopBar />
        {children}
        <UndoBar />
        <DatabaseNotice />
        <ThemeSync />
        <SinglePress />
      </body>
    </html>
  );
}
