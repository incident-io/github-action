import { describe, it, expect, vi } from "vitest";
import { Context } from "@actions/github/lib/context.js";
import { CustomHandler } from "../src/custom-handler.js";
import { DeploymentHandler } from "../src/deployment-handler.js";
import { PRHandler } from "../src/pr-handler.js";
import { SecurityHandler } from "../src/security-handler.js";
import { WorkflowHandler } from "../src/workflow-handler.js";
import { ActionInputs } from "../src/inputs.js";

vi.mock("@actions/core");

const createMockInputs = (overrides?: Partial<ActionInputs>): ActionInputs => ({
  apiKey: "test-key",
  alertSourceId: "test-source-id",
  alertTitle: "Test Alert",
  alertDescription: "",
  severity: "info",
  severityMapping: {},
  triggerType: "auto",
  customFields: {},
  deduplicationKey: "",
  eventFilters: {},
  templateVariables: {},
  incidentAlertStatus: "firing",
  notificationTag: "",
  ...overrides,
});

const createMockContext = (overrides?: Partial<Context>): Context =>
  ({
    eventName: "push",
    ref: "refs/heads/main",
    sha: "abc123",
    payload: {},
    repo: { owner: "testowner", repo: "testrepo" },
    actor: "testuser",
    workflow: "test-workflow",
    job: "test-job",
    runNumber: 1,
    runId: 123,
    ...overrides,
  }) as Context;

describe("WorkflowHandler", () => {
  const handler = new WorkflowHandler();

  it("should handle workflow_run events", () => {
    const context = createMockContext({ eventName: "workflow_run" });
    expect(handler.canHandle("auto", context)).toBe(true);
    expect(handler.canHandle("workflow", context)).toBe(true);
  });

  it("should not handle other events", () => {
    const context = createMockContext({ eventName: "push" });
    expect(handler.canHandle("auto", context)).toBe(false);
  });

  it("should dispatch alert for failed workflows", async () => {
    const inputs = createMockInputs();
    const context = createMockContext({
      eventName: "workflow_run",
      payload: { workflow_run: { conclusion: "failure" } },
    });

    const result = await handler.handle(inputs, context);

    expect(result.shouldDispatch).toBe(true);
    expect(result.context.repo).toBe("testowner/testrepo");
    expect(result.context.actor).toBe("testuser");
  });

  it("should not dispatch for successful workflows", async () => {
    const inputs = createMockInputs();
    const context = createMockContext({
      eventName: "workflow_run",
      payload: { workflow_run: { conclusion: "success" } },
    });

    const result = await handler.handle(inputs, context);

    expect(result.shouldDispatch).toBe(false);
    expect(result.reason).toContain("success");
  });
});

describe("CustomHandler", () => {
  const handler = new CustomHandler();

  it("should only handle custom trigger type", () => {
    expect(handler.canHandle("custom")).toBe(true);
    expect(handler.canHandle("auto")).toBe(false);
  });

  it("should always dispatch alerts", async () => {
    const inputs = createMockInputs({ triggerType: "custom" });
    const context = createMockContext();

    const result = await handler.handle(inputs, context);

    expect(result.shouldDispatch).toBe(true);
    expect(result.context.repo).toBe("testowner/testrepo");
    expect(result.context.event).toBe("push");
  });

  it("should include custom template variables", async () => {
    const inputs = createMockInputs({
      triggerType: "custom",
      templateVariables: { customVar: "value" },
    });
    const context = createMockContext();

    const result = await handler.handle(inputs, context);

    expect(result.context.customVar).toBe("value");
  });
});

describe("SecurityHandler", () => {
  const handler = new SecurityHandler();

  it("should handle security events", () => {
    expect(
      handler.canHandle(
        "auto",
        createMockContext({ eventName: "dependabot_alert" }),
      ),
    ).toBe(true);
    expect(
      handler.canHandle(
        "security",
        createMockContext({ eventName: "code_scanning_alert" }),
      ),
    ).toBe(true);
    expect(
      handler.canHandle(
        "auto",
        createMockContext({ eventName: "secret_scanning_alert" }),
      ),
    ).toBe(true);
    expect(
      handler.canHandle(
        "auto",
        createMockContext({ eventName: "security_advisory" }),
      ),
    ).toBe(true);
  });

  it("should not handle non-security events", () => {
    expect(
      handler.canHandle("auto", createMockContext({ eventName: "push" })),
    ).toBe(false);
  });

  it("should dispatch for created dependabot alerts", async () => {
    const inputs = createMockInputs();
    const context = createMockContext({
      eventName: "dependabot_alert",
      payload: {
        action: "created",
        alert: {
          state: "open",
          security_advisory: { severity: "high" },
          html_url: "https://github.com/alerts/1",
        },
      },
    });

    const result = await handler.handle(inputs, context);

    expect(result.shouldDispatch).toBe(true);
    expect(result.context.alertType).toBe("Dependabot Alert");
    expect(result.context.severity).toBe("error");
  });

  it("should not dispatch for closed alerts", async () => {
    const inputs = createMockInputs();
    const context = createMockContext({
      eventName: "dependabot_alert",
      payload: {
        action: "closed",
        alert: { state: "closed", security_advisory: { severity: "high" } },
      },
    });

    const result = await handler.handle(inputs, context);

    expect(result.shouldDispatch).toBe(false);
  });

  it("should handle secret scanning alerts as critical", async () => {
    const inputs = createMockInputs();
    const context = createMockContext({
      eventName: "secret_scanning_alert",
      payload: {
        action: "created",
        alert: { state: "open" },
      },
    });

    const result = await handler.handle(inputs, context);

    expect(result.context.alertType).toBe("Secret Scanning Alert");
    expect(result.context.alertSeverity).toBe("critical");
  });

  it("should handle code scanning alerts", async () => {
    const inputs = createMockInputs();
    const context = createMockContext({
      eventName: "code_scanning_alert",
      payload: {
        action: "created",
        alert: {
          state: "open",
          rule: { severity: "high" },
          html_url: "https://github.com/alerts/2",
        },
      },
    });

    const result = await handler.handle(inputs, context);

    expect(result.shouldDispatch).toBe(true);
    expect(result.context.alertType).toBe("Code Scanning Alert");
    expect(result.context.severity).toBe("error");
  });

  it("should handle security advisory events", async () => {
    const inputs = createMockInputs();
    const context = createMockContext({
      eventName: "security_advisory",
      payload: {
        action: "published",
        security_advisory: {
          severity: "critical",
          html_url: "https://github.com/advisories/1",
        },
      },
    });

    const result = await handler.handle(inputs, context);

    expect(result.context.alertType).toBe("Security Advisory");
    expect(result.context.alertSeverity).toBe("critical");
  });

  it("should handle unknown security events", async () => {
    const inputs = createMockInputs();
    const context = createMockContext({
      eventName: "unknown_security_event",
      payload: { action: "created" },
    });

    const result = await handler.handle(inputs, context);

    expect(result.context.alertType).toBe("Unknown Security Alert");
    expect(result.context.alertSeverity).toBe("medium");
  });

  it("should map moderate severity to warning", async () => {
    const inputs = createMockInputs();
    const context = createMockContext({
      eventName: "dependabot_alert",
      payload: {
        action: "created",
        alert: {
          state: "open",
          security_advisory: { severity: "moderate" },
        },
      },
    });

    const result = await handler.handle(inputs, context);

    expect(result.context.severity).toBe("warning");
  });
});

