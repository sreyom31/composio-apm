import { computePaths, labelOf, pathMatches, type Path } from "./derive";
import { asClause, sentence } from "./format";
import type { Claim, ReportVersion } from "./schema";

export const FINISH_LINE =
  "You'll know it works when a second user (a different account or workspace) authorizes through your Composio auth config and the action succeeds.";

/** Where auth configs are created; the link Composio's own toolkit pages use ("~" is the signed-in project). */
export const COMPOSIO_AUTH_CONFIGS_URL = "https://dashboard.composio.dev/~/project/auth-configs";
const COMPOSIO_CTA = "Open Composio auth configs";

/** "go": users can connect today. "own": register your own app. "ask": unconfirmed, ask the provider. "blocked": no OAuth route. */
export type Verdict = { tone: "go" | "own" | "ask" | "blocked"; title: string; detail: string };

export type Route = {
  /** "key": Composio connects the app with API keys only, so no OAuth app is needed. */
  case: "A" | "A2" | "B" | "key" | "no-oauth" | "unconfirmed";
  pathId: string;
  recommendation: string;
  /** The same answer for a skimmer: a headline of a few words and one supporting line. */
  verdict: Verdict;
  assumption?: string;
  firstBlocker?: string;
  /** The one thing to do first. `cta` labels the button when the link isn't the provider's own page. */
  nextAction: { title: string; url?: string; cta?: string };
  finishLine: string;
  launchNote?: string;
  keyQuestion?: string;
  /** Set when Composio also accepts an API key, which can skip the OAuth app entirely. */
  keyOption?: string;
  /** Set when the route leans on community reports or unverified claims (spec 9). */
  caution?: string;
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
const KEY_SCHEMES = new Set(["API_KEY", "BEARER_TOKEN"]);

/** How Composio can connect the app: by OAuth, by a key the user pastes, or both. Unknown on older guides. */
function composioAuth(r: { composio: { authSchemes?: string[] } }): { oauth: boolean; key: boolean } | undefined {
  const schemes = r.composio.authSchemes;
  if (!schemes?.length) return undefined;
  return { oauth: schemes.some((s) => /^OAUTH/.test(s)), key: schemes.some((s) => KEY_SCHEMES.has(s)) };
}

/** "a Gmail", "an OpenAI". */
function aOrAn(name: string): string {
  return `${/^[aeiou]/i.test(name) ? "an" : "a"} ${name}`;
}

/** Routes where the developer can start without registering an OAuth app. */
export function startsWithoutOwnApp(route: Route): boolean {
  return route.case === "A" || route.case === "key";
}

function cautionFor(r: ReportVersion, path: Path): string | undefined {
  const claims: Claim[] = [];
  path.steps.forEach((s) => claims.push(s.why));
  for (const q of path.requirements) {
    if (q.condition) claims.push(q.condition);
    if (q.cost) claims.push(q.cost);
  }
  const weak = claims.filter((c) => c.launchCritical && !["tested", "documented"].includes(labelOf(c, r.sources)));
  return weak.length ? "Parts of this route rest on community reports or unverified estimates, not official docs. Check the labelled steps below." : undefined;
}

export function chooseRoute(r: ReportVersion, choices?: Record<string, string>): Route {
  const app = r.app.name;
  const paths = computePaths(r);
  const path = selectPath(r, choices);
  const firstYouStep = path.steps.find((s) => s.lane === "you");
  const base = {
    pathId: path.id,
    finishLine: FINISH_LINE,
    keyQuestion: r.keyQuestion,
    assumption: !r.intent && r.assumedIntent ? `Assuming your agent will ${asClause(r.assumedIntent)}.` : undefined,
  };

  const auth = composioAuth(r);
  if (auth?.key && !auth.oauth) {
    return {
      ...base,
      case: "key",
      verdict: { tone: "go", title: "Your users can connect today", detail: `About 10 min with an API key each user pastes. No OAuth app to register, no review.` },
      recommendation: `Composio connects ${app} with an API key, not OAuth. Each of your users creates a key in ${app} and pastes it when they connect, so there's no OAuth app to register and no review. The OAuth details below only matter if you connect ${app} some other way.`,
      nextAction: {
        title: `Create ${aOrAn(app)} auth config in Composio using API key auth, connect a test user with their own key, and run one action.`,
        url: COMPOSIO_AUTH_CONFIGS_URL,
        cta: COMPOSIO_CTA,
      },
    };
  }
  const keyOption =
    auth?.key && auth.oauth
      ? `Composio also accepts an API key for ${app}. If each of your users can create their own key, that skips the OAuth app and any review.`
      : undefined;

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
      verdict:
        r.status.launch === "api-keys-only"
          ? { tone: "blocked", title: `${app} has no OAuth for outside developers`, detail: "Your users connect with API keys instead." }
          : { tone: "blocked", title: `${app} has no public API for outside developers`, detail: "Contact the provider before you plan around it." },
      recommendation:
        r.status.launch === "api-keys-only"
          ? `${app} doesn't offer OAuth for outside developers. Your users connect with API keys instead.`
          : `${app} doesn't offer a public API for outside developers.`,
      nextAction: firstYouStep ? { title: firstYouStep.title, url: firstYouStep.url } : { title: "Contact the provider" },
    };
  }

  if (r.status.launch === "unconfirmed" && r.status.testing === "unconfirmed") {
    return {
      ...base,
      case: "unconfirmed",
      keyOption,
      verdict: { tone: "ask", title: `Not confirmed: can outside developers register ${app} OAuth apps?`, detail: "Ask the provider before you plan around it." },
      recommendation: `We couldn't confirm that ${app} lets outside developers register OAuth apps. Ask before you plan around it.`,
      nextAction: {
        title: `Ask ${app}'s developer support: can third-party developers register OAuth apps, which permissions need review, and how long does approval take?`,
      },
      caution: cautionFor(r, path),
    };
  }

  if (r.composio.managed === "yes" && r.composio.coversIntent !== "no") {
    const caveat = r.composio.coversIntent === "unknown" ? " Check that its scopes cover what you need." : "";
    return {
      ...base,
      case: "A",
      verdict: { tone: "go", title: "Your users can connect today", detail: `About 10 min on Composio's ${app} app. Nothing to register.${caveat}` },
      recommendation: `You can start today with no OAuth setup. Composio already runs an OAuth app for ${app}. Connect a test user and run one action in about 10 minutes.${caveat}`,
      nextAction: {
        title: `Create ${aOrAn(app)} auth config in Composio using managed auth, connect a test user, and run one action.`,
        url: COMPOSIO_AUTH_CONFIGS_URL,
        cta: COMPOSIO_CTA,
      },
      launchNote,
    };
  }

  const partner = r.status.launch === "partner-only";
  const own =
    r.composio.managed === "yes"
      ? `Composio has a managed app for ${app}, but it can't do what you need. You need your own.`
      : r.composio.managed === "no"
        ? `You need your own ${app} OAuth app.`
        : `We couldn't confirm whether Composio runs a managed app for ${app} (check Composio's managed-auth directory). If it doesn't, you need your own OAuth app.`;
  return {
    ...base,
    case: r.composio.managed === "yes" ? "A2" : "B",
    verdict: {
      tone: "own",
      title: `You need your own ${app} OAuth app`,
      detail: partner
        ? "Public use needs partner approval. Build and test first, and apply to the partner programme early."
        : r.composio.managed === "yes"
          ? "Composio's managed app can't do what you need."
          : r.composio.managed === "unknown"
            ? "We couldn't reach Composio to check for a managed app."
            : "",
    },
    keyOption,
    caution: cautionFor(r, path),
    recommendation: partner
      ? `${own} Public use of ${app}'s API needs partner approval: you can build and test first, but apply to their partner programme early.`
      : own,
    firstBlocker: path.requirements[0]?.name,
    nextAction: firstYouStep ? { title: firstYouStep.title, url: firstYouStep.url } : { title: "Create an app in the provider's developer portal" },
    launchNote,
  };
}

