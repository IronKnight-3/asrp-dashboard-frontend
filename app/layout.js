import "./globals.css";
import { Inter } from "next/font/google";
import AppShell from "@/components/AppShell";
import ServiceWorkerRegister from "@/components/ServiceWorkerRegister";
import SeasonalMusic from "@/components/SeasonalMusic";
import SeasonalEffects from "@/components/SeasonalEffects";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

export const metadata = {
  title: "AKSRP Web Dash",
  description: "Arkansas State Roleplay - staff dashboard",
  icons: {
    icon: "/logo.svg",
    apple: "/icons/apple-touch-icon.png",
  },
  appleWebApp: {
    capable: true,
    title: "AKSRP",
    statusBarStyle: "black-translucent",
  },
  openGraph: {
    title: "AKSRP Web Dash",
    description: "Arkansas State Roleplay - staff dashboard",
    images: ["/logo.svg"],
  },
};

export const viewport = {
  themeColor: "#09090b",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className={`${inter.variable} font-sans bg-[#09090b] text-white antialiased`}>
        <AppShell>{children}</AppShell>
        <SeasonalEffects />
        <SeasonalMusic />
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
