import { z } from "zod";

/**
 * Supported trigger types for the action
 */
export type TriggerType =
  | "auto"
  | "workflow"
  | "custom"
  | "security"
  | "deployment"
  | "pr";

/**
 * Supported severity levels
 */
export type SeverityLevel = "info" | "warning" | "error" | "critical";

/**
 * Alert status for incident.io API
 */
export type IncidentAlertStatus = "firing" | "resolved";

/**
 * Status of alert creation
 */
export type AlertStatus = "success" | "skipped" | "failed";

/**
 * Schema for action inputs validation
 */
export const ActionInputsSchema = z.object({
  apiKey: z.string().min(1, "api-key is required"),
  alertSourceId: z.string().min(1, "alert-source-id is required"),
  alertTitle: z.string().min(1, "alert-title is required"),
  alertDescription: z.string().optional().default(""),
  severity: z.enum(["info", "warning", "error", "critical"]).default("info"),
  severityMapping: z.record(z.string()).catch({}),
  triggerType: z
    .enum(["auto", "workflow", "custom", "security", "deployment", "pr"])
    .default("auto"),
  customFields: z.record(z.unknown()).catch({}),
  deduplicationKey: z.string().optional().default(""),
  eventFilters: z.record(z.unknown()).catch({}),
  templateVariables: z.record(z.string()).catch({}),
  incidentAlertStatus: z.enum(["firing", "resolved"]).default("firing"),
  notificationTag: z.string().optional().default(""),
});

/**
 * Validated action inputs
 */
export type ActionInputs = z.infer<typeof ActionInputsSchema>;

/**
 * Action outputs to be set
 */
export interface ActionOutputs {
  alertId?: string;
  alertUrl?: string;
  alertStatus: AlertStatus;
}

/**
 * Template context with all available variables
 */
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

/**
 * Event filter configuration
 */
export interface EventFilter {
  labels?: string[];
  branches?: string[];
  severities?: string[];
  events?: string[];
}

/**
 * Severity mapping configuration
 */
export type SeverityMapping = Record<string, string>;
