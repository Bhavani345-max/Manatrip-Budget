export type Member = {
  given_paise: number;
  id: number;
  name: string;
  age: number | null;
  place: string | null;
  phone: string | null;
  email: string | null;
  aadhaar_last4: string | null;
  spent_paise: number;
};
export type Trip = {
  planned_members: number | null;
  members_given_paise: number;
  contributions: {
    id: number;
    member_id: number;
    given_on: string;
    amount_paise: number;
    note: string | null;
  }[];
  private: boolean;
  members: Member[];
  members_spent_paise: number;
  unassigned_paise: number;
  id: number;
  name: string;
  start_date: string;
  end_date: string;
  budget_paise: number;
  spent_paise: number;
  remaining_paise: number;
  expenses: {
    id: number;
    name: string;
    category: string;
    amount_paise: number;
    member_id: number | null;
    spent_on: string | null;
  }[];
};

export async function request(path: string, body?: object): Promise<Trip> {
  const response = await fetch(
    "/api/trips" + path,
    body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : { cache: "no-store" },
  ).catch(() => {
    throw new Error("Can't reach ManaTrip. Check that FastAPI is running.");
  });
  if (response.ok) return response.json();
  if (response.status === 401)
    window.location.replace(
      "/login?next=" + encodeURIComponent(window.location.pathname),
    );
  const detail = (await response.json().catch(() => ({}))).detail;
  if (Array.isArray(detail))
    throw new Error(detail[0].msg.replace("Value error, ", ""));
  throw new Error(
    detail || "Couldn't load trip data. Check the API and database.",
  );
}

export function readForm(form: HTMLFormElement) {
  const data = new FormData(form);
  const name = String(data.get("name")).trim();
  if (!name) throw new Error("Enter a name.");
  return { data, name, paise: parseAmount(String(data.get("amount"))) };
}

export function parseAmount(input: string) {
  const value = input.trim();
  if (!/^\d+(\.\d{1,2})?$/.test(value))
    throw new Error("Enter rupees with up to two decimal places.");
  const [whole, fraction = ""] = value.split(".");
  const paise = Number(whole + fraction.padEnd(2, "0"));
  if (!Number.isSafeInteger(paise) || paise <= 0)
    throw new Error("Enter a positive amount within the supported range.");
  return paise;
}

export function money(paise: number) {
  return (paise / 100).toLocaleString("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: paise % 100 ? 2 : 0,
  });
}