/** A headline for the skimmer; `detail` and the evidence on `claim` are what opens behind it. */
export type CustomerNote = { title: string; detail?: string; claim?: Claim; /** Where a line with no evidence label comes from. */ tag?: string };

/**
 * What the developer's own users will run into, for the first screen: these can undo a launch plan,
 * so they sit beside the first action instead of inside the steps.
 */
export function customerNotes(r: ReportVersion, route: Route): CustomerNote[] {
  const notes: CustomerNote[] = (r.customerNotes ?? []).map((n) => ({ title: n.title, detail: n.claim.text, claim: n.claim }));
  if (route.case === "A") {
    const consent = r.composio.outgrowReasons?.find((o) => o.relevant && /consent screen/i.test(o.reason));
    if (consent) {
      notes.push({
        tag: "Composio",
        title: "The consent screen shows Composio's app, not yours",
        detail: `On Composio's app, your users approve Composio's app, not one with your name.${consent.note ? ` ${sentence(consent.note)}` : ""}`,
      });
    }
  }
  if (route.launchNote) notes.push({ tag: "Launch", title: "A full public launch needs more than this path", detail: route.launchNote });
  return notes;
}

/**
 * What can honestly be said the moment the Composio check returns, before any research, as a route the
 * guide's own answer card can show. The live investigation shows it in the card the finished guide uses,
 * so the guide fills it in rather than replacing it.
 */
