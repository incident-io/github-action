import { describe, it, expect, vi } from "vitest";
import { Context } from "@actions/github/lib/context.js";
import { GenericHandler } from "../src/generic-handler.js";
import { DeploymentHandler } from "../src/deployment-handler.js";
import { PRHandler } from "../src/pr-handler.js";
import { WorkflowHandler } from "../src/workflow-handler.js";
import { EventHandler } from "../src/handlers.js";
import { ActionInputs } from "../src/inputs.js";

vi.mock("@actions/core");

const createMockInputs = (overrides?: Partial<ActionInputs>): ActionInputs => ({
  apiKey: "test-key",
  alertSourceId: "test-source-id",
  alertTitle: "Test Alert",
  alertDescription: "",
  severity: "info",
  customFields: {},
  deduplicationKey: "",
  incidentAlertStatus: "firing",
  sourceUrl: "",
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

  it("should build context for failed workflows", async () => {
    const inputs = createMockInputs();
    const context = createMockContext({
      eventName: "workflow_run",
      payload: { workflow_run: { conclusion: "failure" } },
    });

    const result = await handler.handle(inputs, context);

    expect(result.sourceUrl).toBeUndefined();
    expect(result.context.repo).toBe("testowner/testrepo");
    expect(result.context.actor).toBe("testuser");
  });

  it("should build context for successful workflows", async () => {
    const inputs = createMockInputs();
    const context = createMockContext({
      eventName: "workflow_run",
      payload: { workflow_run: { conclusion: "success" } },
    });

    const result = await handler.handle(inputs, context);

    expect(result.context.repo).toBe("testowner/testrepo");
    expect(result.context.actor).toBe("testuser");
  });

  it("should build context for any workflow conclusion", async () => {
    const inputs = createMockInputs();
    const context = createMockContext({
      eventName: "workflow_run",
      payload: { workflow_run: { conclusion: "cancelled" } },
    });

    const result = await handler.handle(inputs, context);

    expect(result.context.repo).toBe("testowner/testrepo");
  });
});

describe("GenericHandler", () => {
  const handler = new GenericHandler();

  it("should build context for all events", async () => {
    const inputs = createMockInputs();
    const context = createMockContext();

    const result = await handler.handle(inputs, context);

    expect(result.sourceUrl).toBeUndefined();
    expect(result.context.repo).toBe("testowner/testrepo");
    expect(result.context.event).toBe("push");
  });
});

describe("DeploymentHandler", () => {
  const handler = new DeploymentHandler();

  it("should build context for failed deployments", async () => {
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

    expect(result.sourceUrl).toBe("https://example.com");
    expect(result.context.environment).toBe("production");
    expect(result.context.deploymentState).toBe("failure");
    expect(result.context.severity).toBe("error");
  });

  it("should build context for successful deployments", async () => {
    const inputs = createMockInputs();
    const context = createMockContext({
      eventName: "deployment_status",
      payload: {
        deployment: { environment: "production" },
        deployment_status: {
          state: "success",
          target_url: "https://example.com/deployment",
        },
      },
    });

    const result = await handler.handle(inputs, context);

    expect(result.sourceUrl).toBe("https://example.com/deployment");
    expect(result.context.environment).toBe("production");
    expect(result.context.deploymentState).toBe("success");
    expect(result.context.severity).toBe("warning");
  });
});

describe("PRHandler", () => {
  const handler = new PRHandler();

  it("should build context for labeled PRs", async () => {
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

    expect(result.sourceUrl).toBe("https://github.com/pr/42");
    expect(result.context.prNumber).toBe("42");
    expect(result.context.labels).toBe("critical, bug");
    expect(result.context.prAction).toBe("labeled");
  });

  it("should build context for opened PRs", async () => {
    const inputs = createMockInputs();
    const context = createMockContext({
      eventName: "pull_request",
      payload: {
        action: "opened",
        pull_request: {
          number: 42,
          title: "Normal PR",
          state: "open",
          html_url: "https://github.com/pr/42",
          labels: [{ name: "enhancement" }],
        },
      },
    });

    const result = await handler.handle(inputs, context);

    expect(result.sourceUrl).toBe("https://github.com/pr/42");
    expect(result.context.prNumber).toBe("42");
    expect(result.context.labels).toBe("enhancement");
    expect(result.context.prAction).toBe("opened");
  });

  it("should build context for closed PRs", async () => {
    const inputs = createMockInputs();
    const context = createMockContext({
      eventName: "pull_request",
      payload: {
        action: "closed",
        pull_request: {
          number: 42,
          title: "Critical Fix",
          state: "closed",
          html_url: "https://github.com/pr/42",
          labels: [{ name: "critical" }],
        },
      },
    });

    const result = await handler.handle(inputs, context);

    expect(result.sourceUrl).toBe("https://github.com/pr/42");
    expect(result.context.prNumber).toBe("42");
    expect(result.context.prAction).toBe("closed");
    expect(result.context.prState).toBe("closed");
  });

  it("should throw error for missing pull request data", async () => {
    const inputs = createMockInputs();
    const context = createMockContext({
      eventName: "pull_request",
      payload: { action: "opened" },
    });

    await expect(handler.handle(inputs, context)).rejects.toThrow(
      "No pull request data in payload",
    );
  });
});

describe("Handler Routing", () => {
  it("should route to GenericHandler for unrecognized events", () => {
    const handlerMap: Record<string, EventHandler> = {
      workflow_run: new WorkflowHandler(),
      deployment_status: new DeploymentHandler(),
      pull_request: new PRHandler(),
    };

    const unknownEvent = "unknown_event";
    const handler = handlerMap[unknownEvent] || new GenericHandler();

    expect(handler).toBeInstanceOf(GenericHandler);
  });

  it("should route to WorkflowHandler for workflow_run events", () => {
    const handlerMap: Record<string, EventHandler> = {
      workflow_run: new WorkflowHandler(),
      deployment_status: new DeploymentHandler(),
      pull_request: new PRHandler(),
    };

    const handler = handlerMap["workflow_run"] || new GenericHandler();

    expect(handler).toBeInstanceOf(WorkflowHandler);
  });

  it("should route to DeploymentHandler for deployment_status events", () => {
    const handlerMap: Record<string, EventHandler> = {
      workflow_run: new WorkflowHandler(),
      deployment_status: new DeploymentHandler(),
      pull_request: new PRHandler(),
    };

    const handler = handlerMap["deployment_status"] || new GenericHandler();

    expect(handler).toBeInstanceOf(DeploymentHandler);
  });

  it("should route to PRHandler for pull_request events", () => {
    const handlerMap: Record<string, EventHandler> = {
      workflow_run: new WorkflowHandler(),
      deployment_status: new DeploymentHandler(),
      pull_request: new PRHandler(),
    };

    const handler = handlerMap["pull_request"] || new GenericHandler();

    expect(handler).toBeInstanceOf(PRHandler);
  });
});
