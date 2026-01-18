import * as core from "@actions/core";

/**
 * Custom error class for action-specific errors
 */
export class ActionError extends Error {
  constructor(
    message: string,
    public readonly exitCode: number = 1,
    public readonly shouldReport: boolean = true,
  ) {
    super(message);
    this.name = "ActionError";
  }
}

/**
 * Handles errors in the action and provides user-friendly messages
 *
 * @param error - The error to handle
 */
export function handleActionError(error: unknown): never {
  if (error instanceof ActionError) {
    if (error.shouldReport) {
      core.setFailed(error.message);
    } else {
      core.info(error.message);
    }
    process.exit(error.exitCode);
  }

  if (error instanceof Error) {
    const message = enhanceErrorMessage(error);
    core.setFailed(message);
    process.exit(1);
  }

  core.setFailed(`Unknown error: ${String(error)}`);
  process.exit(1);
}

/**
 * Enhances error messages with helpful suggestions
 */
function enhanceErrorMessage(error: Error): string {
  const message = error.message;

  // API authentication errors
  if (message.includes("401") || message.includes("unauthorized")) {
    return `${message}

Suggestion: Check that your incident-api-key is correct and has the necessary permissions.`;
  }

  // API rate limiting
  if (message.includes("429") || message.includes("rate limit")) {
    return `${message}

Suggestion: You've hit the API rate limit. The action will automatically retry, but you may need to reduce the frequency of alerts.`;
  }

  // Network errors
  if (message.includes("ENOTFOUND") || message.includes("ECONNREFUSED")) {
    return `${message}

Suggestion: Check your network connection and ensure that api.incident.io is accessible from your runner.`;
  }

  // Template errors
  if (message.includes("template")) {
    return `${message}

Suggestion: Check your alert-title or alert-description for invalid template syntax. Variables should be in {{variable}} format.`;
  }

  // Validation errors
  if (message.includes("Invalid action inputs")) {
    return `${message}

Suggestion: Review the action inputs in your workflow file. Check the documentation for required formats.`;
  }

  return message;
}

/**
 * Type guard to check if error is an Error instance
 */
export function isError(error: unknown): error is Error {
  return error instanceof Error;
}

/**
 * Wraps an async function with error handling
 */
export function withErrorHandling<T>(fn: () => Promise<T>): Promise<T> {
  return fn().catch((error: unknown) => {
    handleActionError(error);
  });
}
