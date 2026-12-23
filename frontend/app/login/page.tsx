import { redirect } from "next/navigation";
import { signedIn } from "../session";
import LoginForm from "./form";
export const metadata = { title: "Sign in · ManaTrip Budget" };
export default async function Login({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const target = (await searchParams).next;
  const destination =
    typeof target === "string" && /^\/trips\/\d+$/.test(target) ? target : "/";
  if (await signedIn()) redirect(destination);
  return <LoginForm destination={destination} />;
}
