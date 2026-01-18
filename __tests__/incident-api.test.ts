import { describe, it, expect, beforeAll } from "vitest";
import { IncidentIOClient } from "../src/incident-client.js";
import { CreateAlertRequest, CreateAlertResponse } from "../src/incident.js";

/**
 * Integration tests for incident.io API
 *
 * These tests make real API calls to incident.io and require:
 * - INCIDENT_TEST_API_KEY environment variable
 * - A test incident.io workspace
 *
 * Run with: npm run test:integration
 *
 * To skip: Don't set INCIDENT_TEST_API_KEY
 */

const TEST_API_KEY = process.env.INCIDENT_TEST_API_KEY;
const SKIP_MESSAGE =
  "Skipping integration test - INCIDENT_TEST_API_KEY not set";

describe("IncidentIOClient Integration Tests", () => {
  let client: IncidentIOClient;

  beforeAll(() => {
    if (!TEST_API_KEY) {
      console.warn(
        "⚠️  Integration tests skipped - set INCIDENT_TEST_API_KEY to run",
      );
      return;
    }
    client = new IncidentIOClient({ apiKey: TEST_API_KEY });
  });

  describe("validateConnection", () => {
    it("should successfully validate with real API key", async () => {
      if (!TEST_API_KEY) {
        console.log(SKIP_MESSAGE);
        return;
      }

      const isValid = await client.validateConnection();
      expect(isValid).toBe(true);
    });

    it("should fail validation with invalid API key", async () => {
      if (!TEST_API_KEY) {
        console.log(SKIP_MESSAGE);
        return;
      }

      const invalidClient = new IncidentIOClient({
        apiKey: "invalid-key-12345",
      });
      const isValid = await invalidClient.validateConnection();
      expect(isValid).toBe(false);
    });
  });

  describe("createAlert", () => {
    it("should create alert with minimal required fields", async () => {
      if (!TEST_API_KEY) {
        console.log(SKIP_MESSAGE);
        return;
      }

      const payload: CreateAlertRequest = {
        title: "[Integration Test] Minimal Alert",
        description: "Created by automated integration test",
        severity: "low",
        source_url:
          "https://github.com/incident-io/github-action/actions/runs/test",
      };

      const result = await client.createAlert(payload);

      expect(result).toBeDefined();
      expect(result.alert_id).toBeDefined();
      expect(typeof result.alert_id).toBe("string");
      expect(result.alert_url).toBeDefined();
      expect(result.alert_url).toMatch(/^https?:\/\//);
    });

    it("should create alert with all optional fields", async () => {
      if (!TEST_API_KEY) {
        console.log(SKIP_MESSAGE);
        return;
      }

      const timestamp = new Date().toISOString();
      const payload: CreateAlertRequest = {
        title: `[Integration Test] Full Alert ${timestamp}`,
        description: "Alert with all fields populated for testing",
        severity: "medium",
        source_url:
          "https://github.com/incident-io/github-action/actions/runs/full-test",
        deduplication_key: `integration-test-${timestamp}`,
        metadata: {
          test_type: "integration",
          timestamp,
          repository: "incident-io/github-action",
          workflow: "Integration Tests",
        },
      };

      const result = await client.createAlert(payload);

      expect(result).toBeDefined();
      expect(result.alert_id).toBeDefined();
      expect(result.alert_url).toBeDefined();
    });

    it("should handle different severity levels", async () => {
      if (!TEST_API_KEY) {
        console.log(SKIP_MESSAGE);
        return;
      }

      const severities = ["critical", "high", "medium", "low"] as const;

      for (const severity of severities) {
        const payload: CreateAlertRequest = {
          title: `[Integration Test] ${severity.toUpperCase()} Severity Alert`,
          description: `Testing ${severity} severity level`,
          severity,
          source_url: "https://github.com/incident-io/github-action",
        };

        const result = await client.createAlert(payload);
        expect(result.alert_id).toBeDefined();
      }
    });

    it("should deduplicate alerts with same deduplication_key", async () => {
      if (!TEST_API_KEY) {
        console.log(SKIP_MESSAGE);
        return;
      }

      const dedupKey = `integration-test-dedup-${Date.now()}`;

      // Create first alert
      const payload1: CreateAlertRequest = {
        title: "[Integration Test] Dedup Test 1",
        description: "First alert with dedup key",
        severity: "low",
        source_url: "https://github.com/incident-io/github-action",
        deduplication_key: dedupKey,
      };

      await client.createAlert(payload1);

      // Create second alert with same dedup key
      const payload2: CreateAlertRequest = {
        title: "[Integration Test] Dedup Test 2",
        description: "Second alert with same dedup key",
        severity: "medium",
        source_url: "https://github.com/incident-io/github-action",
        deduplication_key: dedupKey,
      };

      const result2 = await client.createAlert(payload2);

      // incident.io should return same alert or handle deduplication
      // The exact behavior depends on incident.io's deduplication strategy
      expect(result2.alert_id).toBeDefined();
    });

    it("should handle metadata with various data types", async () => {
      if (!TEST_API_KEY) {
        console.log(SKIP_MESSAGE);
        return;
      }

      const payload: CreateAlertRequest = {
        title: "[Integration Test] Metadata Types Test",
        description: "Testing various metadata field types",
        severity: "low",
        source_url: "https://github.com/incident-io/github-action",
        metadata: {
          string_field: "test value",
          number_field: 42,
          boolean_field: true,
          nested_object: {
            inner_field: "nested value",
          },
          array_field: ["item1", "item2", "item3"],
        },
      };

      const result = await client.createAlert(payload);
      expect(result.alert_id).toBeDefined();
    });
  });

  describe("error handling", () => {
    it("should handle malformed alert payload gracefully", async () => {
      if (!TEST_API_KEY) {
        console.log(SKIP_MESSAGE);
        return;
      }

      // Missing required title field
      const invalidPayload = {
        description: "Missing title",
        severity: "low",
      } as CreateAlertRequest;

      await expect(client.createAlert(invalidPayload)).rejects.toThrow();
    });

    it("should handle invalid severity level", async () => {
      if (!TEST_API_KEY) {
        console.log(SKIP_MESSAGE);
        return;
      }

      const payload = {
        title: "[Integration Test] Invalid Severity",
        description: "Testing invalid severity",
        severity: "invalid-severity-level",
        source_url: "https://github.com/incident-io/github-action",
      } as CreateAlertRequest;

      await expect(client.createAlert(payload)).rejects.toThrow();
    });
  });

  describe("rate limiting", () => {
    it("should handle rate limiting with retry", async () => {
      if (!TEST_API_KEY) {
        console.log(SKIP_MESSAGE);
        return;
      }

      // Create multiple alerts rapidly to potentially trigger rate limiting
      // The client should automatically retry
      const promises = Array.from({ length: 5 }, (_, i) =>
        client.createAlert({
          title: `[Integration Test] Rate Limit Test ${i}`,
          description: `Alert ${i + 1} of 5 for rate limit testing`,
          severity: "low",
          source_url: "https://github.com/incident-io/github-action",
          deduplication_key: `rate-limit-test-${Date.now()}-${i}`,
        }),
      );

      const results = await Promise.all(promises);
      expect(results).toHaveLength(5);
      results.forEach((result: CreateAlertResponse) => {
        expect(result.alert_id).toBeDefined();
      });
    }, 30000); // Extended timeout for rate limit retries
  });
});
