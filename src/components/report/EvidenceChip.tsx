"use client";

import { useState } from "react";
import { labelOf } from "@/lib/report/derive";
import type { Claim, SourceRecord } from "@/lib/report/schema";
import { cn } from "@/lib/utils";
import { LABEL_STYLE, LABEL_TEXT } from "./ui";

/** Evidence label on a claim; click to see the quote and source (spec 6.9). */
export function EvidenceChip({ claim, sources }: { claim: Claim; sources: SourceRecord[] }) {
  const [open, setOpen] = useState(false);
  const label = labelOf(claim, sources);
  return (
    <span className="inline">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className={cn("ml-1.5 inline-flex items-center rounded px-1.5 py-px align-middle text-[11px] font-medium ring-1 ring-inset", LABEL_STYLE[label])}
      >
        {LABEL_TEXT[label]}
      </button>
      {open && (
        <span className="mt-1.5 block rounded-md bg-zinc-50 p-2 text-xs text-zinc-700 ring-1 ring-zinc-200">
          {claim.conditions && <span className="mb-1 block font-medium">Applies {claim.conditions}.</span>}
          {claim.evidence.length === 0 && <span className="block">No source supports this yet.</span>}
          {claim.evidence.map((e, i) => {
            if (e.kind === "tested")
              return (
                <span key={i} className="block">
                  Tested {e.at.slice(0, 10)} by {e.performedBy === "agent" ? "our browser agent" : "a person"}: {e.what}. Observed: {e.observed}
                </span>
              );
            const src = sources.find((s) => s.id === e.sourceId);
            return (
              <span key={i} className="block">
                “{e.quote}”{" "}
                {src && (
                  <a href={src.url} target="_blank" rel="noreferrer" className="underline">
                    {new URL(src.url).hostname}
                  </a>
                )}
                {src?.postedAt && <span> · posted {src.postedAt}</span>}
                {src?.link && !src.link.ok && <span className="text-rose-700"> · link no longer works (checked {src.link.checkedAt.slice(0, 10)})</span>}
              </span>
            );
          })}
        </span>
      )}
    </span>
  );
}
