import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import * as core from "@actions/core";
import {
  ActionError,
  handleActionError,
  isError,
  withErrorHandling,
} from "../src/error-handler.js";

// Mock @actions/core
vi.mock("@actions/core");

describe("ActionError", () => {
  it("should create an ActionError with default values", () => {
    const error = new ActionError("Test error");
    expect(error.message).toBe("Test error");
    expect(error.exitCode).toBe(1);
    expect(error.shouldReport).toBe(true);
    expect(error.name).toBe("ActionError");
  });

  it("should create an ActionError with custom values", () => {
    const error = new ActionError("Test error", 2, false);
    expect(error.message).toBe("Test error");
    expect(error.exitCode).toBe(2);
    expect(error.shouldReport).toBe(false);
  });
});

describe("handleActionError", () => {
  let mockExit: ReturnType<typeof vi.spyOn>;
  let mockSetFailed: ReturnType<typeof vi.spyOn>;
  let mockInfo: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    mockExit = vi.spyOn(process, "exit").mockImplementation((() => {
      throw new Error("process.exit called");
    }) as never);
    mockSetFailed = vi.spyOn(core, "setFailed").mockImplementation(() => {});
    mockInfo = vi.spyOn(core, "info").mockImplementation(() => {});
  });

  afterEach(() => {
    mockExit.mockRestore();
    mockSetFailed.mockRestore();
    mockInfo.mockRestore();
  });

  it("should handle ActionError with shouldReport true", () => {
    const error = new ActionError("Test error", 1, true);

    expect(() => handleActionError(error)).toThrow("process.exit called");
    expect(mockSetFailed).toHaveBeenCalledWith("Test error");
    expect(mockExit).toHaveBeenCalledWith(1);
  });

  it("should handle ActionError with shouldReport false", () => {
    const error = new ActionError("Test error", 0, false);

    expect(() => handleActionError(error)).toThrow("process.exit called");
    expect(mockInfo).toHaveBeenCalledWith("Test error");
    expect(mockExit).toHaveBeenCalledWith(0);
  });

  it("should handle Error with 401 authentication message", () => {
    const error = new Error("Request failed with 401 unauthorized");

    expect(() => handleActionError(error)).toThrow("process.exit called");
    expect(mockSetFailed).toHaveBeenCalledWith(
      expect.stringContaining("401 unauthorized"),
    );
    expect(mockSetFailed).toHaveBeenCalledWith(
      expect.stringContaining("incident-api-key"),
    );
    expect(mockExit).toHaveBeenCalledWith(1);
  });

  it("should handle Error with rate limit message", () => {
    const error = new Error("429 rate limit exceeded");

    expect(() => handleActionError(error)).toThrow("process.exit called");
    expect(mockSetFailed).toHaveBeenCalledWith(
      expect.stringContaining("rate limit"),
    );
    expect(mockSetFailed).toHaveBeenCalledWith(
      expect.stringContaining("retry"),
    );
    expect(mockExit).toHaveBeenCalledWith(1);
  });

  it("should handle Error with network error ENOTFOUND", () => {
    const error = new Error("getaddrinfo ENOTFOUND api.incident.io");

    expect(() => handleActionError(error)).toThrow("process.exit called");
    expect(mockSetFailed).toHaveBeenCalledWith(
      expect.stringContaining("ENOTFOUND"),
    );
    expect(mockSetFailed).toHaveBeenCalledWith(
      expect.stringContaining("network connection"),
    );
    expect(mockExit).toHaveBeenCalledWith(1);
  });

  it("should handle Error with network error ECONNREFUSED", () => {
    const error = new Error("connect ECONNREFUSED");

    expect(() => handleActionError(error)).toThrow("process.exit called");
    expect(mockSetFailed).toHaveBeenCalledWith(
      expect.stringContaining("ECONNREFUSED"),
    );
    expect(mockSetFailed).toHaveBeenCalledWith(
      expect.stringContaining("network connection"),
    );
    expect(mockExit).toHaveBeenCalledWith(1);
  });

  it("should handle Error with template syntax error", () => {
    const error = new Error("Invalid template syntax");

    expect(() => handleActionError(error)).toThrow("process.exit called");
    expect(mockSetFailed).toHaveBeenCalledWith(
      expect.stringContaining("template"),
    );
    expect(mockSetFailed).toHaveBeenCalledWith(
      expect.stringContaining("{{variable}}"),
    );
    expect(mockExit).toHaveBeenCalledWith(1);
  });

  it("should handle Error with validation error", () => {
    const error = new Error("Invalid action inputs: missing field");

    expect(() => handleActionError(error)).toThrow("process.exit called");
    expect(mockSetFailed).toHaveBeenCalledWith(
      expect.stringContaining("Invalid action inputs"),
    );
    expect(mockSetFailed).toHaveBeenCalledWith(
      expect.stringContaining("documentation"),
    );
    expect(mockExit).toHaveBeenCalledWith(1);
  });

  it("should handle generic Error without enhancement", () => {
    const error = new Error("Generic error message");

    expect(() => handleActionError(error)).toThrow("process.exit called");
    expect(mockSetFailed).toHaveBeenCalledWith("Generic error message");
    expect(mockExit).toHaveBeenCalledWith(1);
  });

  it("should handle unknown error types", () => {
    const error = "String error";

    expect(() => handleActionError(error)).toThrow("process.exit called");
    expect(mockSetFailed).toHaveBeenCalledWith("Unknown error: String error");
    expect(mockExit).toHaveBeenCalledWith(1);
  });
});

describe("isError", () => {
  it("should return true for Error instances", () => {
    expect(isError(new Error("test"))).toBe(true);
    expect(isError(new TypeError("test"))).toBe(true);
    expect(isError(new ActionError("test"))).toBe(true);
  });

  it("should return false for non-Error values", () => {
    expect(isError("string")).toBe(false);
    expect(isError(123)).toBe(false);
    expect(isError(null)).toBe(false);
    expect(isError(undefined)).toBe(false);
    expect(isError({})).toBe(false);
  });
});

describe("withErrorHandling", () => {
  let mockExit: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    mockExit = vi.spyOn(process, "exit").mockImplementation((() => {
      throw new Error("process.exit called");
    }) as never);
  });

  afterEach(() => {
    mockExit.mockRestore();
  });

  it("should return the result of successful async function", async () => {
    const fn = vi.fn(async () => "success");
    const result = await withErrorHandling(fn);
    expect(result).toBe("success");
    expect(fn).toHaveBeenCalled();
  });

  it("should handle errors from async function", async () => {
    const fn = vi.fn(async () => {
      throw new Error("test error");
    });

    await expect(withErrorHandling(fn)).rejects.toThrow("process.exit called");
    expect(fn).toHaveBeenCalled();
  });
});
