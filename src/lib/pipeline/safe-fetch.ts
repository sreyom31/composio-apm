import { lookup as dnsLookup } from "node:dns/promises";
import { isIP } from "node:net";

export type Lookup = (host: string) => Promise<{ address: string; family: number }[]>;
export class UnsafeUrlError extends Error {}

const MAX_REDIRECTS = 5;
export const MAX_BODY_BYTES = 2_000_000;

const defaultLookup: Lookup = (host) => dnsLookup(host, { all: true, verbatim: true });

function v4Private(a: string): boolean {
  const [x, y] = a.split(".").map(Number);
  return (
    x === 0 || x === 10 || x === 127 || x >= 224 ||
    (x === 100 && y >= 64 && y <= 127) ||
    (x === 169 && y === 254) ||
    (x === 172 && y >= 16 && y <= 31) ||
    (x === 192 && y === 168) ||
    (x === 192 && y === 0) ||
    (x === 198 && (y === 18 || y === 19))
  );
}

/** Loopback, private, link-local, CGNAT, ULA (incl. Fly's fdaa::/16), multicast and mapped forms. */
export function isPrivateAddress(address: string): boolean {
  const a = address.toLowerCase().replace(/^\[|\]$/g, "");
  if (isIP(a) === 4) return v4Private(a);
  if (isIP(a) !== 6) return true;
  if (a === "::" || a === "::1") return true;
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(a);
  if (mapped) return v4Private(mapped[1]);
  const first = parseInt(a.split(":")[0] || "0", 16);
  return (first & 0xfe00) === 0xfc00 || (first & 0xffc0) === 0xfe80 || (first & 0xff00) === 0xff00 || a.startsWith("64:ff9b:");
}

/** Throws UnsafeUrlError unless the URL is http(s) and every address it resolves to is public. */
export async function assertSafeUrl(raw: string, lookup: Lookup = defaultLookup): Promise<URL> {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new UnsafeUrlError("not a URL");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") throw new UnsafeUrlError("only http and https are allowed");
  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (host === "localhost" || /\.(localhost|internal|local)$/.test(host)) throw new UnsafeUrlError("internal host");
  if (isIP(host)) {
    if (isPrivateAddress(host)) throw new UnsafeUrlError("private address");
    return url;
  }
  let addrs: { address: string }[];
  try {
    addrs = await lookup(host);
  } catch {
    throw new UnsafeUrlError("host doesn't resolve");
  }
  if (!addrs.length || addrs.some((a) => isPrivateAddress(a.address))) throw new UnsafeUrlError("resolves to a private address");
  return url;
}

/** fetch() for model-chosen URLs: public http(s) only, redirects followed by hand and checked per hop. */
export async function safeFetch(raw: string, init: RequestInit, deps: { fetch: typeof fetch; lookup?: Lookup }): Promise<Response> {
  let current = raw;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const url = await assertSafeUrl(current, deps.lookup);
    const res = await deps.fetch(url.toString(), { ...init, redirect: "manual" });
    const location = res.headers.get("location");
    if (res.status >= 300 && res.status < 400 && location) {
      current = new URL(location, url).toString();
      continue;
    }
    Object.defineProperty(res, "url", { value: url.toString() });
    return res;
  }
  throw new UnsafeUrlError("too many redirects");
}

/** Read at most maxBytes of a body as text. */
export async function readLimitedText(res: Response, maxBytes = MAX_BODY_BYTES): Promise<string> {
  if (!res.body) return "";
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    size += value.byteLength;
    if (size >= maxBytes) {
      await reader.cancel().catch(() => undefined);
      break;
    }
  }
  const all = new Uint8Array(Math.min(size, maxBytes));
  let off = 0;
  for (const c of chunks) {
    const take = Math.min(c.byteLength, all.length - off);
    all.set(c.subarray(0, take), off);
    off += take;
    if (off >= all.length) break;
  }
  return new TextDecoder().decode(all);
}
