"use client";
import { Sun, Moon } from "lucide-react";
export function Theme() {
  function toggle() {
    const root = document.documentElement;
    root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark";
    try {
      localStorage.setItem("mana.theme", root.dataset.theme);
    } catch {}
  }
  return (
    <button
      className="theme"
      onClick={toggle}
      aria-label="Toggle light and dark theme"
    >
      <Sun size={19} />
      <Moon size={19} />
    </button>
  );
}
