"use client";
import { useState, type FormEvent } from "react";
import {
  ArrowRight,
  Mail,
  KeyRound,
  Eye,
  EyeOff,
  BusFront,
} from "lucide-react";
export default function LoginForm({ destination }: { destination: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [visible, setVisible] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: data.get("email"),
          password: data.get("password"),
        }),
      });
      if (response.ok) {
        window.location.replace(destination);
        return;
      }
      setError(
        response.status === 429
          ? "Too many attempts. Try again in a minute."
          : response.status === 401
            ? "Incorrect email or password."
            : "Sign-in is unavailable. Please try again.",
      );
    } catch {
      setError("Check your connection and try again.");
    }
    setBusy(false);
  }
  return (
    <section className="hero login">
      <div className="poster">
        <p className="eyebrow">
          <BusFront size={17} />
          ManaTrip Budget
        </p>
        <h1>Welcome back</h1>
        <p className="mt-3">Your next trip starts here.</p>
      </div>
      <div className="p-6 sm:p-10 lg:p-12 self-center">
        <h2 className="text-3xl mb-2">Sign in</h2>
        <p className="muted mb-7">Plan a trip or pick up where you left off.</p>
        <form onSubmit={submit}>
          <label>
            Email address
            <span className="field">
              <Mail size={18} />
              <input
                required
                type="email"
                name="email"
                autoComplete="username"
                maxLength={254}
                placeholder="you@example.com"
              />
            </span>
          </label>
          <div className="relative">
            <label>
              Password
              <span className="field">
                <KeyRound size={18} />
                <input
                  required
                  type={visible ? "text" : "password"}
                  name="password"
                  autoComplete="current-password"
                  maxLength={256}
                  placeholder="Enter your password"
                  className="pr-12"
                />
              </span>
            </label>
            <button
              type="button"
              className="reveal"
              onClick={() => setVisible(!visible)}
              aria-label={visible ? "Hide password" : "Show password"}
            >
              {visible ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
          {error && <p role="alert">{error}</p>}
          <button disabled={busy}>
            {busy ? "Signing in…" : "Sign in"}
            <ArrowRight size={18} />
          </button>
        </form>
      </div>
    </section>
  );
}
