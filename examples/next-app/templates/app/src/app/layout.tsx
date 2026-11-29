import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "{{ inputs.name }}",
  description: "{{ inputs.name }} — part of {{ config.name }}",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="font-sans min-h-screen">{children}</body>
    </html>
  );
}
