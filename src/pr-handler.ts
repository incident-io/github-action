import * as core from "@actions/core";
import { Context } from "@actions/github/lib/context.js";
import { EventHandler, HandlerResult } from "./handlers.js";
import { ActionInputs, TemplateContext } from "./inputs.js";

/**
 * Use workflow if: conditions to control when alerts are dispatched.
 */
export class PRHandler implements EventHandler {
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
      throw new Error(
        "No pull request data in payload - ensure this handler is used with pull_request events",
      );
    }

    const labels = (
      (pullRequest.labels as Array<Record<string, unknown>>) ?? []
    ).map((label) => (label.name as string) ?? "");

    const context: TemplateContext = {
      repo: `${repo.owner}/${repo.repo}`,
      owner: repo.owner,
      actor,
      event: "pull_request",
      severity: inputs.severity,
      ref: ref ?? undefined,
      sha: sha ?? undefined,
      prNumber: (pullRequest.number as number)?.toString() ?? "unknown",
      prTitle: (pullRequest.title as string) ?? "Unknown PR",
      prState: (pullRequest.state as string) ?? "unknown",
      prUrl: (pullRequest.html_url as string) ?? undefined,
      prAction: action ?? "unknown",
      labels: labels.join(", "),
    };

    core.debug(`PR context: ${JSON.stringify(context)}`);

    return {
      context,
      sourceUrl: (pullRequest.html_url as string) ?? undefined,
    };
  }
}
