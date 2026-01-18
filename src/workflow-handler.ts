import * as core from "@actions/core";
import { Context } from "@actions/github/lib/context.js";
import { EventHandler, HandlerResult } from "./handlers.js";
import { ActionInputs, TemplateContext } from "./inputs.js";

/**
 * Handler for workflow failure events
 *
 * Extracts context from failed GitHub Actions workflows, jobs, and steps.
 */
export class WorkflowHandler implements EventHandler {
  canHandle(triggerType: string, githubContext: Context): boolean {
    return (
      (triggerType === "auto" || triggerType === "workflow") &&
      githubContext.eventName === "workflow_run"
    );
  }

  async handle(
    inputs: ActionInputs,
    githubContext: Context,
  ): Promise<HandlerResult> {
    core.debug("Processing workflow event");

    const { payload, repo, sha, ref, workflow, runId, runNumber, actor } =
      githubContext;

    // Extract workflow run status
    const workflowRun = payload.workflow_run as
      | Record<string, unknown>
      | undefined;
    const conclusion = workflowRun?.conclusion as string | undefined;

    // Only dispatch alert for failed workflows
    if (conclusion !== "failure") {
      return {
        shouldDispatch: false,
        context: this.buildContext(githubContext),
        reason: `Workflow conclusion is "${conclusion}", not "failure"`,
      };
    }

    const context: TemplateContext = {
      repo: `${repo.owner}/${repo.repo}`,
      owner: repo.owner,
      actor,
      event: "workflow_run",
      severity: inputs.severity,
      ref: ref ?? undefined,
      sha: sha ?? undefined,
      workflow: workflow ?? "unknown",
      job: "N/A",
      runId: runId.toString(),
      runNumber: runNumber.toString(),
      ...inputs.templateVariables,
    };

    core.debug(`Workflow context: ${JSON.stringify(context)}`);

    return {
      shouldDispatch: true,
      context,
    };
  }

  private buildContext(githubContext: Context): TemplateContext {
    return {
      repo: `${githubContext.repo.owner}/${githubContext.repo.repo}`,
      owner: githubContext.repo.owner,
      actor: githubContext.actor,
      event: githubContext.eventName,
      severity: "info",
      ref: githubContext.ref ?? undefined,
      sha: githubContext.sha ?? undefined,
      workflow: githubContext.workflow ?? undefined,
      runId: githubContext.runId.toString(),
      runNumber: githubContext.runNumber.toString(),
    };
  }
}
