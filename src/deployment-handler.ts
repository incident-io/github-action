import * as core from "@actions/core";
import { Context } from "@actions/github/lib/context.js";
import { EventHandler, HandlerResult } from "./handlers.js";
import { ActionInputs, TemplateContext } from "./inputs.js";

/**
 * Use workflow if: conditions to control when alerts are dispatched.
 */
export class DeploymentHandler implements EventHandler {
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
    };

    core.debug(`Deployment context: ${JSON.stringify(context)}`);

    return {
      context,
      sourceUrl: (deploymentStatus?.target_url as string) ?? undefined,
    };
  }
}
