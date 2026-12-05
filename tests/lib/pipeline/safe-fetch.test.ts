import { describe, expect, test } from "vitest";
import { isPrivateAddress, safeFetch, UnsafeUrlError } from "@/lib/pipeline/safe-fetch";

const publicDns = async () => [{ address: "93.184.216.34", family: 4 }];
const ok = (body = "hello", init: ResponseInit = {}): typeof fetch =>
  (async () => new Response(body, { status: 200, headers: { "content-type": "text/html" }, ...init })) as unknown as typeof fetch;

describe("isPrivateAddress", () => {
  test.each(["127.0.0.1", "10.1.2.3", "172.16.0.1", "192.168.1.1", "169.254.169.254", "0.0.0.0", "100.64.0.1", "::1", "fdaa::3", "fe80::1", "::ffff:127.0.0.1"])("%s is private", (a) => {
    expect(isPrivateAddress(a)).toBe(true);
  });
  test.each(["93.184.216.34", "8.8.8.8", "2606:4700::1111"])("%s is public", (a) => {
    expect(isPrivateAddress(a)).toBe(false);
  });
});

describe("safeFetch", () => {
  test("rejects non-http schemes", async () => {
    for (const u of ["file:///etc/passwd", "data:text/html,hi", "ftp://x.test/a"]) {
      await expect(safeFetch(u, {}, { fetch: ok(), lookup: publicDns })).rejects.toBeInstanceOf(UnsafeUrlError);
    }
  });

  test("rejects localhost, .internal and private IP literals", async () => {
    for (const u of ["http://localhost:3000/", "http://my-app.internal/", "http://127.0.0.1/", "http://[::1]/", "http://169.254.169.254/latest/meta-data"]) {
      await expect(safeFetch(u, {}, { fetch: ok(), lookup: publicDns })).rejects.toBeInstanceOf(UnsafeUrlError);
    }
  });

  test("rejects hosts that resolve to private addresses", async () => {
    const lookup = async () => [{ address: "10.0.0.5", family: 4 }];
    await expect(safeFetch("https://sneaky.example/", {}, { fetch: ok(), lookup })).rejects.toBeInstanceOf(UnsafeUrlError);
  });

  test("checks every redirect hop", async () => {
    const f = (async (url: string) =>
      url.startsWith("https://good.example")
        ? new Response("", { status: 302, headers: { location: "http://127.0.0.1/admin" } })
        : new Response("secret", { status: 200 })) as unknown as typeof fetch;
    await expect(safeFetch("https://good.example/start", {}, { fetch: f, lookup: publicDns })).rejects.toBeInstanceOf(UnsafeUrlError);
  });

  test("follows safe redirects", async () => {
    const f = (async (url: string) =>
      url.endsWith("/start") ? new Response("", { status: 301, headers: { location: "/final" } }) : new Response("done", { status: 200 })) as unknown as typeof fetch;
    const res = await safeFetch("https://good.example/start", {}, { fetch: f, lookup: publicDns });
    expect(res.url).toBe("https://good.example/final");
    expect(await res.text()).toBe("done");
  });
});
