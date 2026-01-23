import * as core from "@actions/core";
import * as github from "@actions/github";
import { IncidentIOClient } from "./incident-client.js";
import { CustomHandler } from "./custom-handler.js";
import { DeploymentHandler } from "./deployment-handler.js";
import { PRHandler } from "./pr-handler.js";
import { SecurityHandler } from "./security-handler.js";
import { WorkflowHandler } from "./workflow-handler.js";
import { TemplateEngine } from "./template-engine.js";
import { getDefaultTemplate } from "./default-templates.js";
import { EventHandler } from "./handlers.js";
import { ActionOutputs } from "./inputs.js";
import { CreateAlertRequest } from "./incident.js";
import { withErrorHandling } from "./error-handler.js";
import { EventFilterEvaluator } from "./event-filter.js";
import { SeverityMapper } from "./severity-mapper.js";
import { getAndValidateInputs } from "./validation.js";

/**
 * Main entry point for the GitHub Action
 */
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

  const templateEngine = new TemplateEngine();
  const severityMapper = new SeverityMapper(inputs.severityMapping);
  const eventFilter = new EventFilterEvaluator(inputs.eventFilters);

  // Initialize event handlers
  const handlers: EventHandler[] = [
    new WorkflowHandler(),
    new SecurityHandler(),
    new DeploymentHandler(),
    new PRHandler(),
    new CustomHandler(), // Custom handler should be last as it matches everything
  ];

  // Get GitHub context
  const githubContext = github.context;
  core.info(`Processing event: ${githubContext.eventName}`);
  core.debug(`GitHub context: ${JSON.stringify(githubContext)}`);

  // Find appropriate handler
  const handler = handlers.find((h) =>
    h.canHandle(inputs.triggerType, githubContext),
  );

  if (!handler) {
    core.warning(
      `No handler found for trigger type "${inputs.triggerType}" and event "${githubContext.eventName}"`,
    );
    setOutputs({
      alertStatus: "skipped",
    });
    return;
  }

  core.info(`Using handler: ${handler.constructor.name}`);

  // Process the event
  const handlerResult = await handler.handle(inputs, githubContext);

  if (!handlerResult.shouldDispatch) {
    core.info(
      `Alert not dispatched: ${handlerResult.reason ?? "Handler determined no alert needed"}`,
    );
    setOutputs({
      alertStatus: "skipped",
    });
    return;
  }

  // Apply event filters
  const labels = handlerResult.context.labels?.split(", ").filter(Boolean);
  const passesFilter = eventFilter.evaluate(
    githubContext,
    handlerResult.context.severity,
    labels,
  );

  if (!passesFilter) {
    core.info("Alert filtered out by event filters");
    setOutputs({
      alertStatus: "skipped",
    });
    return;
  }

  // Prepare alert content
  const defaultTemplate = getDefaultTemplate(inputs.triggerType);

  const title = inputs.alertTitle || defaultTemplate.title;
  const description = inputs.alertDescription || defaultTemplate.description;

  core.debug(`Template title: ${title}`);
  core.debug(`Template description: ${description}`);

  // Render templates
  const renderedTitle = templateEngine.render(title, handlerResult.context);
  const renderedDescription = templateEngine.render(
    description,
    handlerResult.context,
  );

  core.info(`Alert title: ${renderedTitle}`);
  core.debug(`Alert description: ${renderedDescription}`);

  // Map severity
  const mappedSeverity = severityMapper.map(handlerResult.context.severity);
  core.info(`Severity: ${handlerResult.context.severity} -> ${mappedSeverity}`);

  // Prepare deduplication key - generate one if not provided
  const deduplicationKey = inputs.deduplicationKey
    ? templateEngine.render(inputs.deduplicationKey, handlerResult.context)
    : `${handlerResult.context.repo}-${handlerResult.context.workflow}-${handlerResult.context.runId}`;

  // Build alert request
  const alertRequest: CreateAlertRequest = {
    title: renderedTitle,
    alert_source_id: inputs.alertSourceId,
    status: inputs.incidentAlertStatus,
    description: renderedDescription,
    severity: mappedSeverity,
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
      ...(inputs.notificationTag && {
        notification_tag: inputs.notificationTag,
      }),
    },
    source: "github-actions",
    source_url: `https://github.com/${handlerResult.context.repo}/actions/runs/${handlerResult.context.runId}`,
  };

  if (inputs.notificationTag) {
    core.info(`Notification tag: ${inputs.notificationTag}`);
  }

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
    alertUrl: "", // API doesn't return alert URL
    alertStatus: "success", // API accepted the alert event
  });
}

/**
 * Sets action outputs
 */
function setOutputs(outputs: ActionOutputs): void {
  if (outputs.alertId) {
    core.setOutput("alert-id", outputs.alertId);
  }
  if (outputs.alertUrl) {
    core.setOutput("alert-url", outputs.alertUrl);
  }
  core.setOutput("alert-status", outputs.alertStatus);
}

/**
 * The main function for the action.
 *
 * @returns Resolves when the action is complete.
 */
export async function run(): Promise<void> {
  await withErrorHandling(runAction);
}
