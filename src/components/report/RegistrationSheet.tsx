"use client";

import { useState } from "react";
import type { ReportVersion } from "@/lib/report/schema";
import { Term } from "./Term";
import { Section } from "./ui";

function CopyButton({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className="rounded border border-zinc-300 px-2 py-0.5 text-xs text-zinc-700 hover:bg-zinc-50 print:hidden"
      onClick={async () => {
        await navigator.clipboard?.writeText(text);
        setDone(true);
        setTimeout(() => setDone(false), 1500);
      }}
    >
      {done ? "Copied" : "Copy"}
    </button>
  );
}

export function RegistrationSheet({ report }: { report: ReportVersion }) {
  return (
    <Section id="sheet" title="Registration sheet">
      <p className="mb-2 text-sm text-zinc-600">
        Values for the provider&apos;s &ldquo;create app&rdquo; form. The <Term id="redirect-uri">redirect URI</Term> comes from your Composio auth config page.
      </p>
      <div className="overflow-x-auto rounded-lg border border-zinc-200">
        <table className="w-full text-left text-sm">
          <tbody>
            {report.registrationSheet.map((f) => (
              <tr key={f.field} className="border-t border-zinc-200 first:border-t-0 align-top">
                <th scope="row" className="w-1/3 px-3 py-2 font-medium text-zinc-700">{f.field}</th>
                <td className="px-3 py-2 break-all">
                  <code className="text-[13px]">{f.value}</code>
                  {f.note && <p className="mt-0.5 text-xs text-zinc-500">{f.note}</p>}
                </td>
                <td className="px-3 py-2 text-right">
                  <CopyButton text={f.value} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {report.artifacts.map((a) => (
        <div key={a.title} className="mt-4">
          <div className="mb-1 flex items-center justify-between">
            <h3 className="text-sm font-medium">{a.title}</h3>
            <CopyButton text={a.content} />
          </div>
          <pre className="max-h-80 overflow-auto rounded-lg bg-zinc-950 p-3 text-xs text-zinc-100">{a.content}</pre>
        </div>
      ))}
    </Section>
  );
}
