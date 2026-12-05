import fs from "node:fs";
import path from "node:path";
import { describe, expect, test } from "vitest";
import { loadTargets } from "@/lib/library";
import { ReportVersionSchema } from "@/lib/report/schema";

const root = path.join(__dirname, "../..");
const stress: string[] = JSON.parse(fs.readFileSync(path.join(root, "data/stress-test.json"), "utf8")).apps;
const seededDir = path.join(root, "data/seeded");
const seeded = fs
  .readdirSync(seededDir)
  .filter((f) => f.endsWith(".json"))
  .map((f) => ReportVersionSchema.parse(JSON.parse(fs.readFileSync(path.join(seededDir, f), "utf8"))));

describe("library data", () => {
  test("exactly 100 unique targets with every field", () => {
    const targets = loadTargets();
    expect(targets).toHaveLength(100);
    expect(new Set(targets.map((t) => t.slug)).size).toBe(100);
    for (const t of targets) {
      expect(t.slug).toMatch(/^[a-z0-9-]+$/);
      expect(t.name.length).toBeGreaterThan(0);
      expect(t.composioToolkit.length).toBeGreaterThan(0);
      expect(typeof t.managed).toBe("boolean");
    }
  });

  test("no stress-test app is seeded", () => {
    for (const v of seeded) expect(stress).not.toContain(v.app.slug);
  });

  test("seeded guides are library targets and parse", () => {
    const slugs = loadTargets().map((t) => t.slug);
    for (const v of seeded) {
      expect(slugs).toContain(v.app.slug);
      expect(v.seeded).toBe(true);
    }
  });
});
