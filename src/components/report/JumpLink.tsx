"use client";

import type { ReactNode } from "react";

/** A link to a section further down. Folded sections open before the page scrolls to them. */
export function JumpLink({ to, className, children }: { to: string; className?: string; children: ReactNode }) {
  return (
    <a
      href={`#${to}`}
      className={className}
      onClick={() => {
        const el = document.getElementById(to);
        if (el instanceof HTMLDetailsElement) el.open = true;
      }}
    >
      {children}
    </a>
  );
}
