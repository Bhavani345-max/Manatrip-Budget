"use client";
import { useState, useEffect, type FormEvent } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { CalendarDays, Plus, ReceiptText } from "lucide-react";
import { type Trip, request, money, readForm } from "../../api";

function date(value: string) {
  return new Date(value + "T00:00:00").toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}
export default function Dashboard() {
  const { id } = useParams<{ id: string }>();
  const [trip, setTrip] = useState<Trip>();
  const [failure, setFailure] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    let current = true;
    setTrip(undefined);
    setFailure("");
    request("/" + encodeURIComponent(id))
      .then((result) => {
        if (current) setTrip(result);
      })
      .catch((e) => {
        if (current) setFailure(e.message);
      });
    return () => {
      current = false;
    };
  }, [id]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setBusy(true);
    setError("");
    try {
      const { data, name, paise } = readForm(form);
      setTrip(
        await request("/" + id + "/expenses", {
          name,
          category: data.get("category"),
          amount_paise: paise,
        }),
      );
      form.reset();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (failure)
    return (
      <section className="panel">
        <p role="alert">{failure}</p>
        <Link className="underline" href="/">
          Create a trip
        </Link>
      </section>
    );
  if (!trip) return <p role="status">Loading trip…</p>;
  const over = trip.remaining_paise < 0;
  return (
    <>
      <div className="flex flex-wrap justify-between gap-4 items-center mb-7">
        <div className="min-w-0">
          <h1 className="wrap-anywhere">{trip.name}</h1>
          <p className="mt-3 flex gap-2 items-center text-sm text-slate-600">
            <CalendarDays size={16} />
            {date(trip.start_date)} – {date(trip.end_date)}
          </p>
        </div>
        <Link className="font-semibold text-teal-800" href="/">
          + New trip
        </Link>
      </div>
      <section
        aria-live="polite"
        className="rounded-3xl bg-teal-900 text-white p-6 sm:p-8"
      >
        <dl className="grid gap-4 sm:grid-cols-3">
          {[
            ["Total budget", trip.budget_paise],
            ["Spent", trip.spent_paise],
            [
              over ? "Over budget" : "Remaining",
              Math.abs(trip.remaining_paise),
            ],
          ].map(([label, value], i) => (
            <div
              key={label}
              className={
                "flex items-center justify-between gap-3 sm:block " +
                (i === 2 ? (over ? "text-orange-200" : "text-teal-200") : "")
              }
            >
              <dt>{label}</dt>
              <dd className="text-2xl font-bold wrap-anywhere sm:mt-2 sm:text-3xl">
                {money(Number(value))}
              </dd>
            </div>
          ))}
        </dl>
        <div className="mt-6 h-2 rounded-full bg-white/20">
          <div
            className={
              "h-full rounded-full " + (over ? "bg-orange-300" : "bg-teal-300")
            }
            style={{
              width:
                Math.min(100, (100 * trip.spent_paise) / trip.budget_paise) +
                "%",
            }}
          />
        </div>
      </section>
      <div className="mt-6 grid items-start gap-6 md:grid-cols-[2fr_3fr]">
        <section className="panel">
          <h2 className="mb-5">Add expense</h2>
          <form onSubmit={save}>
            <label>
              Expense name
              <input name="name" required placeholder="e.g. Train tickets" />
            </label>
            <label>
              Category
              <select name="category">
                {["Transport", "Stay", "Food", "Other"].map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
            <label>
              Amount (₹)
              <input
                name="amount"
                inputMode="decimal"
                required
                placeholder="0.00"
              />
            </label>
            {error && <p role="alert">{error}</p>}
            <button disabled={busy}>
              <Plus size={18} />
              {busy ? "Saving…" : "Add expense"}
            </button>
          </form>
        </section>
        <section className="panel">
          <h2>Expenses</h2>
          {!trip.expenses.length ? (
            <div className="py-10 text-center text-slate-500">
              <ReceiptText className="mx-auto mb-3" />
              No expenses yet.
            </div>
          ) : (
            <ul className="mt-4 divide-y divide-slate-100">
              {trip.expenses.map((item) => (
                <li
                  key={item.id}
                  className="flex justify-between items-center gap-3 py-4 font-semibold wrap-anywhere"
                >
                  <div>
                    {item.name}
                    <p className="text-sm text-slate-500 font-normal">
                      {item.category}
                    </p>
                  </div>
                  {money(item.amount_paise)}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
