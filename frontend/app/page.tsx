"use client";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { readForm, request } from "./api";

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
      router.push("/trips/" + trip.id);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }
  return (
    <section className="panel mx-auto max-w-xl overflow-hidden p-0 sm:p-0">
      <div
        aria-hidden
        className="h-28 bg-[url('/coast.svg')] bg-cover bg-center sm:h-36"
      />
      <div className="p-6 sm:p-9">
        <h1>Create Trip</h1>
        <p className="mt-2 mb-7 text-slate-600">
          Set a budget and track your spending along the way.
        </p>
        <form onSubmit={save}>
          <label>
            Trip name
            <input required name="name" placeholder="e.g. Vizag Getaway" />
          </label>
          <div className="grid gap-5 sm:grid-cols-2">
            <label>
              Start date
              <input
                required
                type="date"
                name="start"
                onChange={(e) => setStart(e.target.value)}
              />
            </label>
            <label>
              End date
              <input required type="date" name="end" min={start} />
            </label>
          </div>
          <label>
            Total budget (₹)
            <input
              required
              inputMode="decimal"
              name="amount"
              placeholder="e.g. 6000"
            />
          </label>
          {error && <p role="alert">{error}</p>}
          <button disabled={busy}>
            {busy ? "Creating…" : "Create trip"}
            <ArrowRight size={18} />
          </button>
        </form>
      </div>
    </section>
  );
}
