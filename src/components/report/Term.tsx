import type { ReactNode } from "react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { GLOSSARY, type GlossaryId } from "@/lib/glossary";

/** OAuth jargon with a one-line explanation on hover or focus (spec 13.2). */
export function Term({ id, children }: { id: GlossaryId; children: ReactNode }) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={<span tabIndex={0} className="cursor-help underline decoration-dotted underline-offset-4" />}
      >
        {children}
      </TooltipTrigger>
      <TooltipContent className="max-w-xs">{GLOSSARY[id]}</TooltipContent>
    </Tooltip>
  );
}
