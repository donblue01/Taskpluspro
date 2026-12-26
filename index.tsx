import { createFileRoute } from "@tanstack/react-router";
import { Desk } from "@/components/desk/desk";
import { fetchMarket } from "@/lib/market.functions";

export const Route = createFileRoute("/")({
  loader: () => fetchMarket(),
  component: Home,
});

function Home() {
  const initial = Route.useLoaderData();
  return <Desk initial={initial} />;
}
