import * as core from "@actions/core";
import { Context } from "@actions/github/lib/context.js";
import { EventHandler, HandlerResult } from "./handlers.js";
import { ActionInputs, TemplateContext } from "./inputs.js";

/**
 * Handler for deployment failure events
 *
 * Processes deployment_status events and dispatches alerts for failures.
 */
export class DeploymentHandler implements EventHandler {
  canHandle(triggerType: string, githubContext: Context): boolean {
    return (
      (triggerType === "auto" || triggerType === "deployment") &&
      githubContext.eventName === "deployment_status"
    );
  }

  async handle(
    inputs: ActionInputs,
    githubContext: Context,
  ): Promise<HandlerResult> {
    core.debug("Processing deployment event");

    const { payload, repo, sha, ref, actor } = githubContext;

    const deployment = payload.deployment as
      | Record<string, unknown>
      | undefined;
    const deploymentStatus = payload.deployment_status as
      | Record<string, unknown>
      | undefined;

    const state = (deploymentStatus?.state as string) ?? "unknown";
    const environment = (deployment?.environment as string) ?? "unknown";

    const context: TemplateContext = {
      repo: `${repo.owner}/${repo.repo}`,
      owner: repo.owner,
      actor,
      event: "deployment_status",
      severity: state === "failure" ? "error" : "warning",
      ref: ref ?? (deployment?.ref as string) ?? undefined,
      sha: sha ?? (deployment?.sha as string) ?? undefined,
      environment,
      deploymentState: state,
      deploymentUrl: (deploymentStatus?.target_url as string) ?? undefined,
      deploymentDescription: (deployment?.description as string) ?? undefined,
      ...inputs.templateVariables,
    };

    // Only dispatch for failed deployments
    const shouldDispatch = state === "failure" || state === "error";

    core.debug(`Deployment context: ${JSON.stringify(context)}`);
    core.debug(`Should dispatch: ${shouldDispatch}`);

    return {
      shouldDispatch,
      context,
      reason: shouldDispatch
        ? undefined
        : `Deployment state is "${state}", not "failure" or "error"`,
    };
  }
}
