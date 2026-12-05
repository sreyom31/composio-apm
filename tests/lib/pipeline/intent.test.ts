import { describe, expect, test } from "vitest";
import { mapIntent } from "@/lib/pipeline/intent";
import { ReportVersionSchema } from "@/lib/report/schema";
import googleJson from "../../fixtures/google.json";
import { scriptedModel, text } from "../../helpers/mock-model";

const google = ReportVersionSchema.parse(googleJson);
const answer = (v: object) => [text(JSON.stringify(v))];

describe("mapIntent", () => {
  test("returns valid choices", async () => {
    const { model } = scriptedModel([answer({ covered: true, choices: [{ option: "audience", choice: "public" }, { option: "capability", choice: "send-email" }] })]);
    expect(await mapIntent(google, "Send follow-up emails for customers", { model })).toEqual({ choices: { audience: "public", capability: "send-email" } });
  });

  test("retries an invalid choice id, then gives up", async () => {
    const { model, calls } = scriptedModel([answer({ covered: true, choices: [{ option: "capability", choice: "delete-everything" }] })]);
    expect(await mapIntent(google, "Delete mail", { model })).toEqual({ notCovered: true });
    expect(calls()).toBe(2);
  });

  test("passes through not covered", async () => {
    const { model } = scriptedModel([answer({ covered: false, choices: [] })]);
    expect(await mapIntent(google, "Manage Google Ads campaigns", { model })).toEqual({ notCovered: true });
  });
});
