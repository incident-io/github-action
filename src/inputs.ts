import { z } from "zod";

export type IncidentAlertStatus = "firing" | "resolved";

export const ActionInputsSchema = z.object({
  apiKey: z.string().min(1, "api-key is required"),
  alertSourceId: z.string().min(1, "alert-source-id is required"),
  alertTitle: z.string().min(1, "alert-title is required"),
  alertDescription: z.string().optional().default(""),
  severity: z.string().default("info"),
  customFields: z.record(z.unknown()).catch({}),
  deduplicationKey: z.string().optional().default(""),
  incidentAlertStatus: z.enum(["firing", "resolved"]).default("firing"),
  sourceUrl: z.string().optional().default(""),
});

export type ActionInputs = z.infer<typeof ActionInputsSchema>;

export interface ActionOutputs {
  alertId?: string;
  alertUrl?: string;
}

export interface TemplateContext {
  repo: string;
  owner: string;
  actor: string;
  event: string;
  severity: string;
  ref?: string;
  sha?: string;
  workflow?: string;
  job?: string;
  runId?: string;
  runNumber?: string;
  [key: string]: string | undefined;
}
