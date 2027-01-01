import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Footer } from "@/components/layout/Footer";
import Navbar from "@/components/layout/Navbar";
import FloatingNavigation from "@/components/shared/FloatingNavigation";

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
    default: "MathBridge Academy | Learn with Confidence",
    template: "%s | MathBridge Academy",
  },
  description:
    "Online mathematics coaching for Common Entrance, Junior WAEC, WAEC and NECO candidates. Learn with confidence. Excel with excellence.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable}`} data-scroll-behavior="smooth">
      <body className="min-h-screen antialiased">
          {/* Navigation */}
        <Navbar/>
        <div className="min-h-screen">
          <div>

        {children}

          </div>
          <div className="fixed right-0 top-[60%] z-9999 translate-y-[-80%]">
  <FloatingNavigation />
</div>

        </div>
            <Footer />
      </body>
    </html>
  );
}