export function earlyRoute(app: { name: string; devSite?: string }, composio: { managed: "yes" | "no" | "unknown"; authSchemes?: string[] }): Route {
  const name = app.name;
  const auth = composioAuth({ composio });
  const base = { pathId: "", finishLine: FINISH_LINE };
  const docs: Route["nextAction"] = app.devSite
    ? { title: `Sign in to ${name}'s developer site. The steps appear here once the agent has read the docs.`, url: app.devSite }
    : { title: "The first step appears here once the agent has read the docs." };
  if (auth?.key && !auth.oauth) {
    const verdict: Verdict = { tone: "go", title: "Your users can likely connect today", detail: `Composio connects ${name} with an API key each user pastes. No OAuth app, no review.` };
    return {
      ...base,
      case: "key",
      verdict,
      recommendation: `${verdict.title}. ${verdict.detail}`,
      nextAction: { title: `Create ${aOrAn(name)} auth config in Composio using API key auth, connect a test user with their own key, and run one action.`, url: COMPOSIO_AUTH_CONFIGS_URL, cta: COMPOSIO_CTA },
    };
  }
  if (composio.managed === "yes") {
    const verdict: Verdict = { tone: "go", title: "Your users can likely connect today", detail: `Composio runs an OAuth app for ${name}. Nothing to register.` };
    return {
      ...base,
      case: "A",
      verdict,
      recommendation: `${verdict.title}. ${verdict.detail}`,
      nextAction: { title: `Create ${aOrAn(name)} auth config in Composio using managed auth, connect a test user, and run one action.`, url: COMPOSIO_AUTH_CONFIGS_URL, cta: COMPOSIO_CTA },
    };
  }
  const verdict: Verdict =
    composio.managed === "no"
      ? { tone: "own", title: `You'll need your own ${name} OAuth app`, detail: "Composio has no app for it. The steps and the wait come from the docs." }
      : { tone: "ask", title: `Not confirmed: does Composio run an app for ${name}?`, detail: "If it doesn't, you'll need your own OAuth app." };
  return { ...base, case: composio.managed === "no" ? "B" : "unconfirmed", verdict, recommendation: `${verdict.title}. ${verdict.detail}`, nextAction: docs };
}
