import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { GUIDES } from "@/components/site/guides";
import { PageHero, meta } from "@/components/site/Layout";

export const Route = createFileRoute("/guides/")({
  head: () => meta("USDT guides — SumitUSDTora", "Short, practical answers before you buy USDT with INR."),
  component: () => (
    <>
      <PageHero eyebrow="Learn" title="USDT guides" sub="Short, practical answers before you buy." />
      <div className="mx-auto grid max-w-5xl gap-4 px-5 pb-20 md:grid-cols-2">
        {GUIDES.map((g) => (
          <Link key={g.slug} to="/guides/$slug" params={{ slug: g.slug }}
            className="group rounded-3xl border border-border bg-card/80 p-6 backdrop-blur transition hover:border-primary">
            <h2 className="text-xl font-bold">{g.title}</h2>
            <p className="mt-3 text-sm text-muted-foreground">{g.summary}</p>
            <span className="mt-5 inline-flex items-center gap-1 text-sm text-primary">Read guide <ArrowRight className="size-4 transition group-hover:translate-x-1" /></span>
          </Link>
        ))}
      </div>
    </>
  ),
});
