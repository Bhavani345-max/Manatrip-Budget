"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut, Map } from "lucide-react";
import { Theme } from "./theme";
import { useEffect, useState } from "react";

export default function Navigation() {
  const login = usePathname() === "/login";
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const refresh = (event: PageTransitionEvent) => {
      if (event.persisted) window.location.reload();
    };
    window.addEventListener("pageshow", refresh);
    return () => window.removeEventListener("pageshow", refresh);
  }, []);
  async function logout() {
    setBusy(true);
    const result = await fetch("/api/auth/logout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{}",
    }).catch(() => null);
    if (result?.ok) {
      window.location.replace("/login");
      return;
    }
    setBusy(false);
    window.alert("Couldn't sign out. Please try again.");
  }
  return (
    <div className="flex gap-2 sm:gap-5 items-center">
      {!login && (
        <Link href="/#trips" className="action" aria-label="My trips">
          <Map size={18} />
          <span className="hidden sm:inline">My trips</span>
        </Link>
      )}
      <Theme />
      {!login && (
        <button
          type="button"
          className="plain"
          aria-label="Sign out"
          disabled={busy}
          onClick={logout}
        >
          <LogOut size={18} />
          <span className="hidden sm:inline">Sign out</span>
        </button>
      )}
    </div>
  );
}
