"use client";
import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  Users,
  UserPlus,
  LockKeyhole,
  KeyRound,
  X,
  ChevronRight,
  Copy,
  Check,
  ShieldCheck,
} from "lucide-react";
import { money, request, type Member, type Trip } from "./api";
import { remember } from "./library";
import { EntryFields, readEntry, MemberHistory } from "./member-money";

type Update = (trip: Trip) => void;

export function Unlock({ id, onOpen }: { id: string; onOpen: Update }) {
  const [message, setMessage] = useState("");
  async function unlock(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      onOpen(
        await request("/" + id + "/unlock", {
          key: new FormData(event.currentTarget).get("key"),
        }),
      );
    } catch {
      setMessage("Could not open this trip. Check your key and connection.");
    }
  }
  return (
    <form className="panel mx-auto max-w-md" onSubmit={unlock}>
      <LockKeyhole className="accent" />
      <h2>Unlock private trip</h2>
      <p className="muted text-sm">
        On the original device, open Trip key on this dashboard. Use that key
        here to access the same trip.
      </p>
      <label>
        Trip key
        <input type="password" required name="key" autoComplete="off" />
      </label>
      {message && <p role="alert">{message}</p>}
      <button>Unlock trip</button>
    </form>
  );
}

export function Group({
  trip,
  update,
  defaultDate,
}: {
  trip: Trip;
  update: (result: Trip, message: string) => void;
  defaultDate: string;
}) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [mode, setMode] = useState<"member" | "key" | "details">("member");
  const [selectedId, setSelectedId] = useState<number>();
  const selected = trip.members.find((m) => m.id === selectedId);
  const [saved, setSaved] = useState(false);
  const [formVersion, resetForm] = useState(0);
  const [secret, setSecret] = useState("");
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  function open(value: typeof mode, member?: Member) {
    setSelectedId(member?.id);
    resetForm((v) => v + 1);
    setSaved(false);
    dialog.current?.scrollTo(0, 0);
    setMode(value);
    setError("");
    setCopied(false);
    setSecret("");
    dialog.current?.showModal();
  }
  async function reveal() {
    open("key");
    try {
      const response = await fetch("/api/trips/" + trip.id + "/key", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      });
      const { key } = await response.json();
      if (!key) throw Error();
      if (dialog.current?.open) setSecret(key);
    } catch {
      setError(
        "Could not load the key. Reopen the trip on the original device.",
      );
    }
  }
  async function clone() {
    setBusy(true);
    try {
      const result = await request("/" + trip.id + "/copy", {});
      remember(result);
      router.push("/trips/" + result.id);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }
  if (!trip.private)
    return (
      <section className="panel mt-5 flex flex-wrap items-center gap-4 justify-between">
        <div>
          <h2>Travelling with a group?</h2>
          <p className="muted text-sm mt-2">
            This older trip is public. Copy its budget and expenses to add
            members privately.
          </p>
        </div>
        <button disabled={busy} onClick={clone}>
          <LockKeyhole size={17} />
          Create private copy
        </button>
        {error && <p role="alert">{error}</p>}
      </section>
    );

  async function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const value = (field: string) =>
      String(data.get(field) || "").trim() || null;
    setBusy(true);
    setError("");
    try {
      const result = await request("/" + trip.id + "/members", {
        entry: readEntry(data),
        name: value("name"),
        age: value("age") === null ? null : Number(value("age")),
        place: value("place"),
        phone: value("phone")?.replace(/[ ()-]/g, "") || null,
        email: value("email"),
        aadhaar_last4: value("aadhaar"),
      });
      update(result, "Member added");
      form.reset();
      dialog.current?.close();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function record(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected || busy) return;
    setError("");
    setSaved(false);
    const form = event.currentTarget;
    try {
      const entry = readEntry(new FormData(form));
      if (!entry) throw new Error("Enter money given, money spent, or both.");
      setBusy(true);
      const result = await request(
        "/" + trip.id + "/members/" + selected.id + "/entries",
        entry,
      );
      update(result, "");
      resetForm((v) => v + 1);
      setSaved(true);
      dialog.current?.scrollTo(0, 0);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  function payments(id: number) {
    const count = trip.expenses.filter((e) => e.member_id === id).length;
    return count === 1 ? "1 payment" : count + " payments";
  }
  return (
    <section className="panel mt-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex gap-2 items-center">
          <Users className="accent" size={22} />
          Trip members <span className="count">{trip.members.length}</span>
        </h2>
        <div className="flex gap-3 items-center flex-wrap">
          <button className="plain" onClick={reveal}>
            <KeyRound size={16} />
            Trip key
          </button>
          <button className="compact" onClick={() => open("member")}>
            <UserPlus size={17} />
            Add member
          </button>
        </div>
      </div>
      {trip.planned_members && (
        <p className="text-sm muted mt-2">
          Planned group size: {trip.planned_members} · {trip.members.length}{" "}
          {trip.members.length === 1 ? "profile" : "profiles"} added
        </p>
      )}
      {!trip.members.length ? (
        <p className="muted text-sm mt-4">
          Add one person at a time, then choose who paid for each expense. Save
          your trip key before changing devices.
        </p>
      ) : (
        <>
          <div className="members">
            {trip.members.map((m, i) => (
              <button
                key={m.id}
                onClick={() => open("details", m)}
                className="person"
              >
                <span className={"avatar tone" + (i % 4)}>
                  {m.name.slice(0, 1).toUpperCase()}
                </span>
                <span className="min-w-0 flex-1">
                  <strong className="block truncate">{m.name}</strong>
                  <span className="muted text-xs">
                    Given {money(m.given_paise)} · {payments(m.id)}
                  </span>
                </span>
                <span className="font-bold wrap-anywhere">
                  <span className="block muted text-xs font-normal text-right">
                    Spent
                  </span>
                  {money(m.spent_paise)}
                </span>
                <ChevronRight className="muted shrink-0" size={16} />
              </button>
            ))}
          </div>
          <div className="flex justify-between flex-wrap gap-3 text-sm mt-5">
            <span className="muted">
              Unassigned <strong>{money(trip.unassigned_paise)}</strong>
            </span>
            <span className="accent">
              Total given <strong>{money(trip.members_given_paise)}</strong>
            </span>
            <span className="accent">
              Members spent <strong>{money(trip.members_spent_paise)}</strong>
            </span>
          </div>
        </>
      )}
      <dialog
        ref={dialog}
        className="sheet"
        aria-labelledby="group-title"
        onClose={() => {
          setSecret("");
          setSelectedId(undefined);
          setError("");
        }}
      >
        <div className="flex justify-between items-center mb-4 gap-2">
          <h2 id="group-title" className="wrap-anywhere">
            {mode === "member"
              ? "Add member"
              : mode === "key"
                ? "Your private trip key"
                : selected?.name}
          </h2>
          <button
            className="theme shrink-0"
            aria-label="Close"
            onClick={() => dialog.current?.close()}
          >
            <X size={18} />
          </button>
        </div>
        {mode === "member" && (
          <form onSubmit={add} autoComplete="off" key={formVersion}>
            <p className="muted text-sm">
              Only a name is required. Add personal details with permission.
              Anyone with your trip key can see them.
            </p>
            <label>
              Member name
              <input
                required
                name="name"
                maxLength={80}
                placeholder="Name or nickname"
              />
            </label>
            <EntryFields trip={trip} defaultDate={defaultDate} />
            <div className="grid grid-cols-[1fr_2fr] gap-3">
              <label>
                Age
                <input type="number" min="0" max="120" name="age" />
              </label>
              <label>
                Place
                <input
                  name="place"
                  maxLength={100}
                  placeholder="City or town"
                />
              </label>
            </div>
            <label>
              Phone
              <input
                type="tel"
                name="phone"
                pattern="[+]?[0-9]{7,15}"
                title="7 to 15 digits with optional + prefix"
                placeholder="+91…"
              />
            </label>
            <label>
              Email
              <input type="email" name="email" placeholder="name@example.com" />
            </label>
            <label>
              Aadhaar · last 4 digits only
              <input
                name="aadhaar"
                inputMode="numeric"
                pattern="[0-9]{4}"
                title="Enter only the final four digits"
                placeholder="XXXX XXXX 1234"
              />
            </label>
            {error && <p role="alert">{error}</p>}
            <button disabled={busy}>{busy ? "Saving…" : "Save member"}</button>
          </form>
        )}
        {mode === "key" && (
          <div className="grid gap-4">
            <ShieldCheck className="accent" />
            <p>
              Keep this key and your trip URL in a password manager. You need
              both to open this trip on another device.
            </p>
            <p className="text-sm muted">
              Anyone with the key and URL can view member details and add
              expenses. A lost key cannot be recovered after clearing browser
              data.
            </p>
            {secret && (
              <>
                <code className="secret">{secret}</code>
                <button
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(secret);
                      setCopied(true);
                    } catch {
                      setError("Select the key above and copy it manually.");
                    }
                  }}
                >
                  {copied ? <Check size={16} /> : <Copy size={16} />}
                  {copied ? "Copied" : "Copy key"}
                </button>
              </>
            )}
            {error && <p role="alert">{error}</p>}
          </div>
        )}
        {mode === "details" && selected && (
          <>
            <div className="grid gap-3 text-sm mb-6">
              {[
                ["Age", selected.age],
                ["Place", selected.place],
                ["Phone", selected.phone],
                ["Email", selected.email],
                [
                  "Aadhaar",
                  selected.aadhaar_last4
                    ? "XXXX XXXX " + selected.aadhaar_last4
                    : null,
                ],
              ].map(
                ([label, value]) =>
                  value != null && (
                    <div key={label} className="flex gap-4 justify-between">
                      <span className="muted">{label}</span>
                      <span className="wrap-anywhere">{value}</span>
                    </div>
                  ),
              )}
            </div>
            <div className="money-summary">
              <div>
                Money given
                <strong className="accent">
                  {money(selected.given_paise)}
                </strong>
              </div>
              <div>
                Money spent<strong>{money(selected.spent_paise)}</strong>
              </div>
            </div>
            {saved && (
              <p className="accent text-sm my-2" role="status">
                Entry saved. Totals updated.
              </p>
            )}
            <form
              onSubmit={record}
              autoComplete="off"
              className="mt-4"
              key={formVersion}
              onChange={() => {
                setSaved(false);
                if (error) setError("");
              }}
            >
              <EntryFields trip={trip} defaultDate={defaultDate} />
              {error && <p role="alert">{error}</p>}
              <button disabled={busy}>{busy ? "Saving…" : "Save entry"}</button>
            </form>
            <MemberHistory trip={trip} member={selected} />
          </>
        )}
      </dialog>
    </section>
  );
}
