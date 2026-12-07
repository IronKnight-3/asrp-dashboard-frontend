import "./globals.css";
import Sidebar from "@/components/Sidebar";
import Providers from "@/components/SessionProvider";

export const metadata = {
  title: "ASRP Dashboard",
  description: "Arkansas State Roleplay Dashboard",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="bg-[#0f0f0f] text-white flex min-h-screen">
        <Providers>
          <Sidebar />
          <main className="flex-1 ml-64 p-8">
            {children}
          </main>
        </Providers>
      </body>
    </html>
  );
}