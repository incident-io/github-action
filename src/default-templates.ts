/**
 * Default templates for different event types
 *
 * These templates are used when the user doesn't provide a custom template.
 */

export const DEFAULT_TEMPLATES = {
  workflow: {
    title: "Workflow failed: {{workflow}} in {{repo}}",
    description: `Workflow "{{workflow}}" failed in repository {{repo}}.

**Details:**
- Actor: {{actor}}
- Run: #{{runNumber}}
- Branch: {{ref}}
- Commit: {{sha}}

View run: https://github.com/{{repo}}/actions/runs/{{runId}}`,
  },

  security: {
    title: "Security alert in {{repo}}: {{alertType}}",
    description: `A security vulnerability was detected in {{repo}}.

**Alert Type:** {{alertType}}
**Severity:** {{severity}}
**Detected by:** {{actor}}

Please review and address this security issue promptly.`,
  },

  deployment: {
    title: "Deployment failed: {{environment}} in {{repo}}",
    description: `Deployment to {{environment}} failed in repository {{repo}}.

**Details:**
- Environment: {{environment}}
- Actor: {{actor}}
- Ref: {{ref}}
- Commit: {{sha}}

Please investigate and resolve the deployment issue.`,
  },

  pr: {
    title: "Critical PR alert: {{prTitle}} in {{repo}}",
    description: `A pull request requires attention in {{repo}}.

**PR Title:** {{prTitle}}
**Labels:** {{labels}}
**Author:** {{actor}}
**Status:** {{prState}}

PR URL: {{prUrl}}`,
  },

  custom: {
    title: "Alert from {{repo}}",
    description: `An alert was triggered from repository {{repo}}.

**Event:** {{event}}
**Actor:** {{actor}}
**Ref:** {{ref}}`,
  },
};

/**
 * Gets the default template for a given trigger type
 *
 * @param triggerType - The type of trigger
 * @returns The default template for the trigger type
 */
export function getDefaultTemplate(triggerType: string): {
  title: string;
  description: string;
} {
  return (
    DEFAULT_TEMPLATES[triggerType as keyof typeof DEFAULT_TEMPLATES] ??
    DEFAULT_TEMPLATES.custom
  );
}
