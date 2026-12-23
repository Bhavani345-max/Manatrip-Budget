"use client";
import { useState, useEffect, type FormEvent } from "react";
import { useParams } from "next/navigation";
import { Group, Unlock } from "../../group";
import Link from "next/link";
import {
  ArrowLeft,
  CalendarDays,
  Plus,
  ReceiptText,
  TrainFront,
  BedDouble,
  Utensils,
  ShoppingBag,
  CheckCircle2,
} from "lucide-react";
import { type Trip, request, money, readForm } from "../../api";
import { date, remember } from "../../library";

const categories = {
  Transport: { Icon: TrainFront, color: "#29b3a3" },
  Stay: { Icon: BedDouble, color: "#9584e4" },
  Food: { Icon: Utensils, color: "#f39a50" },
  Other: { Icon: ShoppingBag, color: "#6498de" },
};
type Category = keyof typeof categories;

function Breakdown({ trip }: { trip: Trip }) {
  const groups = Object.entries(categories)
    .map(([name, style]) => ({
      name,
      ...style,
      total: trip.expenses
        .filter((e) => e.category === name)
        .reduce((sum, e) => sum + e.amount_paise, 0),
    }))
    .filter((g) => g.total);
  return (
    <section className="panel">
      <h2>Spending by category</h2>
      <div className="flex overflow-hidden rounded-full h-3 my-5" aria-hidden>
        {groups.map((g) => (
          <div
            key={g.name}
            style={{
              width: (100 * g.total) / trip.spent_paise + "%",
              background: g.color,
            }}
          />
        ))}
      </div>
      <div className="grid gap-3">
        {groups.map(({ name, total, color, Icon }) => (
          <div className="flex items-center gap-3 text-sm" key={name}>
            <Icon size={18} color={color} />
            {name}
            <span className="muted">
              {Math.round((100 * total) / trip.spent_paise)}%
            </span>
            <strong className="ml-auto">{money(total)}</strong>
          </div>
        ))}
      </div>
    </section>
  );
}

