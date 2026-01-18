import * as core from "@actions/core";
import { ActionInputs, ActionInputsSchema } from "./inputs.js";

export function getAndValidateInputs(): ActionInputs {
  const rawInputs = {
    apiKey: core.getInput("api-key", { required: true }),
    alertSourceId: core.getInput("alert-source-id", {
      required: true,
    }),
    alertTitle: core.getInput("alert-title", { required: true }),
    alertDescription: core.getInput("alert-description"),
    severity: core.getInput("severity") || "info",
    customFields: parseJsonInput("custom-fields", {}),
    deduplicationKey: core.getInput("deduplication-key"),
    incidentAlertStatus: core.getInput("alert-status") || "firing",
    sourceUrl: core.getInput("source-url"),
  };

  try {
    return ActionInputsSchema.parse(rawInputs);
  } catch (error) {
    if (error instanceof Error) {
      throw new Error(`Invalid action inputs: ${error.message}`);
    }
    throw new Error("Invalid action inputs");
  }
}

function parseJsonInput<T>(inputName: string, defaultValue: T): T {
  const input = core.getInput(inputName);

  if (!input) {
    return defaultValue;
  }

  try {
    return JSON.parse(input) as T;
  } catch (error) {
    core.warning(
      `Failed to parse ${inputName} as JSON: ${error instanceof Error ? error.message : String(error)}. Using default value.`,
    );
    return defaultValue;
  }
}

export function validateEnvironment(variables: string[]): void {
  const missing = variables.filter((v) => !process.env[v]);

  if (missing.length > 0) {
    throw new Error(
      `Missing required environment variables: ${missing.join(", ")}`,
    );
  }
}

export function isValidUrl(url: string): boolean {
  try {
    new URL(url);
    return true;
  } catch {
    return false;
  }
}
