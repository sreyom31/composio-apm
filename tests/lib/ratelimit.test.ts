import { describe, expect, test } from "vitest";
import { createMemoryLimiter } from "@/lib/ratelimit";

describe("rate limit", () => {
  test("allows 10 runs per hour per ip", async () => {
    let now = 0;
    const limiter = createMemoryLimiter({ limit: 10, windowMs: 3_600_000, now: () => now });
    for (let i = 0; i < 10; i++) expect(await limiter("1.1.1.1")).toBe(true);
    expect(await limiter("1.1.1.1")).toBe(false);
    expect(await limiter("2.2.2.2")).toBe(true);
    now = 3_600_001;
    expect(await limiter("1.1.1.1")).toBe(true);
  });
});
