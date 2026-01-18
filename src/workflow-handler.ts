import * as core from "@actions/core";
import { Context } from "@actions/github/lib/context.js";
import { EventHandler, HandlerResult } from "./handlers.js";
import { ActionInputs, TemplateContext } from "./inputs.js";

export class WorkflowHandler implements EventHandler {
  async handle(
    inputs: ActionInputs,
    githubContext: Context,
  ): Promise<HandlerResult> {
    core.debug("Processing workflow event");

    const { repo, sha, ref, workflow, runId, runNumber, actor } = githubContext;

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
    };

    core.debug(`Workflow context: ${JSON.stringify(context)}`);

    return {
      context,
    };
  }
}
