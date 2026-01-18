import * as core from "@actions/core";
import { Context } from "@actions/github/lib/context.js";
import { EventHandler, HandlerResult } from "./handlers.js";
import { ActionInputs, TemplateContext } from "./inputs.js";

/**
 * Handler for custom events triggered manually from workflows
 *
 * Always dispatches alerts and uses user-provided context.
 */
export class CustomHandler implements EventHandler {
  canHandle(triggerType: string): boolean {
    return triggerType === "custom";
  }

  async handle(
    inputs: ActionInputs,
    githubContext: Context,
  ): Promise<HandlerResult> {
    core.debug("Processing custom event");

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
      ...inputs.templateVariables,
    };

    core.debug(`Custom event context: ${JSON.stringify(context)}`);

    return {
      shouldDispatch: true,
      context,
    };
  }
}
