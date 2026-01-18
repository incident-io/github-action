import * as core from "@actions/core";
import * as github from "@actions/github";
import { IncidentIOClient } from "./incident-client.js";
import { GenericHandler } from "./generic-handler.js";
import { DeploymentHandler } from "./deployment-handler.js";
import { PRHandler } from "./pr-handler.js";
import { WorkflowHandler } from "./workflow-handler.js";
import { getDefaultTemplate } from "./default-templates.js";
import { EventHandler } from "./handlers.js";
import { ActionOutputs } from "./inputs.js";
import { CreateAlertRequest } from "./incident.js";
import { withErrorHandling } from "./error-handler.js";
import { getAndValidateInputs } from "./validation.js";

async function runAction(): Promise<void> {
  core.info("Starting incident.io Alert Dispatcher");

  // Parse and validate inputs
  const inputs = getAndValidateInputs();
  core.debug(
    `Validated inputs: ${JSON.stringify({ ...inputs, apiKey: "[REDACTED]" })}`,
  );

  // Initialize components
  const client = new IncidentIOClient({
    apiKey: inputs.apiKey,
  });

  // Get GitHub context
  const githubContext = github.context;
  core.info(`Processing event: ${githubContext.eventName}`);
  core.debug(`GitHub context: ${JSON.stringify(githubContext)}`);

  // Map GitHub event types to handlers
  const handlerMap: Record<string, EventHandler> = {
    workflow_run: new WorkflowHandler(),
    deployment_status: new DeploymentHandler(),
    pull_request: new PRHandler(),
  };

  // Get handler for event (fallback to GenericHandler for unmatched events)
  const handler = handlerMap[githubContext.eventName] || new GenericHandler();

  core.info(
    `Processing with ${handler.constructor.name} for event: ${githubContext.eventName}`,
  );

  // Process the event
  const handlerResult = await handler.handle(inputs, githubContext);

  // Prepare alert content
  // If user provided templates, they're already substituted by GitHub's ${{ }} syntax
  // If not, use default template functions with the handler context
  const defaultTemplate = getDefaultTemplate(githubContext.eventName);

  const title =
    inputs.alertTitle || defaultTemplate.title(handlerResult.context);
  const description =
    inputs.alertDescription ||
    defaultTemplate.description(handlerResult.context);

  core.info(`Alert title: ${title}`);
  core.debug(`Alert description: ${description}`);

  // Use severity directly from context (or user input if provided)
  const severity = inputs.severity || handlerResult.context.severity;
  core.info(`Severity: ${severity}`);

  // Prepare deduplication key - generate one if not provided
  // User-provided keys are already substituted by GitHub's ${{ }} syntax
  const deduplicationKey =
    inputs.deduplicationKey ||
    `${handlerResult.context.repo}-${handlerResult.context.workflow}-${handlerResult.context.runId}`;

  // Build alert request
  const alertRequest: CreateAlertRequest = {
    title,
    alert_source_id: inputs.alertSourceId,
    status: inputs.incidentAlertStatus,
    description,
    severity,
    deduplication_key: deduplicationKey,
    metadata: {
      ...inputs.customFields,
      source: "github-actions",
      repository: handlerResult.context.repo,
      event: githubContext.eventName,
      actor: handlerResult.context.actor,
      ref: handlerResult.context.ref,
      sha: handlerResult.context.sha,
      workflow: handlerResult.context.workflow,
      runId: handlerResult.context.runId,
      runNumber: handlerResult.context.runNumber,
    },
    source: "github-actions",
    source_url:
      inputs.sourceUrl ||
      handlerResult.sourceUrl ||
      `https://github.com/${handlerResult.context.repo}/actions/runs/${handlerResult.context.runId}`,
  };

  core.debug(`Alert request: ${JSON.stringify(alertRequest)}`);

  // Dispatch alert to incident.io
  core.info("Dispatching alert to incident.io...");
  const response = await client.createAlert(alertRequest);

  core.info(`Alert event accepted: ${response.status}`);
  core.info(`Message: ${response.message}`);
  core.info(`Deduplication key: ${response.deduplication_key}`);

  // Set outputs
  setOutputs({
    alertId: response.deduplication_key, // Use deduplication_key as identifier
    alertUrl: inputs.sourceUrl, // Use provided source URL if any
  });
}

function setOutputs(outputs: ActionOutputs): void {
  if (outputs.alertId) {
    core.setOutput("alert-id", outputs.alertId);
  }
  if (outputs.alertUrl) {
    core.setOutput("alert-url", outputs.alertUrl);
  }
}

export async function run(): Promise<void> {
  await withErrorHandling(runAction);
}
