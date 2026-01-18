import { describe, it, expect, vi } from "vitest";
import { ActionError, isError } from "../src/error-handler.js";
import { isValidUrl } from "../src/validation.js";
import {
  DEFAULT_TEMPLATES,
  getDefaultTemplate,
} from "../src/default-templates.js";

vi.mock("@actions/core");

describe("validation utils", () => {
  describe("isValidUrl", () => {
    it("should return true for valid URLs", () => {
      expect(isValidUrl("https://example.com")).toBe(true);
      expect(isValidUrl("http://example.com")).toBe(true);
      expect(isValidUrl("https://api.incident.io/v2/alerts")).toBe(true);
    });

    it("should return false for invalid URLs", () => {
      expect(isValidUrl("not-a-url")).toBe(false);
      expect(isValidUrl("example.com")).toBe(false);
      expect(isValidUrl("")).toBe(false);
    });
  });
});

describe("error-handler utils", () => {
  describe("ActionError", () => {
    it("should create error with default values", () => {
      const error = new ActionError("Test error");

      expect(error.message).toBe("Test error");
      expect(error.exitCode).toBe(1);
      expect(error.shouldReport).toBe(true);
      expect(error.name).toBe("ActionError");
    });

    it("should create error with custom values", () => {
      const error = new ActionError("Test error", 2, false);

      expect(error.exitCode).toBe(2);
      expect(error.shouldReport).toBe(false);
    });
  });

  describe("isError", () => {
    it("should return true for Error instances", () => {
      expect(isError(new Error("test"))).toBe(true);
      expect(isError(new ActionError("test"))).toBe(true);
    });

    it("should return false for non-Error values", () => {
      expect(isError("string")).toBe(false);
      expect(isError(123)).toBe(false);
      expect(isError(null)).toBe(false);
      expect(isError(undefined)).toBe(false);
    });
  });
});

describe("Default Templates", () => {
  it("should export default templates", () => {
    expect(DEFAULT_TEMPLATES.workflow).toBeDefined();
    expect(DEFAULT_TEMPLATES.security).toBeDefined();
    expect(DEFAULT_TEMPLATES.deployment).toBeDefined();
    expect(DEFAULT_TEMPLATES.pr).toBeDefined();
    expect(DEFAULT_TEMPLATES.custom).toBeDefined();

    expect(getDefaultTemplate("workflow")).toEqual(DEFAULT_TEMPLATES.workflow);
    expect(getDefaultTemplate("security")).toEqual(DEFAULT_TEMPLATES.security);
    expect(getDefaultTemplate("unknown")).toEqual(DEFAULT_TEMPLATES.custom);
  });

  it("should have title and description in templates", () => {
    Object.values(DEFAULT_TEMPLATES).forEach(
      (template: { title: string; description: string }) => {
        expect(template).toHaveProperty("title");
        expect(template).toHaveProperty("description");
        expect(typeof template.title).toBe("string");
        expect(typeof template.description).toBe("string");
      },
    );
  });
});
