import * as core from "@actions/core";
import { Context } from "@actions/github/lib/context.js";
import { EventHandler, HandlerResult } from "./handlers.js";
import { ActionInputs, TemplateContext } from "./inputs.js";

/**
 * Fallback handler for events not handled by specialized handlers.
 */
export class GenericHandler implements EventHandler {
  async handle(
    inputs: ActionInputs,
    githubContext: Context,
  ): Promise<HandlerResult> {
    core.debug("Processing generic event");

    const context: TemplateContext = {
      repo: `${githubContext.repo.owner}/${githubContext.repo.repo}`,
      owner: githubContext.repo.owner,
      actor: githubContext.actor,
      event: githubContext.eventName,
      severity: inputs.severity,
      ref: githubContext.ref ?? undefined,
      sha: githubContext.sha ?? undefined,
      workflow: githubContext.workflow ?? undefined,
      job: githubContext.job ?? undefined,
      runId: githubContext.runId.toString(),
      runNumber: githubContext.runNumber.toString(),
    };

    core.debug(`Generic event context: ${JSON.stringify(context)}`);

    return {
      context,
    };
  }
}
