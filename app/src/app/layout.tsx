import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "67labs",
  description: "AI event-ops command center for hackathons"
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
