import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { MobileNavProvider } from "@/components/providers/MobileNavContext";
import Header from "@/components/Header";
import Sidebar from "@/components/Sidebar";
import Footer from "@/components/Footer";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "iraka.dev",
    template: "%s | iraka.dev",
  },
  description: "Yuki's portfolio - Markup Engineer learning React/Next.js",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="ja"
      className={`${geistSans.variable} ${geistMono.variable} dark h-full antialiased`}
    >
      <body className="bg-background overflow-hidden">
        <MobileNavProvider>
          <div className="grid h-screen max-h-screen grid-rows-[auto_1fr] overflow-hidden">
            <Header />
            <main className="grid h-full grid-rows-[1fr_auto] overflow-x-hidden overflow-y-auto scroll-smooth">
              <div className="mx-auto grid h-full w-full gap-4 sm:max-w-5xl md:grid-cols-[1fr_auto]">
                <div className="bg-card h-full w-full rounded-md shadow-md">
                  <div className="p-7 px-4 sm:px-7">{children}</div>
                </div>
                <Sidebar />
              </div>
              <Footer />
            </main>
          </div>
        </MobileNavProvider>
      </body>
    </html>
  );
}