export default function Dashboard() {
  const { id } = useParams<{ id: string }>();
  const [trip, setTrip] = useState<Trip>();
  const [failure, setFailure] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  function update(result: Trip) {
    setTrip(result);
    setFailure("");
    remember(result);
  }
  useEffect(() => {
    let current = true;
    setTrip(undefined);
    setFailure("");
    request("/" + encodeURIComponent(id))
      .then((result) => {
        if (current) {
          setTrip(result);
          remember(result);
        }
      })
      .catch((e) => {
        if (current) setFailure(e.message);
      });
    return () => {
      current = false;
    };
  }, [id]);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 3500);
    return () => clearTimeout(timer);
  }, [notice]);
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const { data, name, paise } = readForm(form);
      const result = await request("/" + id + "/expenses", {
        name,
        category: data.get("category"),
        member_id: Number(data.get("payer")) || null,
        spent_on: data.get("when"),
        amount_paise: paise,
      });
      setTrip(result);
      remember(result);
      form.reset();
      setNotice(money(paise) + " expense saved");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  if (failure.includes("private")) return <Unlock id={id} onOpen={update} />;
  if (failure)
    return (
      <section className="panel">
        <p role="alert">{failure}</p>
        <Link className="underline" href="/">
          Back to my trips
        </Link>
      </section>
    );
  if (!trip) return <p role="status">Loading trip…</p>;
  const over = trip.remaining_paise < 0;
  const percent = (100 * trip.spent_paise) / trip.budget_paise;
  const now = new Date();
  const today = new Date(now.getTime() - now.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
  const defaultDate =
    today < trip.start_date
      ? trip.start_date
      : today > trip.end_date
        ? trip.end_date
        : today;
  return (
    <>
      <div className="flex items-center justify-between mb-5">
        <Link href="/#trips" className="action">
          <ArrowLeft size={17} /> My trips
        </Link>
        <a href="#expense" className="action md:hidden">
          Log expense
        </a>
        <Link className="action" href="/">
          <Plus size={17} /> New trip
        </Link>
      </div>
      <section className="summary">
        <h1 className="wrap-anywhere">{trip.name}</h1>
        <p className="mt-3 flex gap-2 items-center text-sm text-teal-50">
          <CalendarDays size={16} />
          {date(trip.start_date)} – {date(trip.end_date)}
        </p>
        <dl aria-live="polite" className="grid gap-4 sm:grid-cols-3">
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
              <dd className="text-2xl font-bold wrap-anywhere sm:mt-1 sm:text-3xl">
                {money(Number(value))}
              </dd>
            </div>
          ))}
        </dl>
        <div className="flex gap-4 items-center text-sm">
          <div className="flex-1 rounded-full h-2 bg-white/20 overflow-hidden">
            <div
              className={
                "h-full transition-all " +
                (over ? "bg-orange-300" : "bg-teal-300")
              }
              style={{ width: Math.min(100, percent) + "%" }}
            />
          </div>
          {Number(percent.toFixed(1))}% used
        </div>
      </section>
      <Group
        key={id}
        trip={trip}
        defaultDate={defaultDate}
        update={(result, message) => {
          update(result);
          setNotice(message);
        }}
      />
      <div className="mt-6 grid gap-6 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] items-start">
        <section className="panel scroll-mt-4" id="expense">
          <h2 className="mb-5">Add expense</h2>
          <form onSubmit={save}>
            <label>
              Expense name
              <input required name="name" placeholder="e.g. Train tickets" />
            </label>
            {trip.members.length > 0 && (
              <label>
                Paid by
                <select name="payer" defaultValue="" required>
                  <option value="" disabled>
                    Choose a member
                  </option>
                  {trip.members.map((m) => (
                    <option value={m.id} key={m.id}>
                      {m.name}
                    </option>
                  ))}
                  <option value="0">Unassigned</option>
                </select>
              </label>
            )}
            <label>
              Expense date
              <input
                type="date"
                name="when"
                min={trip.start_date}
                max={trip.end_date}
                required
                defaultValue={defaultDate}
              />
            </label>
            <label>
              Category
              <select name="category">
                {Object.keys(categories).map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
            <label>
              Amount (₹)
              <input
                name="amount"
                required
                inputMode="decimal"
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
        <div className="grid gap-6 min-w-0">
          <section className="panel">
            <h2>
              Expenses{" "}
              <small className="muted font-normal">
                ({trip.expenses.length})
              </small>
            </h2>
            {!trip.expenses.length ? (
              <div className="empty mt-5">
                <ReceiptText size={22} />
                No expenses yet.
              </div>
            ) : (
              <ul className="mt-3">
                {[...trip.expenses].reverse().map((item) => {
                  const { Icon, color } =
                    categories[item.category as Category] || categories.Other;
                  return (
                    <li
                      key={item.id}
                      className="flex flex-wrap items-center gap-x-3 gap-y-1 py-3 font-semibold wrap-anywhere"
                    >
                      <span
                        className="category"
                        style={{ color, background: color + "1a" }}
                      >
                        <Icon size={21} />
                      </span>
                      <div>
                        {item.name}
                        <p className="text-sm muted font-normal">
                          {item.category}
                        </p>
                      </div>
                      <span className="ml-auto">
                        {money(item.amount_paise)}
                      </span>
                      <span className="basis-full pl-[52px] muted text-xs font-normal">
                        {item.spent_on ? date(item.spent_on) : "Date unknown"} ·{" "}
                        {trip.members.find((m) => m.id === item.member_id)
                          ?.name ?? "Unassigned"}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
          {trip.expenses.length > 0 && <Breakdown trip={trip} />}
        </div>
      </div>
      {notice && (
        <div className="toast" role="status">
          <CheckCircle2 size={19} />
          {notice}
        </div>
      )}
    </>
  );
}
