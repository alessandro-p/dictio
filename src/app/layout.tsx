import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { DatabaseNotice } from "@/components/database-notice";
import { PlaygroundBanner } from "@/components/playground-banner";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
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
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        <PlaygroundBanner />
        {children}
        <DatabaseNotice />
      </body>
    </html>
  );
}
