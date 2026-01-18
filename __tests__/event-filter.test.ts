import { describe, it, expect } from "vitest";
import { Context } from "@actions/github/lib/context.js";
import { EventFilterEvaluator } from "../src/event-filter.js";

describe("EventFilterEvaluator", () => {
  const createContext = (overrides: Partial<Context> = {}): Context => {
    return {
      eventName: "push",
      ref: "refs/heads/main",
      sha: "abc123",
      payload: {},
      repo: { owner: "testowner", repo: "testrepo" },
      issue: { number: 1, owner: "testowner", repo: "testrepo" },
      actor: "testuser",
      job: "test",
      runNumber: 1,
      runId: 123,
      apiUrl: "https://api.github.com",
      serverUrl: "https://github.com",
      graphqlUrl: "https://api.github.com/graphql",
      workflow: "test-workflow",
      action: "test-action",
      ...overrides,
    } as Context;
  };

  describe("empty filters", () => {
    it("should always return true when no filters configured", () => {
      const filter = new EventFilterEvaluator({});
      const context = createContext();

      expect(filter.evaluate(context)).toBe(true);
    });
  });

  describe("branch filtering", () => {
    it("should pass when branch matches filter", () => {
      const filter = new EventFilterEvaluator({
        branches: ["main", "develop"],
      });
      const context = createContext({ ref: "refs/heads/main" });

      expect(filter.evaluate(context)).toBe(true);
    });

    it("should fail when branch does not match filter", () => {
      const filter = new EventFilterEvaluator({ branches: ["main"] });
      const context = createContext({ ref: "refs/heads/feature" });

      expect(filter.evaluate(context)).toBe(false);
    });

    it("should support wildcard patterns", () => {
      const filter = new EventFilterEvaluator({ branches: ["release/*"] });
      const context = createContext({ ref: "refs/heads/release/v1.0" });

      expect(filter.evaluate(context)).toBe(true);
    });

    it("should handle pull request branch refs", () => {
      const filter = new EventFilterEvaluator({ branches: ["main"] });
      const context = createContext({
        eventName: "pull_request",
        payload: { pull_request: { number: 1, head: { ref: "main" } } },
      });

      expect(filter.evaluate(context)).toBe(true);
    });
  });

  describe("severity filtering", () => {
    it("should pass when severity matches filter", () => {
      const filter = new EventFilterEvaluator({
        severities: ["critical", "high"],
      });
      const context = createContext();

      expect(filter.evaluate(context, "critical")).toBe(true);
    });

    it("should fail when severity does not match filter", () => {
      const filter = new EventFilterEvaluator({ severities: ["critical"] });
      const context = createContext();

      expect(filter.evaluate(context, "low")).toBe(false);
    });

    it("should handle case-insensitive severity", () => {
      const filter = new EventFilterEvaluator({ severities: ["critical"] });
      const context = createContext();

      expect(filter.evaluate(context, "Critical")).toBe(true);
    });
  });

  describe("labels filtering", () => {
    it("should pass when label matches filter", () => {
      const filter = new EventFilterEvaluator({
        labels: ["critical", "security"],
      });
      const context = createContext();

      expect(filter.evaluate(context, undefined, ["critical", "bug"])).toBe(
        true,
      );
    });

    it("should fail when no labels match filter", () => {
      const filter = new EventFilterEvaluator({ labels: ["critical"] });
      const context = createContext();

      expect(filter.evaluate(context, undefined, ["bug", "enhancement"])).toBe(
        false,
      );
    });

    it("should fail when no labels provided but filter configured", () => {
      const filter = new EventFilterEvaluator({ labels: ["critical"] });
      const context = createContext();

      expect(filter.evaluate(context, undefined, [])).toBe(false);
    });

    it("should support wildcard patterns in labels", () => {
      const filter = new EventFilterEvaluator({ labels: ["security:*"] });
      const context = createContext();

      expect(
        filter.evaluate(context, undefined, ["security:vulnerability"]),
      ).toBe(true);
    });
  });

  describe("event type filtering", () => {
    it("should pass when event matches filter", () => {
      const filter = new EventFilterEvaluator({
        events: ["push", "pull_request"],
      });
      const context = createContext({ eventName: "push" });

      expect(filter.evaluate(context)).toBe(true);
    });

    it("should fail when event does not match filter", () => {
      const filter = new EventFilterEvaluator({ events: ["push"] });
      const context = createContext({ eventName: "pull_request" });

      expect(filter.evaluate(context)).toBe(false);
    });
  });

  describe("combined filters", () => {
    it("should pass when all filters match", () => {
      const filter = new EventFilterEvaluator({
        branches: ["main"],
        severities: ["critical"],
        events: ["push"],
      });
      const context = createContext({
        eventName: "push",
        ref: "refs/heads/main",
      });

      expect(filter.evaluate(context, "critical")).toBe(true);
    });

    it("should fail if any filter does not match", () => {
      const filter = new EventFilterEvaluator({
        branches: ["main"],
        severities: ["critical"],
      });
      const context = createContext({ ref: "refs/heads/main" });

      expect(filter.evaluate(context, "low")).toBe(false);
    });
  });

  describe("getFilters", () => {
    it("should return current filter configuration", () => {
      const config = { branches: ["main"], severities: ["critical"] };
      const filter = new EventFilterEvaluator(config);

      const filters = filter.getFilters();
      expect(filters).toEqual(config);
    });

    it("should return a copy of filters", () => {
      const filter = new EventFilterEvaluator({ branches: ["main"] });
      const filters = filter.getFilters();
      filters.branches = ["modified"];

      expect(filter.getFilters().branches).toEqual(["main"]);
    });
  });
});
