import { describe, it, expect, beforeEach } from "vitest";
import { SeverityMapper } from "../src/severity-mapper.js";

describe("SeverityMapper", () => {
  describe("default mapping", () => {
    let mapper: SeverityMapper;

    beforeEach(() => {
      mapper = new SeverityMapper();
    });

    it("should map critical to critical", () => {
      expect(mapper.map("critical")).toBe("critical");
    });

    it("should map high to high", () => {
      expect(mapper.map("high")).toBe("high");
    });

    it("should map error to high", () => {
      expect(mapper.map("error")).toBe("high");
    });

    it("should map warning to medium", () => {
      expect(mapper.map("warning")).toBe("medium");
    });

    it("should map medium to medium", () => {
      expect(mapper.map("medium")).toBe("medium");
    });

    it("should map info to low", () => {
      expect(mapper.map("info")).toBe("low");
    });

    it("should map low to low", () => {
      expect(mapper.map("low")).toBe("low");
    });

    it("should handle case-insensitive mapping", () => {
      expect(mapper.map("CRITICAL")).toBe("critical");
      expect(mapper.map("Error")).toBe("high");
    });

    it("should fallback to low for unknown severity", () => {
      // Default mapping returns the value for 'info' key which is 'low'
      expect(mapper.map("unknown")).toBe("low");
    });
  });

  describe("custom mapping", () => {
    it("should use custom mapping when provided", () => {
      const mapper = new SeverityMapper({
        critical: "SEV1",
        high: "SEV2",
        medium: "SEV3",
        low: "SEV4",
      });

      expect(mapper.map("critical")).toBe("SEV1");
      expect(mapper.map("high")).toBe("SEV2");
    });

    it("should merge custom mapping with default", () => {
      const mapper = new SeverityMapper({
        critical: "SEV1",
      });

      expect(mapper.map("critical")).toBe("SEV1");
      expect(mapper.map("high")).toBe("high"); // Uses default
    });
  });

  describe("getMapping", () => {
    it("should return current mapping configuration", () => {
      const mapper = new SeverityMapper({ critical: "SEV1" });
      const mapping = mapper.getMapping();

      expect(mapping.critical).toBe("SEV1");
      expect(mapping.high).toBeDefined();
    });

    it("should return a copy of the mapping", () => {
      const mapper = new SeverityMapper();
      const mapping = mapper.getMapping();
      mapping.critical = "modified";

      expect(mapper.map("critical")).toBe("critical");
    });
  });

  describe("hasRequiredSeverities", () => {
    it("should return true if all required severities are present", () => {
      const mapper = new SeverityMapper();
      expect(mapper.hasRequiredSeverities(["critical", "high", "low"])).toBe(
        true,
      );
    });

    it("should return false if required severities are missing", () => {
      const mapper = new SeverityMapper();
      expect(mapper.hasRequiredSeverities(["SEV1", "SEV2"])).toBe(false);
    });

    it("should work with custom mappings", () => {
      const mapper = new SeverityMapper({ critical: "SEV1" });
      expect(mapper.hasRequiredSeverities(["SEV1"])).toBe(true);
    });
  });
});
