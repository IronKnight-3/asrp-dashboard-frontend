import "./globals.css";
import { Inter } from "next/font/google";
import AppShell from "@/components/AppShell";
import ApiStatusGate from "@/components/ApiStatusGate";
import ServiceWorkerRegister from "@/components/ServiceWorkerRegister";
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
        <ApiStatusGate>
          <AppShell>{children}</AppShell>
        </ApiStatusGate>
        <SeasonalEffects />
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