describe("DeploymentHandler", () => {
  const handler = new DeploymentHandler();

  it("should handle deployment_status events", () => {
    expect(
      handler.canHandle(
        "auto",
        createMockContext({ eventName: "deployment_status" }),
      ),
    ).toBe(true);
    expect(
      handler.canHandle(
        "deployment",
        createMockContext({ eventName: "deployment_status" }),
      ),
    ).toBe(true);
  });

  it("should not handle other events", () => {
    expect(
      handler.canHandle("auto", createMockContext({ eventName: "push" })),
    ).toBe(false);
  });

  it("should dispatch for failed deployments", async () => {
    const inputs = createMockInputs();
    const context = createMockContext({
      eventName: "deployment_status",
      payload: {
        deployment: { environment: "production", ref: "main", sha: "abc123" },
        deployment_status: {
          state: "failure",
          target_url: "https://example.com",
        },
      },
    });

    const result = await handler.handle(inputs, context);

    expect(result.shouldDispatch).toBe(true);
    expect(result.context.environment).toBe("production");
    expect(result.context.deploymentState).toBe("failure");
  });

  it("should not dispatch for successful deployments", async () => {
    const inputs = createMockInputs();
    const context = createMockContext({
      eventName: "deployment_status",
      payload: {
        deployment: { environment: "production" },
        deployment_status: { state: "success" },
      },
    });

    const result = await handler.handle(inputs, context);

    expect(result.shouldDispatch).toBe(false);
    expect(result.reason).toContain("success");
  });
});

describe("PRHandler", () => {
  const handler = new PRHandler();

  it("should handle pull_request events", () => {
    expect(
      handler.canHandle(
        "auto",
        createMockContext({ eventName: "pull_request" }),
      ),
    ).toBe(true);
    expect(
      handler.canHandle("pr", createMockContext({ eventName: "pull_request" })),
    ).toBe(true);
  });

  it("should not handle other events", () => {
    expect(
      handler.canHandle("auto", createMockContext({ eventName: "push" })),
    ).toBe(false);
  });

  it("should dispatch for PRs with critical labels", async () => {
    const inputs = createMockInputs();
    const context = createMockContext({
      eventName: "pull_request",
      payload: {
        action: "labeled",
        pull_request: {
          number: 42,
          title: "Critical Fix",
          state: "open",
          html_url: "https://github.com/pr/42",
          labels: [{ name: "critical" }, { name: "bug" }],
        },
      },
    });

    const result = await handler.handle(inputs, context);

    expect(result.shouldDispatch).toBe(true);
    expect(result.context.prNumber).toBe("42");
    expect(result.context.labels).toBe("critical, bug");
    expect(result.context.severity).toBe("error");
  });

  it("should not dispatch for PRs without critical labels", async () => {
    const inputs = createMockInputs();
    const context = createMockContext({
      eventName: "pull_request",
      payload: {
        action: "opened",
        pull_request: {
          number: 42,
          title: "Normal PR",
          state: "open",
          labels: [{ name: "enhancement" }],
        },
      },
    });

    const result = await handler.handle(inputs, context);

    expect(result.shouldDispatch).toBe(false);
  });

  it("should not dispatch for closed PRs even with critical labels", async () => {
    const inputs = createMockInputs();
    const context = createMockContext({
      eventName: "pull_request",
      payload: {
        action: "closed",
        pull_request: {
          number: 42,
          title: "Critical Fix",
          state: "closed",
          labels: [{ name: "critical" }],
        },
      },
    });

    const result = await handler.handle(inputs, context);

    expect(result.shouldDispatch).toBe(false);
  });

  it("should handle missing pull request data", async () => {
    const inputs = createMockInputs();
    const context = createMockContext({
      eventName: "pull_request",
      payload: { action: "opened" },
    });

    const result = await handler.handle(inputs, context);

    expect(result.shouldDispatch).toBe(false);
    expect(result.reason).toContain("No pull request data");
  });
});
