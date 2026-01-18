import { describe, it, expect, vi, beforeEach, type Mock } from "vitest";
import { IncomingMessage } from "http";
import type { HttpClientResponse } from "@actions/http-client";

// Create shared mock functions - must be outside mock factory
let mockGet: Mock;
let mockPost: Mock;

// Mock @actions/http-client module with factory
vi.mock("@actions/http-client", () => ({
  HttpClient: vi.fn(function (this: unknown) {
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
      readBody: vi.fn(async () => body),
    } as unknown as HttpClientResponse;
  };

  describe("createAlert", () => {
    it("should create alert successfully with default endpoint", async () => {
      const mockResponse = createMockResponse(
        200,
        JSON.stringify({
          deduplication_key: "test-dedup-key",
          message: "Event accepted for processing",
          status: "accepted",
        }),
      );
      mockPost.mockResolvedValue(mockResponse);

      const result = await client.createAlert({
        title: "Test Alert",
        alert_source_id: "test-source-id",
        status: "firing",
        description: "Test Description",
        deduplication_key: "test-dedup-key",
      });

      expect(result.deduplication_key).toBe("test-dedup-key");
      expect(result.message).toBe("Event accepted for processing");
      expect(result.status).toBe("accepted");
      expect(mockPost).toHaveBeenCalledWith(
        "https://api.incident.io/v2/alert_events/http/test-source-id",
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
          deduplication_key: "test-key",
          message: "Event created",
          status: "created",
        }),
      );
      mockPost.mockResolvedValue(mockResponse);

      const result = await client.createAlert({
        title: "Test",
        alert_source_id: "test-source-id",
        status: "firing",
        deduplication_key: "test-key",
      });
      expect(result.deduplication_key).toBe("test-key");
      expect(result.message).toBe("Event created");
      expect(result.status).toBe("created");
    });

    it("should handle 202 accepted status", async () => {
      const mockResponse = createMockResponse(
        202,
        JSON.stringify({
          deduplication_key: "test-dedup-key",
          message: "Event accepted for processing",
          status: "accepted",
        }),
      );
      mockPost.mockResolvedValue(mockResponse);

      const result = await client.createAlert({
        title: "Test",
        alert_source_id: "test-source-id",
        status: "firing",
        deduplication_key: "test-dedup-key",
      });
      expect(result.deduplication_key).toBe("test-dedup-key");
      expect(result.message).toBe("Event accepted for processing");
      expect(result.status).toBe("accepted");
    });

    it("should throw error for non-2xx response", async () => {
      const mockResponse = createMockResponse(
        400,
        JSON.stringify({
          type: "validation_error",
          status: 400,
          errors: [{ message: "Title is required" }],
        }),
      );
      mockPost.mockResolvedValue(mockResponse);

      await expect(
        client.createAlert({
          title: "Test",
          alert_source_id: "test-source-id",
          status: "firing",
          deduplication_key: "test-dedup-key",
        }),
      ).rejects.toThrow(/incident.io API error/);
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
          deduplication_key: "test-key",
          message: "Event accepted",
          status: "accepted",
        }),
      );

      mockPost
        .mockResolvedValueOnce(rateLimitResponse)
        .mockResolvedValueOnce(successResponse);

      const result = await testClient.createAlert({
        title: "Test",
        alert_source_id: "test-source-id",
        status: "firing",
        deduplication_key: "test-key",
      });
      expect(result.deduplication_key).toBe("test-key");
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
          deduplication_key: "test-key",
          message: "Event accepted",
          status: "accepted",
        }),
      );

      mockPost
        .mockResolvedValueOnce(errorResponse)
        .mockResolvedValueOnce(successResponse);

      const result = await testClient.createAlert({
        title: "Test",
        alert_source_id: "test-source-id",
        status: "firing",
        deduplication_key: "test-key",
      });
      expect(result.deduplication_key).toBe("test-key");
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

      await expect(
        testClient.createAlert({
          title: "Test",
          alert_source_id: "test-source-id",
          status: "firing",
          deduplication_key: "test-key",
        }),
      ).rejects.toThrow(/Failed to create alert/);

      // Should retry 3 times + initial attempt = 4 calls
      expect(mockPost).toHaveBeenCalledTimes(4);
    }, 10000);

    it("should include all alert fields in request", async () => {
      const mockResponse = createMockResponse(
        200,
        JSON.stringify({
          deduplication_key: "key-123",
          message: "Event accepted",
          status: "accepted",
        }),
      );
      mockPost.mockResolvedValue(mockResponse);

      await client.createAlert({
        title: "Test Alert",
        alert_source_id: "test-source-id",
        status: "firing",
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

      await expect(
        client.createAlert({
          title: "",
          alert_source_id: "test-source-id",
          status: "firing",
          deduplication_key: "test-key",
        }),
      ).rejects.toThrow(/Title is required/);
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

      await expect(
        client.createAlert({
          title: "Test",
          alert_source_id: "test-source-id",
          status: "firing",
          deduplication_key: "test-key",
        }),
      ).rejects.toThrow(/Invalid request/);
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

      await expect(
        client.createAlert({
          title: "Test",
          alert_source_id: "test-source-id",
          status: "firing",
          deduplication_key: "test-key",
        }),
      ).rejects.toThrow(/Unknown error/);
    });

    it("should handle non-JSON error response", async () => {
      const mockResponse = createMockResponse(500, "Internal Server Error");
      mockResponse.readBody = vi.fn(async () => "Internal Server Error");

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

      await expect(
        testClient.createAlert({
          title: "Test",
          alert_source_id: "test-source-id",
          status: "firing",
          deduplication_key: "test-key",
        }),
      ).rejects.toThrow(/Failed to create alert/);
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

      await expect(
        testClient.createAlert({
          title: "Test",
          alert_source_id: "test-source-id",
          status: "firing",
          deduplication_key: "test-key",
        }),
      ).rejects.toThrow(/Network error/);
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
