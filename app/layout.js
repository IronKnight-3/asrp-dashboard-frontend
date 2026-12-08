import "./globals.css";
import AppShell from "@/components/AppShell";

export const metadata = {
  title: "ASRP Dashboard",
  description: "Arkansas State Roleplay",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="bg-[#0f0f0f] text-white">
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}