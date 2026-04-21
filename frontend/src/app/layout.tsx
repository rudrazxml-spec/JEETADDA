import type { Metadata } from "next";
import { Bebas_Neue, Manrope } from "next/font/google";
import "./globals.css";
import { Header } from "@/components/layout/Header";
import { BonusTicker } from "@/components/layout/BonusTicker";
import { Footer } from "@/components/layout/Footer";
import { AuthStateSync } from "@/components/auth/AuthStateSync";

const manrope = Manrope({
  subsets: ["latin"],
  variable: "--font-manrope",
});

const bebasNeue = Bebas_Neue({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-bebas-neue",
});

export const metadata: Metadata = {
  title: "JeetAdda | Sports & Betting Hub",
  description: "JeetAdda brings sports action, match banners, and your betting dashboard into one place.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${manrope.variable} ${bebasNeue.variable} dark`}
      suppressHydrationWarning
    >
      <body className="min-h-screen antialiased font-sans" suppressHydrationWarning>
        <AuthStateSync />
        <Header />
        <BonusTicker />
        <main className="min-h-[calc(100vh-7rem)]">{children}</main>
        <Footer />
      </body>
    </html>
  );
}
