import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { GUIDES } from "@/components/site/guides";
import { PageHero, meta } from "@/components/site/Layout";

export const Route = createFileRoute("/guides/$slug")({
  loader: ({ params }) => {
    const guide = GUIDES.find((g) => g.slug === params.slug);
    if (!guide) throw notFound();
    return { guide };
  },
  head: ({ loaderData }) => loaderData ? meta(`${loaderData.guide.title} | SumitUSDTora`, loaderData.guide.summary) : { meta: [{ title: "Guide not found" }, { name: "robots", content: "noindex" }] },
  component: Guide,
});

function Guide() {
  const { guide } = Route.useLoaderData();
  return (
    <>
      <PageHero eyebrow="Guide" title={guide.title} sub={guide.summary} />
      <article className="mx-auto max-w-2xl px-5 pb-20">
        <ol className="space-y-4">
          {guide.body.map((b, i) => (
            <li key={i} className="flex gap-4 rounded-2xl border border-border bg-card/80 p-5 backdrop-blur">
              <span className="font-mono text-accent">0{i + 1}</span><span>{b}</span>
            </li>
          ))}
        </ol>
        <Link to="/guides" className="mt-8 inline-flex items-center gap-1 text-sm text-primary"><ArrowLeft className="size-4" /> All guides</Link>
      </article>
    </>
  );
}
