import { createFileRoute } from "@tanstack/react-router";
import { AuthCard } from "@/components/site/AuthCard";
import { meta } from "@/components/site/Layout";
export const Route = createFileRoute("/auth")({
  head: () => meta("Sign in — SumitUSDTora", "Sign in to your SumitUSDTora account to track your USDT orders."),
  component: () => <AuthCard mode="signin" />,
});
