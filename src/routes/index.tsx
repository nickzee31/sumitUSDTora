import { createFileRoute } from "@tanstack/react-router";
import { Hero, Networks, Steps, Support } from "@/components/site/sections";
import { Community } from "@/components/site/Community";
import { meta } from "@/components/site/Layout";

export const Route = createFileRoute("/")({
  head: () => meta("SumitUSDTora — Buy USDT with INR via UPI, zero fees", "Buy USDT with INR through UPI at a flat rate with no fees. Delivered to your wallet on TRC20, BEP20, ERC20 or Polygon."),
  component: () => (<><Hero /><Community /><Steps /><Networks /><Support /></>),
});
