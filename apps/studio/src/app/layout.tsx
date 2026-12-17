import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Subtensor Studio — Bittensor Localnet & Testnet Debugger",
  description:
    "Developer workbench and TypeScript SDK for inspecting Bittensor subnets, metagraphs, validator weight matrices, hyperparameters, and runtime errors.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-zinc-950 text-zinc-100 antialiased">
        {children}
      </body>
    </html>
  );
}
