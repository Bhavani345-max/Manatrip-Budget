import "./globals.css";
import Link from "next/link";
import Image from "next/image";
import Navigation from "./navigation";
export const metadata = {
  title: "ManaTrip Budget",
  description: "Plan your trip and keep track of every rupee.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <script
          dangerouslySetInnerHTML={{
            __html: `try{document.documentElement.dataset.theme=localStorage.getItem('mana.theme')||'light'}catch{}`,
          }}
        />
        <header>
          <nav className="wrap flex items-center justify-between py-4">
            <Link
              href="/"
              className="flex items-center gap-2 text-xl tracking-tight font-bold"
            >
              <Image
                src="/icon.svg"
                alt=""
                width={40}
                height={40}
                unoptimized
              />
              ManaTrip{" "}
              <span className="muted font-normal hidden sm:inline">Budget</span>
            </Link>
            <Navigation />
          </nav>
        </header>
        <main className="wrap py-6 sm:py-10">{children}</main>
      </body>
    </html>
  );
}
