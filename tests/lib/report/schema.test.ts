import { describe, expect, test } from "vitest";
import { EvidenceSchema, RangeSchema, ReportVersionSchema } from "@/lib/report/schema";
import google from "../../fixtures/google.json";
import xero from "../../fixtures/xero-like.json";

describe("report schema", () => {
  test("parses google fixture", () => {
    expect(() => ReportVersionSchema.parse(google)).not.toThrow();
  });

  test("parses xero-like fixture", () => {
    expect(() => ReportVersionSchema.parse(xero)).not.toThrow();
  });

  test("rejects unknown evidence kind", () => {
    expect(() => EvidenceSchema.parse({ kind: "rumour", sourceId: "S1", quote: "x" })).toThrow();
  });

  test("range accepts unknown", () => {
    expect(RangeSchema.parse("unknown")).toBe("unknown");
  });
});
