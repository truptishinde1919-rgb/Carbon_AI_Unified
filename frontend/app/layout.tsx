import "./globals.css"; import type { Metadata } from "next"; import Sidebar from "@/components/dashboard/Sidebar";
export const metadata: Metadata = { title: "CARBON-AI — From Waste to Carbon to Energy", description: "Agricultural waste to carbon and electrical energy storage." };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (<html lang="en"><body><Sidebar /><main className="min-h-screen px-4 pb-16 pt-16 lg:ml-64 lg:px-8 lg:pt-8"><div className="mx-auto max-w-6xl">{children}</div></main></body></html>);
}
