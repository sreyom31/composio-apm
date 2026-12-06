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

/** Stage 2: does Composio run a managed OAuth app for this toolkit? Never throws. */
export async function checkComposio(app: ResolvedApp, deps: { fetch: typeof fetch; apiKey?: string }): Promise<ComposioResult> {
  if (!deps.apiKey) return { managed: "unknown", note: DIRECTORY_NOTE };
  const candidates = [...new Set([app.slug.replace(/-/g, ""), app.slug.replace(/-/g, "_"), app.slug, slugify(app.name).replace(/-/g, "")])];
  for (const slug of candidates) {
    try {
      const res = await deps.fetch(`${API}/${encodeURIComponent(slug)}`, {
        headers: { "x-api-key": deps.apiKey },
        signal: AbortSignal.timeout(5000),
      });
      if (res.status === 404 || res.status === 400) continue;
      if (!res.ok) return { managed: "unknown", note: DIRECTORY_NOTE };
      const t = (await res.json()) as ToolkitResponse;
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
    } catch {
      return { managed: "unknown", note: DIRECTORY_NOTE };
    }
  }
  return { managed: "unknown", note: DIRECTORY_NOTE };
}
