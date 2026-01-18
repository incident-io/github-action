import { describe, it, expect, beforeEach } from "vitest";
import { TemplateEngine } from "../src/template-engine.js";
import { TemplateContext } from "../src/inputs.js";

describe("TemplateEngine", () => {
  let engine: TemplateEngine;

  beforeEach(() => {
    engine = new TemplateEngine();
  });

  describe("render", () => {
    it("should render simple template with variables", () => {
      const context: TemplateContext = {
        repo: "owner/repo",
        owner: "owner",
        actor: "testuser",
        event: "push",
        severity: "info",
      };

      const result = engine.render("Alert from {{repo}} by {{actor}}", context);
      expect(result).toBe("Alert from owner/repo by testuser");
    });

    it("should handle missing variables gracefully", () => {
      const context: TemplateContext = {
        repo: "owner/repo",
        owner: "owner",
        actor: "testuser",
        event: "push",
        severity: "info",
      };

      const result = engine.render(
        "Alert from {{repo}} on {{missing}}",
        context,
      );
      expect(result).toBe("Alert from owner/repo on ");
    });

    it("should render template with optional variables", () => {
      const context: TemplateContext = {
        repo: "owner/repo",
        owner: "owner",
        actor: "testuser",
        event: "push",
        severity: "info",
        ref: "refs/heads/main",
        sha: "abc123",
      };

      const result = engine.render("{{repo}} - {{ref}} ({{sha}})", context);
      expect(result).toBe("owner/repo - refs/heads/main (abc123)");
    });

    it("should not escape HTML characters", () => {
      const context: TemplateContext = {
        repo: "owner/repo",
        owner: "owner",
        actor: "test<>user",
        event: "push",
        severity: "info",
      };

      const result = engine.render("Actor: {{actor}}", context);
      expect(result).toBe("Actor: test<>user");
    });

    it("should throw error for invalid template", () => {
      const context: TemplateContext = {
        repo: "owner/repo",
        owner: "owner",
        actor: "testuser",
        event: "push",
        severity: "info",
      };

      // Mustache is quite forgiving, but we can test error handling
      expect(() => engine.render("{{#invalid", context)).toThrow();
    });

    it("should wrap Mustache errors with helpful message", () => {
      const context: TemplateContext = {
        repo: "owner/repo",
        owner: "owner",
        actor: "testuser",
        event: "push",
        severity: "info",
      };

      expect(() => engine.render("{{#unclosed}}test", context)).toThrow(
        /Failed to render template/,
      );
    });
  });

  describe("validate", () => {
    it("should validate correct template", () => {
      expect(engine.validate("Hello {{name}}")).toBe(true);
    });

    it("should validate empty template", () => {
      expect(engine.validate("")).toBe(true);
    });

    it("should throw error for invalid template syntax", () => {
      expect(() => engine.validate("{{#unclosed")).toThrow(
        /Invalid template syntax/,
      );
    });
  });

  describe("extractVariables", () => {
    it("should extract variables from template", () => {
      const variables = engine.extractVariables(
        "Hello {{name}}, your repo is {{repo}}",
      );
      expect(variables).toEqual(["name", "repo"]);
    });

    it("should return empty array for template without variables", () => {
      const variables = engine.extractVariables("Hello world");
      expect(variables).toEqual([]);
    });

    it("should deduplicate repeated variables", () => {
      const variables = engine.extractVariables("{{name}} {{name}} {{repo}}");
      expect(variables).toEqual(["name", "repo"]);
    });

    it("should extract nested variables", () => {
      const variables = engine.extractVariables("{{user.name}} {{user.email}}");
      expect(variables).toContain("user.name");
      expect(variables).toContain("user.email");
    });
  });
});
