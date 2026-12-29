import type { Metadata } from "next";
import "./globals.css";
import { AuthProvider } from "@/components/AuthProvider";

export const metadata: Metadata = {
  title: "Python Engineer Academy — Zero to Production Data Engineer",
  description:
    "Gamified, interactive Python & Data Engineering mastery platform with real browser Python WASM execution, 9 Worlds curriculum, Interview Arena, Data Labs, and AI Mentor.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body className="antialiased selection:bg-cyan-500/30 selection:text-cyan-100">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
