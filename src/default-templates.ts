import type { TemplateContext } from "./inputs.js";

/**
 * Default templates for different event types
 *
 * These templates use JavaScript template literals to generate alert content
 * from the event context. Users can override these by providing their own
 * alert-title and alert-description using GitHub's ${{ }} syntax.
 */

export const DEFAULT_TEMPLATES = {
  workflow: {
    title: (context: TemplateContext) =>
      `Workflow failed: ${context.workflow} in ${context.repo}`,
    description: (context: TemplateContext) =>
      `Workflow "${context.workflow}" failed in repository ${context.repo}.

**Details:**
- Actor: ${context.actor}
- Run: #${context.runNumber}
- Branch: ${context.ref}
- Commit: ${context.sha}

View run: https://github.com/${context.repo}/actions/runs/${context.runId}`,
  },

  deployment: {
    title: (context: TemplateContext) =>
      `Deployment failed: ${context.environment} in ${context.repo}`,
    description: (context: TemplateContext) =>
      `Deployment to ${context.environment} failed in repository ${context.repo}.

**Details:**
- Environment: ${context.environment}
- Actor: ${context.actor}
- Ref: ${context.ref}
- Commit: ${context.sha}

Please investigate and resolve the deployment issue.`,
  },

  pr: {
    title: (context: TemplateContext) =>
      `Critical PR alert: ${context.prTitle} in ${context.repo}`,
    description: (context: TemplateContext) =>
      `A pull request requires attention in ${context.repo}.

**PR Title:** ${context.prTitle}
**Labels:** ${context.labels}
**Author:** ${context.actor}
**Status:** ${context.prState}

PR URL: ${context.prUrl}`,
  },

  generic: {
    title: (context: TemplateContext) => `Alert from ${context.repo}`,
    description: (context: TemplateContext) =>
      `An alert was triggered from repository ${context.repo}.

**Event:** ${context.event}
**Actor:** ${context.actor}
**Ref:** ${context.ref}`,
  },
};

export function getDefaultTemplate(eventName: string): {
  title: (context: TemplateContext) => string;
  description: (context: TemplateContext) => string;
} {
  // Map event names to template keys
  const eventToTemplateMap: Record<string, keyof typeof DEFAULT_TEMPLATES> = {
    workflow_run: "workflow",
    deployment_status: "deployment",
    pull_request: "pr",
  };

  const templateKey = eventToTemplateMap[eventName];
  return (
    (templateKey && DEFAULT_TEMPLATES[templateKey]) || DEFAULT_TEMPLATES.generic
  );
}
