import { useState } from "react";
import { ArrowDownLeft, ReceiptText } from "lucide-react";
import { parseAmount, money, type Trip, type Member } from "./api";
import { date } from "./library";

export function readEntry(data: FormData) {
  const get = (name: string) => String(data.get(name) || "").trim();
  const given = get("given"),
    spent = get("spent");
  if (!given && !spent) return null;
  if (spent && !get("item"))
    throw new Error("Enter what the money was spent on.");
  return {
    given_paise: given ? parseAmount(given) : null,
    spent_paise: spent ? parseAmount(spent) : null,
    entry_date: get("entry_date"),
    note: given ? get("note") || null : null,
    item: spent ? get("item") : null,
    category: get("entry_category") || "Other",
  };
}

export function EntryFields({
  trip,
  defaultDate,
}: {
  trip: Trip;
  defaultDate: string;
}) {
  const [given, setGiven] = useState(false);
  const [spent, setSpent] = useState(false);
  return (
    <fieldset className="money-fields">
      <div className="grid grid-cols-2 gap-3">
        <label>
          Money given (₹)
          <input
            inputMode="decimal"
            name="given"
            placeholder="0.00"
            onChange={(e) => setGiven(!!e.target.value.trim())}
          />
        </label>
        <label>
          Money spent (₹)
          <input
            inputMode="decimal"
            name="spent"
            placeholder="0.00"
            onChange={(e) => setSpent(!!e.target.value.trim())}
          />
        </label>
      </div>
      <p className="muted text-xs">
        Given goes into the group fund. Only spending reduces the trip budget.
        Enter new amounts, not running totals.
      </p>
      {(given || spent) && (
        <label>
          Entry date
          <input
            type="date"
            name="entry_date"
            required
            defaultValue={defaultDate}
            min={spent ? trip.start_date : undefined}
            max={spent ? trip.end_date : undefined}
          />
        </label>
      )}
      {given && (
        <label>
          Contribution note (optional)
          <input name="note" maxLength={160} placeholder="e.g. Cash advance" />
        </label>
      )}
      {spent && (
        <>
          <label>
            Spent on
            <input
              name="item"
              required
              maxLength={160}
              placeholder="e.g. Bus tickets"
            />
          </label>
          <label>
            Expense category
            <select name="entry_category" defaultValue="Other">
              {["Transport", "Stay", "Food", "Other"].map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
        </>
      )}
    </fieldset>
  );
}

export function MemberHistory({
  trip,
  member,
}: {
  trip: Trip;
  member: Member;
}) {
  const rows = [
    ...trip.contributions
      .filter((c) => c.member_id === member.id)
      .map((c) => ({
        id: c.id,
        given: true,
        title: c.note || "Group fund",
        amount: c.amount_paise,
        day: c.given_on,
        kind: "Given",
      })),
    ...trip.expenses
      .filter((e) => e.member_id === member.id)
      .map((e) => ({
        id: e.id,
        given: false,
        title: e.name,
        amount: e.amount_paise,
        day: e.spent_on,
        kind: "Spent · " + e.category,
      })),
  ].sort((a, b) => (b.day || "").localeCompare(a.day || "") || b.id - a.id);
  return (
    <section className="mt-5">
      <h3 className="font-semibold">Payment history</h3>
      {!rows.length && <p className="muted mt-2 text-sm">No entries yet.</p>}
      {rows.map((row) => (
        <div key={row.kind + row.id} className="payment text-sm">
          {row.given ? (
            <ArrowDownLeft className="accent shrink-0" size={18} />
          ) : (
            <ReceiptText size={18} className="muted shrink-0" />
          )}
          <div className="flex-1 wrap-anywhere">
            {row.title}
            <p className="muted text-xs">
              {row.kind} · {row.day ? date(row.day) : "Date unknown"}
            </p>
          </div>
          <strong className={row.given ? "accent" : ""}>
            {money(row.amount)}
          </strong>
        </div>
      ))}
    </section>
  );
}
