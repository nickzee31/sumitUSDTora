import { createFileRoute } from "@tanstack/react-router";
import { AuthCard } from "@/components/site/AuthCard";
import { meta } from "@/components/site/Layout";
export const Route = createFileRoute("/signup")({
  head: () => meta("Create account — SumitUSDTora", "Create a SumitUSDTora account and buy USDT with INR via UPI."),
  component: () => <AuthCard mode="signup" />,
});
