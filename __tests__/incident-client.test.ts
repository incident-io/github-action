import { describe, it, expect, vi, beforeEach } from "vitest";
import { IncomingMessage } from "http";
import type { HttpClientResponse } from "@actions/http-client";

// Create shared mock functions - must be outside mock factory
let mockGet: vi.Mock;
let mockPost: vi.Mock;

// Mock @actions/http-client module with factory
vi.mock("@actions/http-client", () => ({
  HttpClient: vi.fn().mockImplementation(() => {
    // Create new mocks for each client instance
    mockGet = vi.fn();
    mockPost = vi.fn();

    return {
      get: mockGet,
      post: mockPost,
      patch: vi.fn(),
      put: vi.fn(),
      del: vi.fn(),
      options: vi.fn(),
      head: vi.fn(),
    };
  }),
}));

// Mock @actions/core
vi.mock("@actions/core");

// Import the module under test AFTER setting up mocks
import { IncidentIOClient } from "../src/incident-client.js";

describe("IncidentClient", () => {
  let client: IncidentIOClient;

  beforeEach(() => {
    vi.clearAllMocks();
    client = new IncidentIOClient({ apiKey: "test-api-key" });
  });

  const createMockResponse = (
    statusCode: number,
    body: string,
  ): HttpClientResponse => {
    const message = {
      statusCode,
    } as IncomingMessage;

    return {
      message,
      readBody: vi.fn().mockResolvedValue(body),
    } as unknown as HttpClientResponse;
  };

  describe("validateConnection", () => {
    it("should return true for successful connection", async () => {
      const mockResponse = createMockResponse(200, "[]");
      mockGet.mockResolvedValue(mockResponse);

      const result = await client.validateConnection();
      expect(result).toBe(true);
    });

    it("should return true for 404 response", async () => {
      const mockResponse = createMockResponse(404, "Not found");
      mockGet.mockResolvedValue(mockResponse);

      const result = await client.validateConnection();
      expect(result).toBe(true);
    });

    it("should return false for other status codes", async () => {
      const mockResponse = createMockResponse(500, "Server Error");
      mockGet.mockResolvedValue(mockResponse);

      const result = await client.validateConnection();
      expect(result).toBe(false);
    });

    it("should throw error for failed connection", async () => {
      mockGet.mockRejectedValue(new Error("Network error"));

      await expect(client.validateConnection()).rejects.toThrow(
        /Failed to validate incident.io API connection/,
      );
    });
  });

  describe("createAlert", () => {
    it("should create alert successfully", async () => {
      const mockResponse = createMockResponse(
        200,
        JSON.stringify({
          alert_id: "alert-123",
          alert_url: "https://app.incident.io/alerts/123",
          status: "created",
        }),
      );
      mockPost.mockResolvedValue(mockResponse);

      const result = await client.createAlert({
        title: "Test Alert",
        description: "Test Description",
      });

      expect(result.alert_id).toBe("alert-123");
      expect(result.alert_url).toBe("https://app.incident.io/alerts/123");
      expect(mockPost).toHaveBeenCalledWith(
        "https://api.incident.io/v2/alert_events",
        expect.any(String),
        expect.objectContaining({
          Authorization: "Bearer test-api-key",
        }),
      );
    });

    it("should handle 201 created status", async () => {
      const mockResponse = createMockResponse(
        201,
        JSON.stringify({
          alert_id: "alert-123",
          alert_url: "https://app.incident.io/alerts/123",
          status: "created",
        }),
      );
      mockPost.mockResolvedValue(mockResponse);

      const result = await client.createAlert({ title: "Test" });
      expect(result.alert_id).toBe("alert-123");
    });

    it("should throw error for non-200/201 response", async () => {
      const mockResponse = createMockResponse(
        400,
        JSON.stringify({
          type: "validation_error",
          status: 400,
          errors: [{ message: "Title is required" }],
        }),
      );
      mockPost.mockResolvedValue(mockResponse);

      await expect(client.createAlert({ title: "Test" })).rejects.toThrow(
        /incident.io API error/,
      );
    });

    it("should retry on 429 rate limit", async () => {
      const testClient = new IncidentIOClient({
        apiKey: "test-key",
        retryConfig: {
          maxRetries: 3,
          initialDelayMs: 1,
          maxDelayMs: 10,
          backoffMultiplier: 2,
        },
      });

      const rateLimitResponse = createMockResponse(429, "Rate limited");
      const successResponse = createMockResponse(
        200,
        JSON.stringify({
          alert_id: "123",
          alert_url: "url",
          status: "created",
        }),
      );

      mockPost
        .mockResolvedValueOnce(rateLimitResponse)
        .mockResolvedValueOnce(successResponse);

      const result = await testClient.createAlert({ title: "Test" });
      expect(result.alert_id).toBe("123");
      expect(mockPost).toHaveBeenCalledTimes(2);
    }, 10000);

    it("should retry on 500 server error", async () => {
      const testClient = new IncidentIOClient({
        apiKey: "test-key",
        retryConfig: {
          maxRetries: 3,
          initialDelayMs: 1,
          maxDelayMs: 10,
          backoffMultiplier: 2,
        },
      });

      const errorResponse = createMockResponse(500, "Internal Server Error");
      const successResponse = createMockResponse(
        200,
        JSON.stringify({
          alert_id: "123",
          alert_url: "url",
          status: "created",
        }),
      );

      mockPost
        .mockResolvedValueOnce(errorResponse)
        .mockResolvedValueOnce(successResponse);

      const result = await testClient.createAlert({ title: "Test" });
      expect(result.alert_id).toBe("123");
    }, 10000);

    it("should fail after max retries", async () => {
      const errorResponse = createMockResponse(500, "Internal Server Error");

      // Create client with shorter retry delays for testing
      const testClient = new IncidentIOClient({
        apiKey: "test-key",
        retryConfig: {
          maxRetries: 3,
          initialDelayMs: 1,
          maxDelayMs: 10,
          backoffMultiplier: 1,
        },
      });

      mockPost.mockResolvedValue(errorResponse);

      await expect(testClient.createAlert({ title: "Test" })).rejects.toThrow(
        /Failed to create alert/,
      );

      // Should retry 3 times + initial attempt = 4 calls
      expect(mockPost).toHaveBeenCalledTimes(4);
    }, 10000);

    it("should include all alert fields in request", async () => {
      const mockResponse = createMockResponse(
        200,
        JSON.stringify({
          alert_id: "123",
          alert_url: "url",
          status: "created",
        }),
      );
      mockPost.mockResolvedValue(mockResponse);

      await client.createAlert({
        title: "Test Alert",
        description: "Test Description",
        severity: "critical",
        deduplication_key: "key-123",
        metadata: { custom: "field" },
        source: "test",
        source_url: "https://example.com",
      });

      const callArgs = mockPost.mock.calls[0];
      const requestBody = JSON.parse(callArgs[1]);

      expect(requestBody).toMatchObject({
        title: "Test Alert",
        description: "Test Description",
        severity: "critical",
        deduplication_key: "key-123",
        metadata: { custom: "field" },
        source: "test",
        source_url: "https://example.com",
      });
    });
  });

  describe("error handling", () => {
    it("should parse API error response", async () => {
      const mockResponse = createMockResponse(
        422,
        JSON.stringify({
          type: "validation_error",
          status: 422,
          errors: [
            { field: "title", message: "Title is required", code: "required" },
          ],
        }),
      );
      mockPost.mockResolvedValue(mockResponse);

      await expect(client.createAlert({ title: "" })).rejects.toThrow(
        /Title is required/,
      );
    });

    it("should handle API error with message field", async () => {
      const mockResponse = createMockResponse(
        400,
        JSON.stringify({
          type: "bad_request",
          status: 400,
          message: "Invalid request",
        }),
      );
      mockPost.mockResolvedValue(mockResponse);

      await expect(client.createAlert({ title: "Test" })).rejects.toThrow(
        /Invalid request/,
      );
    });

    it("should handle API error without errors or message", async () => {
      const mockResponse = createMockResponse(
        400,
        JSON.stringify({
          type: "bad_request",
          status: 400,
        }),
      );
      mockPost.mockResolvedValue(mockResponse);

      await expect(client.createAlert({ title: "Test" })).rejects.toThrow(
        /Unknown error/,
      );
    });

    it("should handle non-JSON error response", async () => {
      const mockResponse = createMockResponse(500, "Internal Server Error");
      mockResponse.readBody = vi
        .fn()
        .mockResolvedValue("Internal Server Error");

      // Create client with shorter retry delays for testing
      const testClient = new IncidentIOClient({
        apiKey: "test-key",
        retryConfig: {
          maxRetries: 3,
          initialDelayMs: 1,
          maxDelayMs: 10,
          backoffMultiplier: 1,
        },
      });

      mockPost.mockResolvedValue(mockResponse);

      await expect(testClient.createAlert({ title: "Test" })).rejects.toThrow(
        /Failed to create alert/,
      );
    }, 10000);

    it("should handle network errors during retry", async () => {
      const testClient = new IncidentIOClient({
        apiKey: "test-key",
        retryConfig: {
          maxRetries: 2,
          initialDelayMs: 1,
          maxDelayMs: 10,
          backoffMultiplier: 1,
        },
      });

      mockPost.mockRejectedValue(new Error("Network error"));

      await expect(testClient.createAlert({ title: "Test" })).rejects.toThrow(
        /Network error/,
      );
    }, 10000);
  });

  describe("custom configuration", () => {
    it("should use custom base URL", () => {
      const customClient = new IncidentIOClient({
        apiKey: "test-key",
        baseUrl: "https://custom.incident.io",
      });

      expect(customClient).toBeDefined();
    });

    it("should use custom timeout", () => {
      const customClient = new IncidentIOClient({
        apiKey: "test-key",
        timeout: 5000,
      });

      expect(customClient).toBeDefined();
    });
  });
});
