"use client";

import { useState } from "react";
import { labelOf } from "@/lib/report/derive";
import { asClause, formatDate } from "@/lib/report/format";
import type { Claim, SourceRecord } from "@/lib/report/schema";
import { cn } from "@/lib/utils";
import { LABEL_STYLE, LABEL_TEXT } from "./ui";

function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

/** Evidence label on a statement; click to see the quote and source (spec 6.9). */
export function EvidenceChip({ claim, sources }: { claim: Claim; sources: SourceRecord[] }) {
  const [open, setOpen] = useState(false);
  const label = labelOf(claim, sources);
  return (
    <span className="inline">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className={cn("ml-1.5 align-baseline text-xs font-medium underline decoration-dotted underline-offset-4", LABEL_STYLE[label])}
      >
        {LABEL_TEXT[label]}
      </button>
      {open && (
        <span className="mt-1.5 block rounded-md bg-zinc-50 p-2.5 text-xs text-zinc-700 ring-1 ring-zinc-200">
          {claim.conditions && <span className="mb-1 block font-medium">Applies {asClause(claim.conditions)}.</span>}
          {claim.evidence.length === 0 && <span className="block">No source backs this yet. It&apos;s our reading of the provider&apos;s docs.</span>}
          {claim.evidence.map((e, i) => {
            if (e.kind === "tested")
              return (
                <span key={i} className="block">
                  Tested {formatDate(e.at)} by {e.performedBy === "agent" ? "our browser agent" : "a person"}: {e.what}. We saw: {e.observed}
                </span>
              );
            const src = sources.find((s) => s.id === e.sourceId);
            return (
              <span key={i} className="block">
                “{e.quote}”{" "}
                {src && (
                  <a href={src.url} target="_blank" rel="noreferrer" className="underline">
                    {hostOf(src.url)}
                  </a>
                )}
                {src?.postedAt && <span> · posted {formatDate(src.postedAt)}</span>}
                {src?.link && !src.link.ok && <span className="text-rose-700"> · link no longer works (checked {formatDate(src.link.checkedAt)})</span>}
              </span>
            );
          })}
        </span>
      )}
    </span>
  );
}
