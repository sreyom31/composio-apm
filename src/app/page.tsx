import { Suspense } from "react";
import Link from "next/link";
import { io } from "next/cache";
import { FeaturedGuide } from "@/components/home/FeaturedGuide";
import { GuideList } from "@/components/home/GuideList";
import { OAuthExplainer } from "@/components/home/OAuthExplainer";
import { SearchForm } from "@/components/home/SearchForm";
import { loadTargets } from "@/lib/library";
import type { ReportVersion } from "@/lib/report/schema";
import { getStore } from "@/lib/store";
import { loadSeeded } from "@/lib/store/seeded";

/** The example on the home page: the hand-checked Slack guide, whose road has all four stops. */
const FEATURED_SLUG = "slack";

/** Every saved guide: hand-checked ones, then the latest complete version the agent wrote for each other app. */
async function Guides() {
  // The store client reads the clock; render this part per request.
  await io();
  const seeded = loadSeeded();
  const store = getStore();
  const slugs = (await store.listSlugsWithVersions()).filter((s) => !seeded.some((g) => g.app.slug === s));
  const generated = (await Promise.all(slugs.map((s) => store.latestForSlug(s)))).filter((v): v is ReportVersion => !!v && v.complete);
  const guides = [...seeded, ...generated];
  if (!guides.length) return <p className="text-sm text-zinc-500">No guides yet. Type any app above and watch the agent write the first one.</p>;
  const featured = guides.find((g) => g.app.slug === FEATURED_SLUG) ?? guides[0];
  const rest = guides.filter((g) => g.id !== featured.id);
  return (
    <>
      <FeaturedGuide guide={featured} />
      {rest.length > 0 && (
        <section aria-labelledby="guides-h">
          <div className="mb-1 flex items-baseline justify-between gap-3">
            <h2 id="guides-h" className="text-sm font-medium text-zinc-900">
              {guides.length} guides ready now
            </h2>
            <Link href="/library" className="text-sm text-zinc-700 underline underline-offset-4">
              All 100 apps →
            </Link>
          </div>
          <GuideList guides={rest} />
        </section>
      )}
    </>
  );
}

export default function Home() {
  const suggestions = [...new Set(loadTargets().map((t) => t.name))].sort((a, b) => a.localeCompare(b));
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-4 px-4 py-6 sm:gap-6 sm:px-6 sm:py-12">
      <header>
        <p className="text-xs font-medium tracking-wider text-zinc-500 uppercase">OAuth Readiness</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">How long until your users can connect?</h1>
        <p className="mt-2 max-w-2xl text-zinc-600">Type an app. See what you can do today, your work, and the wait for approval.</p>
      </header>
      <SearchForm suggestions={suggestions} />
      <Suspense fallback={<p className="text-sm text-zinc-500">Loading guides…</p>}>
        <Guides />
      </Suspense>
      <OAuthExplainer />
    </main>
  );
}
