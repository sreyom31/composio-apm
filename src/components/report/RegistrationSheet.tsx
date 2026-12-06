"use client";

import { useState } from "react";
import type { ReportVersion } from "@/lib/report/schema";
import { Term } from "./Term";
import { Disclosure } from "./ui";

/** Placeholders and instructions ("Your product name", "Copy from…") aren't worth a Copy button. */
const isLiteral = (v: string) => !/^(your|copy from|e\.g\.)\b/i.test(v.trim()) && !/;| if |, if /i.test(v);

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

export function RegistrationSheet({ report, managed }: { report: ReportVersion; managed?: boolean }) {
  if (!report.registrationSheet.length && !report.artifacts.length) return null;
  const app = report.app.name;
  return (
    <Disclosure
      id="sheet"
      title="Registration sheet"
      hint={managed ? `for when you register your own ${app} app` : `what to enter in ${app}'s create-app form`}
    >
      {report.artifacts.map((a, i) => (
        <div key={`${i}:${a.title}`} className="mb-4">
          <div className="mb-1 flex items-center justify-between gap-3">
            <h3 className="min-w-0 text-sm font-medium">{a.title}</h3>
            <CopyButton text={a.content} />
          </div>
          {/* Justifications and demo scripts are one long line of prose: wrap, so nothing is wider than the page. */}
          <pre className="max-h-80 overflow-auto rounded-lg bg-zinc-950 p-3 text-xs break-words whitespace-pre-wrap text-zinc-100">{a.content}</pre>
        </div>
      ))}
      <p className="mb-2 text-sm text-zinc-600">
        The <Term id="redirect-uri">redirect URI</Term> comes from your Composio auth config page.
      </p>
      <div className="overflow-x-auto rounded-lg border border-zinc-200">
        <table className="w-full text-left text-sm">
          <tbody>
            {report.registrationSheet.map((f, i) => (
              <tr key={`${i}:${f.field}`} className="border-t border-zinc-200 first:border-t-0 align-top">
                <th scope="row" className="w-1/3 px-3 py-2 font-medium text-zinc-700">{f.field}</th>
                <td className="px-3 py-2 break-words">
                  {isLiteral(f.value) ? <code className="text-[13px]">{f.value}</code> : <span className="text-zinc-600">{f.value}</span>}
                  {f.note && <p className="mt-0.5 text-xs text-zinc-500">{f.note}</p>}
                </td>
                <td className="px-3 py-2 text-right">{isLiteral(f.value) && <CopyButton text={f.value} />}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Disclosure>
  );
}
