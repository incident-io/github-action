import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { IncidentIOClient } from "../src/incident-client.js";
import { CreateAlertRequest, CreateAlertResponse } from "../src/incident.js";

/**
 * Integration tests for incident.io API
 *
 * These tests make real API calls to incident.io and require:
 * - INCIDENT_IO_API_KEY environment variable
 * - INCIDENT_IO_ALERT_SOURCE_ID environment variable
 * - A test incident.io workspace
 *
 * Run with: npm run test:integration
 *
 * To skip: Don't set INCIDENT_IO_API_KEY or INCIDENT_IO_ALERT_SOURCE_ID
 */

const TEST_API_KEY = process.env.INCIDENT_IO_API_KEY;
const TEST_ALERT_SOURCE_ID = process.env.INCIDENT_IO_ALERT_SOURCE_ID;
const SHOULD_SKIP = !TEST_API_KEY || !TEST_ALERT_SOURCE_ID;

// Use GitHub Actions run ID for deduplication, fallback to process PID for local runs
const TEST_RUN_ID = process.env.GITHUB_RUN_ID || `local-${process.pid}`;

describe.skipIf(SHOULD_SKIP)("IncidentIOClient Integration Tests", () => {
  let client: IncidentIOClient;
  const firedAlertKeys: string[] = [];

  beforeAll(() => {
    client = new IncidentIOClient({ apiKey: TEST_API_KEY! });
  });

  afterAll(async () => {
    // Batch cleanup: resolve all fired alerts
    if (firedAlertKeys.length > 0) {
      await Promise.allSettled(
        firedAlertKeys.map((dedupKey) =>
          client.createAlert({
            title: "[Integration Test] Cleanup",
            alert_source_id: TEST_ALERT_SOURCE_ID!,
            status: "resolved",
            description: "Automatically resolved after integration tests",
            severity: "low",
            deduplication_key: dedupKey,
          }),
        ),
      );
    }
  });

  describe("createAlert", () => {
    it("should create alert with minimal required fields", async () => {
      const dedupKey = `${TEST_RUN_ID}-minimal`;
      firedAlertKeys.push(dedupKey);

      const payload: CreateAlertRequest = {
        title: "[Integration Test] Minimal Alert",
        alert_source_id: TEST_ALERT_SOURCE_ID!,
        status: "firing",
        description: "Created by automated integration test",
        severity: "low",
        source_url:
          "https://github.com/incident-io/github-action/actions/runs/test",
        deduplication_key: dedupKey,
      };

      const result = await client.createAlert(payload);

      expect(result).toBeDefined();
      expect(result.deduplication_key).toBeDefined();
      expect(typeof result.deduplication_key).toBe("string");
      expect(result.message).toBeDefined();
      expect(result.status).toBeDefined();
    });

    it("should create alert with all optional fields", async () => {
      const dedupKey = `${TEST_RUN_ID}-full-alert`;
      firedAlertKeys.push(dedupKey);

      const timestamp = new Date().toISOString();
      const payload: CreateAlertRequest = {
        title: "[Integration Test] Full Alert",
        alert_source_id: TEST_ALERT_SOURCE_ID!,
        status: "firing",
        description: "Alert with all fields populated for testing",
        severity: "medium",
        source_url:
          "https://github.com/incident-io/github-action/actions/runs/full-test",
        deduplication_key: dedupKey,
        metadata: {
          test_type: "integration",
          timestamp,
          repository: "incident-io/github-action",
          workflow: "Integration Tests",
        },
      };

      const result = await client.createAlert(payload);

      expect(result).toBeDefined();
      expect(result.deduplication_key).toBeDefined();
      expect(result.message).toBeDefined();
      expect(result.status).toBeDefined();
    });

    it("should handle different severity levels", async () => {
      const severities = ["critical", "high", "medium", "low"] as const;

      for (const severity of severities) {
        const dedupKey = `${TEST_RUN_ID}-severity-${severity}`;
        firedAlertKeys.push(dedupKey);

        const payload: CreateAlertRequest = {
          title: `[Integration Test] ${severity.toUpperCase()} Severity Alert`,
          alert_source_id: TEST_ALERT_SOURCE_ID!,
          status: "firing",
          description: `Testing ${severity} severity level`,
          severity,
          source_url: "https://github.com/incident-io/github-action",
          deduplication_key: dedupKey,
        };

        const result = await client.createAlert(payload);
        expect(result.deduplication_key).toBeDefined();
        expect(result.message).toBeDefined();
        expect(result.status).toBeDefined();
      }
    });

    it("should deduplicate alerts with same deduplication_key", async () => {
      const dedupKey = `${TEST_RUN_ID}-dedup-test`;
      firedAlertKeys.push(dedupKey);

      // Create first alert
      const payload1: CreateAlertRequest = {
        title: "[Integration Test] Dedup Test 1",
        alert_source_id: TEST_ALERT_SOURCE_ID!,
        status: "firing",
        description: "First alert with dedup key",
        severity: "low",
        source_url: "https://github.com/incident-io/github-action",
        deduplication_key: dedupKey,
      };

      await client.createAlert(payload1);

      // Create second alert with same dedup key
      const payload2: CreateAlertRequest = {
        title: "[Integration Test] Dedup Test 2",
        alert_source_id: TEST_ALERT_SOURCE_ID!,
        status: "firing",
        description: "Second alert with same dedup key",
        severity: "medium",
        source_url: "https://github.com/incident-io/github-action",
        deduplication_key: dedupKey,
      };

      const result2 = await client.createAlert(payload2);

      // incident.io should return same alert or handle deduplication
      // The exact behavior depends on incident.io's deduplication strategy
      expect(result2.deduplication_key).toBeDefined();
      expect(result2.message).toBeDefined();
      expect(result2.status).toBeDefined();
    });

    it("should handle metadata with various data types", async () => {
      const dedupKey = `${TEST_RUN_ID}-metadata-types`;
      firedAlertKeys.push(dedupKey);

      const payload: CreateAlertRequest = {
        title: "[Integration Test] Metadata Types Test",
        alert_source_id: TEST_ALERT_SOURCE_ID!,
        status: "firing",
        description: "Testing various metadata field types",
        severity: "low",
        source_url: "https://github.com/incident-io/github-action",
        deduplication_key: dedupKey,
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
      expect(result.deduplication_key).toBeDefined();
      expect(result.message).toBeDefined();
      expect(result.status).toBeDefined();
    });
  });

  describe("error handling", () => {
    it("should handle malformed alert payload gracefully", async () => {
      // Missing required title field
      const invalidPayload = {
        alert_source_id: TEST_ALERT_SOURCE_ID!,
        description: "Missing title",
        severity: "low",
      } as CreateAlertRequest;

      await expect(client.createAlert(invalidPayload)).rejects.toThrow();
    });

    it("should handle invalid severity level", async () => {
      const payload = {
        title: "[Integration Test] Invalid Severity",
        alert_source_id: TEST_ALERT_SOURCE_ID!,
        description: "Testing invalid severity",
        severity: "invalid-severity-level",
        source_url: "https://github.com/incident-io/github-action",
      } as CreateAlertRequest;

      await expect(client.createAlert(payload)).rejects.toThrow();
    });
  });

  describe("rate limiting", () => {
    it("should handle rate limiting with retry", async () => {
      // Create multiple alerts rapidly to potentially trigger rate limiting
      // The client should automatically retry
      const dedupKeys = Array.from(
        { length: 5 },
        (_, i) => `${TEST_RUN_ID}-rate-limit-${i}`,
      );
      firedAlertKeys.push(...dedupKeys);

      const promises = dedupKeys.map((dedupKey, i) =>
        client.createAlert({
          title: `[Integration Test] Rate Limit Test ${i}`,
          alert_source_id: TEST_ALERT_SOURCE_ID!,
          status: "firing",
          description: `Alert ${i + 1} of 5 for rate limit testing`,
          severity: "low",
          source_url: "https://github.com/incident-io/github-action",
          deduplication_key: dedupKey,
        }),
      );

      const results = await Promise.all(promises);
      expect(results).toHaveLength(5);
      results.forEach((result: CreateAlertResponse) => {
        expect(result.deduplication_key).toBeDefined();
        expect(result.message).toBeDefined();
        expect(result.status).toBeDefined();
      });
    }, 30000); // Extended timeout for rate limit retries
  });
});
