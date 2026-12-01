import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "BloxBridge Studio — Lisensi Asset Roblox & Saweria Bridge",
  description:
    "Dashboard manajemen lisensi asset Roblox dan penghubung notifikasi donasi Saweria real-time ke dalam map Roblox.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" className="dark">
      <body className="min-h-screen antialiased selection:bg-indigo-500/30 selection:text-indigo-200">
        {children}
      </body>
    </html>
  );
}
