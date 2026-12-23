import "./globals.css";
import Link from "next/link";
import { Plane } from "lucide-react";
export const metadata = { title: "ManaTrip Budget" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <header className="border-b border-teal-950/10 bg-white">
          <div className="mx-auto max-w-5xl px-5 py-4">
            <Link
              href="/"
              className="inline-flex gap-2 items-center text-xl font-bold tracking-tight"
            >
              <span className="rounded-xl bg-teal-800 p-2 text-white">
                <Plane size={22} />
              </span>
              ManaTrip <span className="font-normal text-teal-700">Budget</span>
            </Link>
          </div>
        </header>
        <main className="mx-auto max-w-5xl px-5 py-8 sm:py-14">{children}</main>
      </body>
    </html>
  );
}
