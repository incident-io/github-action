import * as core from "@actions/core";
import { Context } from "@actions/github/lib/context.js";
import { EventHandler, HandlerResult } from "./handlers.js";
import { ActionInputs, TemplateContext } from "./inputs.js";

/**
 * Handler for security vulnerability events
 *
 * Handles Dependabot alerts, code scanning alerts, and secret scanning alerts.
 */
export class SecurityHandler implements EventHandler {
  private static readonly SECURITY_EVENTS = [
    "dependabot_alert",
    "code_scanning_alert",
    "secret_scanning_alert",
    "security_advisory",
  ];

  canHandle(triggerType: string, githubContext: Context): boolean {
    return (
      (triggerType === "auto" || triggerType === "security") &&
      SecurityHandler.SECURITY_EVENTS.includes(githubContext.eventName)
    );
  }

  async handle(
    inputs: ActionInputs,
    githubContext: Context,
  ): Promise<HandlerResult> {
    core.debug(`Processing security event: ${githubContext.eventName}`);

    const { payload, repo, sha, ref, actor } = githubContext;

    // Extract alert details based on event type
    const alertDetails = this.extractAlertDetails(
      githubContext.eventName,
      payload,
    );

    const context: TemplateContext = {
      repo: `${repo.owner}/${repo.repo}`,
      owner: repo.owner,
      actor,
      event: githubContext.eventName,
      severity: this.mapSecuritySeverity(alertDetails.severity),
      ref: ref ?? undefined,
      sha: sha ?? undefined,
      alertType: alertDetails.type,
      alertSeverity: alertDetails.severity,
      alertState: alertDetails.state,
      alertUrl: alertDetails.url,
      ...inputs.templateVariables,
    };

    // Only dispatch for open/created alerts
    const shouldDispatch =
      alertDetails.action === "created" || alertDetails.state === "open";

    core.debug(`Security event context: ${JSON.stringify(context)}`);
    core.debug(`Should dispatch: ${shouldDispatch}`);

    return {
      shouldDispatch,
      context,
      reason: shouldDispatch
        ? undefined
        : `Alert action is "${alertDetails.action}" and state is "${alertDetails.state}"`,
    };
  }

  private extractAlertDetails(
    eventName: string,
    payload: Record<string, unknown>,
  ): {
    type: string;
    severity: string;
    state: string;
    action: string;
    url?: string;
  } {
    const action = (payload.action as string) ?? "unknown";

    switch (eventName) {
      case "dependabot_alert": {
        const alert = payload.alert as Record<string, unknown> | undefined;
        return {
          type: "Dependabot Alert",
          severity:
            ((alert?.security_advisory as Record<string, unknown>)
              ?.severity as string) ?? "medium",
          state: (alert?.state as string) ?? "unknown",
          action,
          url: (alert?.html_url as string) ?? undefined,
        };
      }

      case "code_scanning_alert": {
        const alert = payload.alert as Record<string, unknown> | undefined;
        return {
          type: "Code Scanning Alert",
          severity:
            ((alert?.rule as Record<string, unknown>)?.severity as string) ??
            "medium",
          state: (alert?.state as string) ?? "unknown",
          action,
          url: (alert?.html_url as string) ?? undefined,
        };
      }

      case "secret_scanning_alert": {
        const alert = payload.alert as Record<string, unknown> | undefined;
        return {
          type: "Secret Scanning Alert",
          severity: "critical", // Secrets are always critical
          state: (alert?.state as string) ?? "unknown",
          action,
          url: (alert?.html_url as string) ?? undefined,
        };
      }

      case "security_advisory": {
        const advisory = payload.security_advisory as
          | Record<string, unknown>
          | undefined;
        return {
          type: "Security Advisory",
          severity: (advisory?.severity as string) ?? "medium",
          state: "published",
          action,
          url: (advisory?.html_url as string) ?? undefined,
        };
      }

      default:
        return {
          type: "Unknown Security Alert",
          severity: "medium",
          state: "unknown",
          action,
        };
    }
  }

  private mapSecuritySeverity(severity: string): string {
    const severityMap: Record<string, string> = {
      critical: "critical",
      high: "error",
      medium: "warning",
      low: "info",
      moderate: "warning",
    };

    return severityMap[severity.toLowerCase()] ?? "warning";
  }
}
