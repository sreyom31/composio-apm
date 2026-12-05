import { computePaths, pathMatches, type Path } from "./derive";
import type { ReportVersion } from "./schema";

export const FINISH_LINE =
  "You'll know it works when a second user (a different account or workspace) authorises through your Composio auth config and the action succeeds.";

export type Route = {
  case: "A" | "A2" | "B" | "no-oauth";
  pathId: string;
  recommendation: string;
  assumption?: string;
  firstBlocker?: string;
  nextAction: { title: string; url?: string };
  finishLine: string;
  launchNote?: string;
  keyQuestion?: string;
};

export function selectPath(r: ReportVersion, choices?: Record<string, string>): Path {
  const paths = computePaths(r);
  return (
    (choices && paths.find((p) => pathMatches(p, choices))) ||
    paths.find((p) => pathMatches(p, r.defaultChoices)) ||
    paths[0]
  );
}

const NO_OAUTH = new Set(["api-keys-only", "no-public-api"]);

export function chooseRoute(r: ReportVersion, choices?: Record<string, string>): Route {
  const app = r.app.name;
  const paths = computePaths(r);
  const path = selectPath(r, choices);
  const firstYouStep = path.steps.find((s) => s.lane === "you");
  const base = {
    pathId: path.id,
    finishLine: FINISH_LINE,
    keyQuestion: r.keyQuestion,
    assumption: !r.intent && r.assumedIntent ? `Assuming your agent will: ${r.assumedIntent}.` : undefined,
  };

  const publicPaths = paths.filter((p) => p.choices.audience !== "testing");
  const hardest = publicPaths[publicPaths.length - 1];
  const extra = hardest ? hardest.requirements.filter((q) => !path.requirements.some((x) => x.id === q.id)) : [];
  const launchNote = extra.length
    ? `Before a full public launch, also plan for: ${extra.map((q) => q.name).join(", ")}.`
    : undefined;

  if (NO_OAUTH.has(r.status.launch) && NO_OAUTH.has(r.status.testing)) {
    return {
      ...base,
      case: "no-oauth",
      recommendation:
        r.status.launch === "api-keys-only"
          ? `${app} doesn't offer OAuth for outside developers. Your users connect with API keys instead.`
          : `${app} doesn't offer a public API for outside developers.`,
      nextAction: firstYouStep ? { title: firstYouStep.title, url: firstYouStep.url } : { title: "Contact the provider" },
    };
  }

  if (r.composio.managed === "yes" && r.composio.coversIntent !== "no") {
    const caveat = r.composio.coversIntent === "unknown" ? " Check that its scopes cover what you need." : "";
    return {
      ...base,
      case: "A",
      recommendation: `You can start today with no OAuth setup. Composio already runs an OAuth app for ${app}. Connect a test user and run one action in about 10 minutes.${caveat}`,
      nextAction: { title: `Create a ${app} auth config in Composio using managed auth, connect a test user, and run one action.` },
      launchNote,
    };
  }

  return {
    ...base,
    case: r.composio.managed === "yes" ? "A2" : "B",
    recommendation:
      r.composio.managed === "yes"
        ? `Composio has a managed app for ${app}, but it can't do what you need. You need your own.`
        : `You need your own ${app} OAuth app; Composio has no managed app for it.`,
    firstBlocker: path.requirements[0]?.name,
    nextAction: firstYouStep ? { title: firstYouStep.title, url: firstYouStep.url } : { title: "Create an app in the provider's developer portal" },
    launchNote,
  };
}
