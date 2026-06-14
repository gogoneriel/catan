import type { Metadata } from "next";
import "@/styles/globals.css";
import { Toaster } from "@/components/providers/Toaster";

export const metadata: Metadata = {
  title: "Libertalia",
  description: "Trade. Build. Liberate. — A Catan-style board game",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-navy text-foreground antialiased">
        {children}
        <Toaster />
      </body>
    </html>
  );
}
