import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "AXIS | Financial Infrastructure",
  description: "Secure financial operations workspace with simulated payment workflows.",
  robots: { index: false, follow: false },
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}