"use client";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, MapPin, Wallet, PlaneTakeoff } from "lucide-react";
import { request, readForm } from "./api";
import { Library, remember } from "./library";

export default function CreateTrip() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [start, setStart] = useState("");
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const { data, name, paise } = readForm(event.currentTarget);
      const trip = await request("", {
        name,
        start_date: data.get("start"),
        end_date: data.get("end"),
        budget_paise: paise,
      });
      remember(trip);
      router.push("/trips/" + trip.id);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }
  return (
    <>
      <section className="hero">
        <div className="poster">
          <p className="eyebrow">
            <PlaneTakeoff size={17} /> Trip planner
          </p>
          <h1>Where to next?</h1>
          <p className="max-w-sm mt-3">
            Set your budget, log expenses and see what’s left for the rest of
            your trip.
          </p>
        </div>
        <div className="p-6 sm:p-9 lg:p-11">
          <h2 className="mb-6 text-2xl">Create trip</h2>
          <form onSubmit={save}>
            <label>
              Trip name
              <span className="field">
                <MapPin size={18} />
                <input required name="name" placeholder="e.g. Vizag Getaway" />
              </span>
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label>
                Start date
                <input
                  type="date"
                  name="start"
                  required
                  onChange={(e) => setStart(e.target.value)}
                />
              </label>
              <label>
                End date
                <input type="date" name="end" min={start} required />
              </label>
            </div>
            <label>
              Total budget (₹)
              <span className="field">
                <Wallet size={18} />
                <input
                  name="amount"
                  required
                  inputMode="decimal"
                  placeholder="e.g. 6000"
                />
              </span>
            </label>
            <p className="text-sm muted">
              Travelling together? Add members and track who paid after creating
              your private trip.
            </p>
            {error && <p role="alert">{error}</p>}
            <button disabled={busy}>
              {busy ? "Creating…" : "Create trip"}
              <ArrowRight size={18} />
            </button>
          </form>
        </div>
      </section>
      <Library />
    </>
  );
}
