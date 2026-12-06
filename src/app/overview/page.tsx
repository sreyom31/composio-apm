import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { io } from "next/cache";
import { Overview } from "@/components/home/Overview";
import { allGuides } from "@/lib/report/guides";
import { libraryStats } from "@/lib/report/stats";

export const metadata: Metadata = { title: "What the guides show · OAuth Readiness" };

async function Stats() {
  // The store client reads the clock; render this part per request.
  await io();
  const guides = await allGuides();
  if (!guides.length) return <p className="text-sm text-zinc-500">No guides yet.</p>;
  return <Overview stats={libraryStats(guides)} />;
}

export default function OverviewPage() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-8 sm:px-6 sm:py-12">
      <header>
        <Link href="/" className="text-sm text-zinc-500 hover:text-zinc-900">
          ← All guides
        </Link>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight">What the guides show</h1>
        <p className="mt-2 max-w-2xl text-zinc-600">Every saved guide, added up: how many apps you can start on today, what launching under your own name takes, and which waits are longest.</p>
      </header>
      <Suspense fallback={<p className="text-sm text-zinc-500">Adding up the guides…</p>}>
        <Stats />
      </Suspense>
    </main>
  );
}
