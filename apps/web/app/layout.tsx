import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = { title: "AXIS | Financial Infrastructure", description: "Global financial intelligence and payment operations." };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
