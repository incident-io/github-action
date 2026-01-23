import * as core from "@actions/core";
import { ActionInputs, ActionInputsSchema } from "./inputs.js";

/**
 * Reads and validates action inputs from the GitHub Actions environment
 *
 * @returns Validated action inputs
 * @throws Error if inputs are invalid
 */
export function getAndValidateInputs(): ActionInputs {
  const rawInputs = {
    apiKey: core.getInput("api-key", { required: true }),
    alertSourceId: core.getInput("alert-source-id", {
      required: true,
    }),
    alertTitle: core.getInput("alert-title", { required: true }),
    alertDescription: core.getInput("alert-description"),
    severity: core.getInput("severity") || "info",
    severityMapping: parseJsonInput("severity-mapping", {}),
    triggerType: core.getInput("trigger-type") || "auto",
    customFields: parseJsonInput("custom-fields", {}),
    deduplicationKey: core.getInput("deduplication-key"),
    eventFilters: parseJsonInput("event-filters", {}),
    templateVariables: parseJsonInput("template-variables", {}),
    incidentAlertStatus: core.getInput("alert-status") || "firing",
    notificationTag: core.getInput("notification-tag"),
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

/**
 * Parses a JSON input string with error handling
 *
 * @param inputName - Name of the input parameter
 * @param defaultValue - Default value if input is empty or invalid
 * @returns Parsed JSON object or default value
 */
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

/**
 * Validates that required environment variables are set
 *
 * @param variables - Array of required environment variable names
 * @throws Error if any required variables are missing
 */
export function validateEnvironment(variables: string[]): void {
  const missing = variables.filter((v) => !process.env[v]);

  if (missing.length > 0) {
    throw new Error(
      `Missing required environment variables: ${missing.join(", ")}`,
    );
  }
}

/**
 * Validates a URL string
 *
 * @param url - URL string to validate
 * @returns True if valid URL
 */
export function isValidUrl(url: string): boolean {
  try {
    new URL(url);
    return true;
  } catch {
    return false;
  }
}
