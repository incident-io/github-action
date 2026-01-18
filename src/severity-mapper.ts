import * as core from "@actions/core";
import { SeverityMapping } from "./inputs.js";

/**
 * Maps GitHub severity levels to incident.io severity IDs
 *
 * Supports custom mapping via configuration or uses default mapping.
 *
 * @example
 * ```typescript
 * const mapper = new SeverityMapper({ critical: 'SEV1', high: 'SEV2' });
 * const mapped = mapper.map('critical'); // Returns 'SEV1'
 * ```
 */
export class SeverityMapper {
  private readonly mapping: SeverityMapping;

  /**
   * Default severity mapping from GitHub to incident.io
   */
  private static readonly DEFAULT_MAPPING: SeverityMapping = {
    critical: "critical",
    high: "high",
    error: "high",
    medium: "medium",
    warning: "medium",
    low: "low",
    info: "low",
  };

  /**
   * Creates a new SeverityMapper instance
   *
   * @param customMapping - Optional custom severity mapping
   */
  constructor(customMapping?: SeverityMapping) {
    this.mapping = {
      ...SeverityMapper.DEFAULT_MAPPING,
      ...customMapping,
    };
  }

  /**
   * Maps a severity level to its incident.io equivalent
   *
   * @param severity - The severity level to map
   * @returns The mapped severity ID
   */
  map(severity: string): string {
    const mapped = this.mapping[severity.toLowerCase()];

    if (!mapped) {
      core.warning(
        `Unknown severity level "${severity}", using "info" as fallback`,
      );
      return this.mapping.info ?? "info";
    }

    core.debug(`Mapped severity "${severity}" to "${mapped}"`);
    return mapped;
  }

  /**
   * Gets the current severity mapping configuration
   *
   * @returns The severity mapping object
   */
  getMapping(): SeverityMapping {
    return { ...this.mapping };
  }

  /**
   * Validates that all required incident.io severity IDs are configured
   *
   * @param requiredSeverities - Array of required severity IDs
   * @returns True if all required severities are configured
   */
  hasRequiredSeverities(requiredSeverities: string[]): boolean {
    const mappedValues = new Set(Object.values(this.mapping));
    return requiredSeverities.every((sev) => mappedValues.has(sev));
  }
}
