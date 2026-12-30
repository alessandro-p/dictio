import type { Metadata } from "next";
import { Nunito } from "next/font/google";
import { DatabaseNotice } from "@/components/database-notice";
import { PlaygroundBanner } from "@/components/playground-banner";
import { UndoBar } from "@/components/undo-bar";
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
    <html lang="en" className={`${nunito.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <PlaygroundBanner />
        {children}
        <UndoBar />
        <DatabaseNotice />
      </body>
    </html>
  );
}
