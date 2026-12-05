import type { Route } from "@/lib/report/route";
import type { ReportVersion } from "@/lib/report/schema";
import { cn } from "@/lib/utils";
import { Term } from "./Term";
import { Section } from "./ui";

/** The three layers, with the one that needs work highlighted (spec 6.3). */
export function WhereThisSits({ report, route }: { report: ReportVersion; route: Route }) {
  const managed = route.case === "A";
  const app = report.app.name;
  const layers = [
    {
      title: <>Your <Term id="oauth-app">OAuth app</Term></>,
      where: `At ${app}`,
      line: managed ? "Composio's app covers this for now." : `You register this with ${app} first.`,
      active: !managed,
    },
    {
      title: <>Your Composio <Term id="auth-config">auth config</Term></>,
      where: "In Composio",
      line: managed ? "Create one using Composio's managed app." : "Paste your client ID and secret here.",
      active: true,
    },
    {
      title: <>Your users&apos; connections</>,
      where: "Each of your users",
      line: "They approve access once; Composio stores their tokens.",
      active: false,
    },
  ];
  return (
    <Section id="where" title="Where this sits">
      <ol className="grid gap-2 sm:grid-cols-3">
        {layers.map((l, i) => (
          <li
            key={i}
            className={cn(
              "relative rounded-lg border p-3 text-sm",
              l.active ? "border-zinc-900 bg-white shadow-sm" : "border-zinc-200 bg-zinc-50 text-zinc-600",
            )}
          >
            <p className="text-xs text-zinc-500">
              {i + 1}. {l.where}
            </p>
            <p className="font-medium text-zinc-900">{l.title}</p>
            <p className="mt-1">{l.line}</p>
            {l.active && <p className="mt-2 text-xs font-medium text-zinc-900">Needs work</p>}
          </li>
        ))}
      </ol>
    </Section>
  );
}
