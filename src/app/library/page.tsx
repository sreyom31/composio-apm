import { Suspense } from "react";
import type { Metadata } from "next";
import { io } from "next/cache";
import Link from "next/link";
import { LibraryList, type LibraryStatus } from "@/components/home/LibraryList";
import { loadTargets } from "@/lib/library";
import { getStore } from "@/lib/store";
import { loadSeeded } from "@/lib/store/seeded";

async function List() {
  // The store client reads the clock; render the list per request.
  await io();
  const targets = loadTargets();
  const seeded = new Set(loadSeeded().map((v) => v.app.slug));
  const generated = new Set(await getStore().listSlugsWithVersions());
  const status: Record<string, LibraryStatus> = {};
  for (const t of targets) status[t.slug] = seeded.has(t.slug) ? "verified" : generated.has(t.slug) ? "generated" : "none";
  return <LibraryList targets={targets} status={status} />;
}

export const metadata: Metadata = { title: "Library: 100 OAuth apps · OAuth Readiness" };

export default function LibraryPage() {
  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-12 sm:px-6">
      <Link href="/" className="text-xs text-zinc-500 hover:text-zinc-900">← OAuth Readiness</Link>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight">Library: 100 apps that support OAuth</h1>
      <p className="mt-1 mb-6 max-w-2xl text-sm text-zinc-600">
        Picked from Composio&apos;s toolkit catalogue. Guides marked &ldquo;checked by hand&rdquo; were verified by a person; the others were written by the agent, with every statement labelled by its evidence.
      </p>
      <Suspense fallback={<p className="text-sm text-zinc-500">Loading…</p>}>
        <List />
      </Suspense>
    </main>
  );
}
