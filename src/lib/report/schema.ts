import { z } from "zod";

export const LabelSchema = z.enum(["tested", "documented", "community", "unverified"]);
export type Label = z.infer<typeof LabelSchema>;

export const LinkResultSchema = z.object({
  ok: z.boolean(),
  status: z.number().optional(),
  checkedAt: z.string(),
});
export type LinkResult = z.infer<typeof LinkResultSchema>;

/** One fetched page in the run's source registry (spec 8). */
export const SourceRecordSchema = z.object({
  id: z.string(),
  url: z.string(),
  title: z.string().optional(),
  kind: z.enum(["official", "community"]),
  fetchedAt: z.string(),
  postedAt: z.string().optional(),
  text: z.string(),
  link: LinkResultSchema.optional(),
});
export type SourceRecord = z.infer<typeof SourceRecordSchema>;

export const EvidenceSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("source"), sourceId: z.string(), quote: z.string() }),
  z.object({
    kind: z.literal("tested"),
    what: z.string(),
    observed: z.string(),
    at: z.string(),
    performedBy: z.enum(["agent", "human"]),
  }),
]);
export type Evidence = z.infer<typeof EvidenceSchema>;

export const ClaimSchema = z.object({
  text: z.string(),
  conditions: z.string().optional(),
  launchCritical: z.boolean(),
  evidence: z.array(EvidenceSchema),
});
export type Claim = z.infer<typeof ClaimSchema>;

export const RangeSchema = z.union([
  z.literal("unknown"),
  z.object({ min: z.number().nonnegative(), max: z.number().nonnegative() }),
]);
export type Range = z.infer<typeof RangeSchema>;

export const OptionSchema = z.object({
  id: z.string(),
  type: z.enum(["audience", "capability", "scale"]),
  label: z.string(),
  choices: z
    .array(z.object({ id: z.string(), label: z.string(), scopes: z.array(z.string()).optional() }))
    .min(1),
});
export type Option = z.infer<typeof OptionSchema>;

export const StepSchema = z.object({
  id: z.string(),
  title: z.string(),
  why: ClaimSchema,
  lane: z.enum(["agent", "you"]),
  humanReason: z.string().optional(),
  url: z.string().optional(),
  whatYoullSee: z.string().optional(),
  handsOnMinutes: RangeSchema,
  waitDays: RangeSchema.optional(),
  dependsOn: z.array(z.string()).optional(),
});
export type Step = z.infer<typeof StepSchema>;

export const StageStatusSchema = z.enum([
  "self-serve",
  "requires-review",
  "partner-only",
  "api-keys-only",
  "no-public-api",
  "unconfirmed",
]);
export type StageStatus = z.infer<typeof StageStatusSchema>;

/** Shown in the UI as "what blocks you". */
export const RequirementSchema = z.object({
  id: z.string(),
  name: z.string(),
  trigger: z.record(z.string(), z.array(z.string())),
  condition: ClaimSchema.optional(),
  steps: z.array(StepSchema),
  cost: ClaimSchema.optional(),
  rejectionReasons: z.array(ClaimSchema).optional(),
});
export type Requirement = z.infer<typeof RequirementSchema>;

export const CorrectionSchema = z.object({
  agentSaid: z.string(),
  foundInstead: z.string(),
  basis: EvidenceSchema,
  change: z.string(),
});
export type Correction = z.infer<typeof CorrectionSchema>;

/** A one-line headline a skimmer can take in, and the full statement with its evidence behind it. */
export const CustomerNoteSchema = z.object({ title: z.string(), claim: ClaimSchema });

export const UnknownSchema = z.object({
  question: z.string(),
  why: z.string(),
  howToSettle: z.string(),
});
export type Unknown = z.infer<typeof UnknownSchema>;

export const ComposioInfoSchema = z.object({
  managed: z.enum(["yes", "no", "unknown"]),
  toolkitSlug: z.string().optional(),
  managedScopes: z.array(z.string()).optional(),
  /** Every auth method Composio can connect the app with (OAUTH2, API_KEY, …); absent on older guides. */
  authSchemes: z.array(z.string()).optional(),
  coversIntent: z.enum(["yes", "no", "unknown"]),
  outgrowReasons: z
    .array(z.object({ reason: z.string(), relevant: z.boolean(), note: z.string().optional() }))
    .optional(),
});
export type ComposioInfo = z.infer<typeof ComposioInfoSchema>;

export const AppInfoSchema = z.object({
  name: z.string(),
  slug: z.string(),
  domain: z.string(),
  devSite: z.string().optional(),
});
export type AppInfo = z.infer<typeof AppInfoSchema>;

export const ReportVersionSchema = z.object({
  id: z.string(),
  createdAt: z.string(),
  complete: z.boolean(),
  seeded: z.boolean(),
  app: AppInfoSchema,
  intent: z.string().optional(),
  assumedIntent: z.string().optional(),
  status: z.object({ testing: StageStatusSchema, launch: StageStatusSchema }),
  composio: ComposioInfoSchema,
  options: z.array(OptionSchema),
  defaultChoices: z.record(z.string(), z.string()),
  keyQuestion: z.string().optional(),
  baseSteps: z.array(StepSchema),
  requirements: z.array(RequirementSchema),
  registrationSheet: z.array(
    z.object({ field: z.string(), value: z.string(), note: z.string().optional() }),
  ),
  artifacts: z.array(z.object({ kind: z.string(), title: z.string(), content: z.string() })),
  unknowns: z.array(UnknownSchema),
  /** What the developer's own users will run into. Written by hand on checked guides; shown on the first screen. */
  customerNotes: z.array(CustomerNoteSchema).optional(),
  corrections: z.array(CorrectionSchema).optional(),
  sources: z.array(SourceRecordSchema),
  confidence: z.enum(["high", "medium", "low"]),
});
export type ReportVersion = z.infer<typeof ReportVersionSchema>;

/** What the model writes in the "write the guide" stage (Task 12). */
export const ReportDraftSchema = ReportVersionSchema.omit({
  id: true,
  createdAt: true,
  complete: true,
  seeded: true,
  sources: true,
  customerNotes: true,
  corrections: true,
});
export type ReportDraft = z.infer<typeof ReportDraftSchema>;
