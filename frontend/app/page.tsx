import { requireSession } from "./session";
import Planner from "./planner";

export default async function Home() {
  await requireSession("/");
  return <Planner />;
}
