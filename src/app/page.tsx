import { Suspense } from "react";
import Link from "next/link";
import { io } from "next/cache";
import { GuideCards } from "@/components/home/GuideCards";
import { OAuthExplainer } from "@/components/home/OAuthExplainer";
import { SearchForm } from "@/components/home/SearchForm";
import type { ReportVersion } from "@/lib/report/schema";
import { getStore } from "@/lib/store";
import { loadSeeded } from "@/lib/store/seeded";

const MAX_EXAMPLES = 6;

/** Hand-checked guides first, then the newest complete guides the agent wrote. */
async function Examples() {
  // The store client reads the clock; render this part per request.
  await io();
  const seeded = loadSeeded();
  const store = getStore();
  const slugs = (await store.listSlugsWithVersions()).filter((s) => !seeded.some((g) => g.app.slug === s)).slice(0, MAX_EXAMPLES);
  const generated = (await Promise.all(slugs.map((s) => store.latestForSlug(s)))).filter((v): v is ReportVersion => !!v && v.complete);
  const guides = [...seeded, ...generated].slice(0, MAX_EXAMPLES);
  if (!guides.length) return <p className="text-sm text-zinc-500">No guides yet. Try any app above and watch the agent write the first one.</p>;
  return <GuideCards guides={guides} />;
}

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-col gap-12 px-4 py-12 sm:px-6 sm:py-16">
      <header>
        <p className="text-xs font-medium uppercase tracking-wider text-zinc-500">OAuth Readiness</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">How long until your users can connect?</h1>
        <p className="mt-3 max-w-2xl text-zinc-600">
          Type an app. Get a plan you can share: how long it takes, what could slow you down, and which steps an agent can do for you.
        </p>
      </header>
      <SearchForm />
      <section aria-labelledby="guides-h">
        <div className="mb-3 flex items-baseline justify-between gap-3">
          <h2 id="guides-h" className="text-lg font-semibold tracking-tight">Example guides</h2>
          <Link href="/library" className="text-sm text-zinc-700 underline underline-offset-4">
            Browse all 100 apps
          </Link>
        </div>
        <Suspense fallback={<p className="text-sm text-zinc-500">Loading guides…</p>}>
          <Examples />
        </Suspense>
      </section>
      <OAuthExplainer />
    </main>
  );
}
