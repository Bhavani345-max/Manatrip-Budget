import { requireSession } from "../../session";
import Dashboard from "./dashboard";

export default async function TripPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  await requireSession("/trips/" + id);
  return <Dashboard />;
}
