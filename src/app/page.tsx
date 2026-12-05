import Link from "next/link";
import { GuideCards } from "@/components/home/GuideCards";
import { OAuthExplainer } from "@/components/home/OAuthExplainer";
import { SearchForm } from "@/components/home/SearchForm";
import { loadSeeded } from "@/lib/store/seeded";

export default function Home() {
  const seeded = loadSeeded();
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-col gap-10 px-4 py-12 sm:px-6 sm:py-16">
      <header>
        <p className="text-xs font-medium uppercase tracking-wider text-zinc-500">OAuth Readiness</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">How long until your users can connect?</h1>
        <p className="mt-3 max-w-2xl text-zinc-600">
          Enter any app. Get a guide you can share: what to do first, every path to launch with your hands-on time and the wait for approval, what blocks you, what an agent can do for you, and what we could and couldn&apos;t verify.
        </p>
      </header>
      <SearchForm />
      <section aria-labelledby="guides-h">
        <div className="mb-3 flex items-baseline justify-between">
          <h2 id="guides-h" className="text-lg font-semibold tracking-tight">Verified guides</h2>
          <Link href="/library" className="text-sm text-zinc-700 underline underline-offset-4">Browse all 100 apps</Link>
        </div>
        {seeded.length ? (
          <GuideCards guides={seeded} />
        ) : (
          <p className="text-sm text-zinc-500">Verified guides will appear here. Try any app above in the meantime.</p>
        )}
      </section>
      <OAuthExplainer />
    </main>
  );
}
