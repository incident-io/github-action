import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import * as core from "@actions/core";
import {
  getAndValidateInputs,
  validateEnvironment,
  isValidUrl,
} from "../src/validation.js";

// Mock @actions/core
vi.mock("@actions/core");

describe("getAndValidateInputs", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("should parse and validate valid inputs", () => {
    vi.mocked(core.getInput).mockImplementation((name: string) => {
      const inputs: Record<string, string> = {
        "api-key": "test-api-key",
        "alert-source-id": "test-source-id",
        "alert-title": "Test Alert",
        "alert-description": "Test description",
        severity: "critical",
        "trigger-type": "workflow",
        "deduplication-key": "test-key",
      };
      return inputs[name] || "";
    });

    const inputs = getAndValidateInputs();

    expect(inputs.apiKey).toBe("test-api-key");
    expect(inputs.alertSourceId).toBe("test-source-id");
    expect(inputs.alertTitle).toBe("Test Alert");
    expect(inputs.alertDescription).toBe("Test description");
    expect(inputs.severity).toBe("critical");
    expect(inputs.triggerType).toBe("workflow");
    expect(inputs.deduplicationKey).toBe("test-key");
  });

  it("should use default values for optional inputs", () => {
    vi.mocked(core.getInput).mockImplementation((name: string) => {
      const inputs: Record<string, string> = {
        "api-key": "test-api-key",
        "alert-source-id": "test-source-id",
        "alert-title": "Test Alert",
      };
      return inputs[name] || "";
    });

    const inputs = getAndValidateInputs();

    expect(inputs.severity).toBe("info");
    expect(inputs.triggerType).toBe("auto");
    expect(inputs.customFields).toEqual({});
    expect(inputs.eventFilters).toEqual({});
    expect(inputs.templateVariables).toEqual({});
  });

  it("should parse valid JSON inputs", () => {
    vi.mocked(core.getInput).mockImplementation((name: string) => {
      const inputs: Record<string, string> = {
        "api-key": "test-api-key",
        "alert-source-id": "test-source-id",
        "alert-title": "Test Alert",
        "custom-fields": '{"key": "value", "number": 123}',
        "severity-mapping": '{"high": "critical"}',
        "event-filters": '{"branches": ["main"]}',
        "template-variables": '{"env": "prod"}',
      };
      return inputs[name] || "";
    });

    const inputs = getAndValidateInputs();

    expect(inputs.customFields).toEqual({ key: "value", number: 123 });
    expect(inputs.severityMapping).toEqual({ high: "critical" });
    expect(inputs.eventFilters).toEqual({ branches: ["main"] });
    expect(inputs.templateVariables).toEqual({ env: "prod" });
  });

  it("should handle invalid JSON with warning and use default", () => {
    const mockWarning = vi.spyOn(core, "warning").mockImplementation(() => {});

    vi.mocked(core.getInput).mockImplementation((name: string) => {
      const inputs: Record<string, string> = {
        "api-key": "test-api-key",
        "alert-source-id": "test-source-id",
        "alert-title": "Test Alert",
        "custom-fields": "{invalid json}",
      };
      return inputs[name] || "";
    });

    const inputs = getAndValidateInputs();

    expect(inputs.customFields).toEqual({});
    expect(mockWarning).toHaveBeenCalledWith(
      expect.stringContaining("Failed to parse custom-fields"),
    );

    mockWarning.mockRestore();
  });

  it("should throw error for invalid trigger-type", () => {
    vi.mocked(core.getInput).mockImplementation((name: string) => {
      const inputs: Record<string, string> = {
        "api-key": "test-api-key",
        "alert-source-id": "test-source-id",
        "alert-title": "Test Alert",
        "trigger-type": "invalid-type",
      };
      return inputs[name] || "";
    });

    expect(() => getAndValidateInputs()).toThrow("Invalid action inputs");
  });

  it("should throw error for missing required inputs", () => {
    vi.mocked(core.getInput).mockImplementation(() => "");

    expect(() => getAndValidateInputs()).toThrow("Invalid action inputs");
  });
});

describe("validateEnvironment", () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = { ...originalEnv };
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  it("should pass when all required variables are set", () => {
    process.env.VAR1 = "value1";
    process.env.VAR2 = "value2";

    expect(() => validateEnvironment(["VAR1", "VAR2"])).not.toThrow();
  });

  it("should throw error when a variable is missing", () => {
    process.env.VAR1 = "value1";
    delete process.env.VAR2;

    expect(() => validateEnvironment(["VAR1", "VAR2"])).toThrow(
      "Missing required environment variables: VAR2",
    );
  });

  it("should throw error when multiple variables are missing", () => {
    delete process.env.VAR1;
    delete process.env.VAR2;

    expect(() => validateEnvironment(["VAR1", "VAR2", "VAR3"])).toThrow(
      "Missing required environment variables",
    );
  });

  it("should pass for empty array", () => {
    expect(() => validateEnvironment([])).not.toThrow();
  });
});

describe("isValidUrl", () => {
  it("should return true for valid URLs", () => {
    expect(isValidUrl("https://example.com")).toBe(true);
    expect(isValidUrl("http://example.com")).toBe(true);
    expect(isValidUrl("https://example.com/path")).toBe(true);
    expect(isValidUrl("https://example.com:8080/path?query=value")).toBe(true);
    expect(isValidUrl("ftp://example.com")).toBe(true);
  });

  it("should return false for invalid URLs", () => {
    expect(isValidUrl("not a url")).toBe(false);
    expect(isValidUrl("")).toBe(false);
    expect(isValidUrl("example.com")).toBe(false);
    expect(isValidUrl("//example.com")).toBe(false);
    expect(isValidUrl("http://")).toBe(false);
  });
});
