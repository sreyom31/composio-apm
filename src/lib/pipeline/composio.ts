import { slugify } from "./normalize";
import type { ResolvedApp } from "./resolve";

export type ComposioResult = {
  managed: "yes" | "no" | "unknown";
  toolkitSlug?: string;
  managedScopes?: string[];
  /** Every auth method Composio can connect this toolkit with, e.g. OAUTH2, API_KEY. */
  authSchemes?: string[];
  description?: string;
  categories?: string[];
  note?: string;
};

type ToolkitResponse = {
  slug: string;
  name: string;
  composio_managed_auth_schemes?: string[];
  auth_config_details?: { mode?: string }[];
  composio_managed_auth?: { is_default?: boolean; mode?: string; scopes?: { available?: string[] } }[];
  meta?: { description?: string; categories?: { name: string }[] };
};

const DIRECTORY_NOTE = "Check Composio's managed-auth directory: https://docs.composio.dev/toolkits/managed-auth";
const API = "https://backend.composio.dev/api/v3.1/toolkits";

const UNKNOWN: ComposioResult = { managed: "unknown", note: DIRECTORY_NOTE };
const letters = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

function fromToolkit(t: ToolkitResponse): ComposioResult {
  const oauthManaged = (t.composio_managed_auth_schemes ?? []).some((m) => m.toUpperCase().startsWith("OAUTH"));
  const app0 = t.composio_managed_auth?.find((a) => a.is_default) ?? t.composio_managed_auth?.[0];
  return {
    managed: oauthManaged ? "yes" : "no",
    toolkitSlug: t.slug,
    managedScopes: oauthManaged ? app0?.scopes?.available : undefined,
    authSchemes: [...new Set((t.auth_config_details ?? []).flatMap((a) => (a.mode ? [a.mode.toUpperCase()] : [])))],
    description: t.meta?.description,
    categories: t.meta?.categories?.map((c) => c.name),
  };
}

/**
 * Stage 2: does Composio run a managed OAuth app for this toolkit? Never throws.
 *
 * Three answers, kept apart: "yes"; "no" (the toolkit has no managed OAuth app, or Composio has no toolkit
 * for this app at all, in which case there is no toolkitSlug); and "unknown", only when the API couldn't
 * be asked. An app Composio simply doesn't have is a "no", not a "couldn't confirm".
 */
export async function checkComposio(app: ResolvedApp, deps: { fetch: typeof fetch; apiKey?: string }): Promise<ComposioResult> {
  if (!deps.apiKey) return UNKNOWN;
  const get = (url: string) => deps.fetch(url, { headers: { "x-api-key": deps.apiKey! }, signal: AbortSignal.timeout(5000) });
  const candidates = [...new Set([app.slug.replace(/-/g, ""), app.slug.replace(/-/g, "_"), app.slug, slugify(app.name).replace(/-/g, "")])];
  try {
    for (const slug of candidates) {
      const res = await get(`${API}/${encodeURIComponent(slug)}`);
      if (res.status === 404 || res.status === 400) continue;
      if (!res.ok) return UNKNOWN;
      return fromToolkit((await res.json()) as ToolkitResponse);
    }
    // No toolkit under any name we guessed. Ask the catalogue by name before saying there is none.
    const search = await get(`${API}?search=${encodeURIComponent(app.name)}&limit=20`);
    if (!search.ok) return UNKNOWN;
    const items = ((await search.json()) as { items?: { slug?: string; name?: string }[] }).items;
    if (!Array.isArray(items)) return UNKNOWN;
    const wanted = new Set([letters(app.name), letters(app.slug)]);
    const hit = items.find((i) => i.slug && (wanted.has(letters(i.slug)) || wanted.has(letters(i.name ?? ""))));
    if (!hit?.slug) return { managed: "no" };
    const res = await get(`${API}/${encodeURIComponent(hit.slug)}`);
    return res.ok ? fromToolkit((await res.json()) as ToolkitResponse) : UNKNOWN;
  } catch {
    return UNKNOWN;
  }
}
