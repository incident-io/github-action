import * as core from "@actions/core";
import { Context } from "@actions/github/lib/context.js";
import { EventHandler, HandlerResult } from "./handlers.js";
import { ActionInputs, TemplateContext } from "./inputs.js";

/**
 * Handler for critical pull request events
 *
 * Monitors PRs for specific labels or conditions that require immediate attention.
 */
export class PRHandler implements EventHandler {
  private static readonly CRITICAL_LABELS = [
    "critical",
    "security",
    "hotfix",
    "urgent",
    "incident",
  ];

  canHandle(triggerType: string, githubContext: Context): boolean {
    return (
      (triggerType === "auto" || triggerType === "pr") &&
      githubContext.eventName === "pull_request"
    );
  }

  async handle(
    inputs: ActionInputs,
    githubContext: Context,
  ): Promise<HandlerResult> {
    core.debug("Processing pull request event");

    const { payload, repo, sha, ref, actor } = githubContext;

    const pullRequest = payload.pull_request as
      | Record<string, unknown>
      | undefined;
    const action = payload.action;

    if (!pullRequest) {
      return {
        shouldDispatch: false,
        context: this.buildBasicContext(githubContext, inputs),
        reason: "No pull request data in payload",
      };
    }

    const labels = (
      (pullRequest.labels as Array<Record<string, unknown>>) ?? []
    ).map((label) => (label.name as string) ?? "");

    const hasCriticalLabel = labels.some((label) =>
      PRHandler.CRITICAL_LABELS.includes(label.toLowerCase()),
    );

    const context: TemplateContext = {
      repo: `${repo.owner}/${repo.repo}`,
      owner: repo.owner,
      actor,
      event: "pull_request",
      severity: hasCriticalLabel ? "error" : "warning",
      ref: ref ?? undefined,
      sha: sha ?? undefined,
      prNumber: (pullRequest.number as number)?.toString() ?? "unknown",
      prTitle: (pullRequest.title as string) ?? "Unknown PR",
      prState: (pullRequest.state as string) ?? "unknown",
      prUrl: (pullRequest.html_url as string) ?? undefined,
      prAction: action ?? "unknown",
      labels: labels.join(", "),
      ...inputs.templateVariables,
    };

    // Dispatch for critical labels on opened, labeled, or reopened actions
    const shouldDispatch =
      hasCriticalLabel &&
      (action === "opened" || action === "labeled" || action === "reopened");

    core.debug(`PR context: ${JSON.stringify(context)}`);
    core.debug(`Should dispatch: ${shouldDispatch}`);
    core.debug(`Critical label found: ${hasCriticalLabel}`);

    return {
      shouldDispatch,
      context,
      reason: shouldDispatch
        ? undefined
        : `PR does not have critical labels or action is "${action}"`,
    };
  }

  private buildBasicContext(
    githubContext: Context,
    inputs: ActionInputs,
  ): TemplateContext {
    return {
      repo: `${githubContext.repo.owner}/${githubContext.repo.repo}`,
      owner: githubContext.repo.owner,
      actor: githubContext.actor,
      event: githubContext.eventName,
      severity: inputs.severity,
      ...inputs.templateVariables,
    };
  }
}
