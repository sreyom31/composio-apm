import { beforeEach, describe, expect, test } from "vitest";
import { GET as guideGET } from "@/app/api/guides/[slug]/route";
import { GET as reportGET } from "@/app/api/reports/[reportId]/route";
import { createMemoryStore } from "@/lib/store/memory";
import { ReportVersionSchema } from "@/lib/report/schema";
import googleJson from "../../fixtures/google.json";

const google = { ...ReportVersionSchema.parse(googleJson), id: "r_test12345" };
const g = globalThis as unknown as { __store?: unknown };

beforeEach(async () => {
  const store = createMemoryStore();
  await store.saveVersion(google);
  g.__store = store;
});

const req = (url: string) => new Request(url);

describe("JSON endpoints", () => {
  test("guides route strips .json and source text", async () => {
    const res = await guideGET(req("http://x/api/guides/gmail.json"), { params: Promise.resolve({ slug: "gmail.json" }) });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.id).toBe("r_test12345");
    for (const s of body.sources) expect(s.text).toBeUndefined();
  });

  test("unknown slug is 404", async () => {
    const res = await guideGET(req("http://x/api/guides/nope"), { params: Promise.resolve({ slug: "nope" }) });
    expect(res.status).toBe(404);
  });

  test("report route returns a specific version", async () => {
    const res = await reportGET(req("http://x/api/reports/r_test12345"), { params: Promise.resolve({ reportId: "r_test12345" }) });
    expect(res.status).toBe(200);
    expect((await res.json()).app.slug).toBe("gmail");
  });
});
