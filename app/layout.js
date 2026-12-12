import "./globals.css";
import { Inter } from "next/font/google";
import AppShell from "@/components/AppShell";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

export const metadata = {
  title: "AKSRP Web Dash",
  description: "Arkansas State Roleplay — staff dashboard",
  icons: {
    icon: "/logo.svg",
    apple: "/logo.svg",
  },
  openGraph: {
    title: "AKSRP Web Dash",
    description: "Arkansas State Roleplay — staff dashboard",
    images: ["/logo.svg"],
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className={`${inter.variable} font-sans bg-[#09090b] text-white antialiased`}>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
