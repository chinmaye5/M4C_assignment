import "./globals.css";
import Link from "next/link";
import type { ReactNode } from "react";

export const metadata = { title: "PBL Program Intelligence", description: "Monthly PBL program review and grant reporting" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <header className="top">
          <strong className="brand">PBL Program Intelligence</strong>
          <nav>
            <Link href="/">Program review</Link>
            <Link href="/grants">Grant reports</Link>
          </nav>
        </header>
        <main>{children}</main>
      </body>
    </html>
  );
}
