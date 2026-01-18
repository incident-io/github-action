import * as core from "@actions/core";
import { Context } from "@actions/github/lib/context.js";
import { EventFilter } from "./inputs.js";

/**
 * Evaluates event filters to determine if an alert should be dispatched
 *
 * Supports filtering by labels, branches, severities, and event types.
 *
 * @example
 * ```typescript
 * const filter = new EventFilterEvaluator({ labels: ['critical'] });
 * const shouldDispatch = filter.evaluate(githubContext, 'critical');
 * ```
 */
export class EventFilterEvaluator {
  private readonly filters: EventFilter;

  /**
   * Creates a new EventFilterEvaluator instance
   *
   * @param filters - The event filter configuration
   */
  constructor(filters: EventFilter) {
    this.filters = filters;
  }

  /**
   * Evaluates whether an event should trigger an alert
   *
   * @param context - GitHub context
   * @param severity - Current severity level
   * @param labels - PR or issue labels (if applicable)
   * @returns True if the event should trigger an alert
   */
  evaluate(context: Context, severity?: string, labels?: string[]): boolean {
    // If no filters configured, always dispatch
    if (Object.keys(this.filters).length === 0) {
      return true;
    }

    // Check branch filter
    if (this.filters.branches && this.filters.branches.length > 0) {
      const branch = this.extractBranch(context);
      if (branch && !this.matchesPattern(branch, this.filters.branches)) {
        core.info(
          `Event filtered out: branch "${branch}" not in allowed branches`,
        );
        return false;
      }
    }

    // Check severity filter
    if (
      this.filters.severities &&
      this.filters.severities.length > 0 &&
      severity
    ) {
      if (!this.filters.severities.includes(severity.toLowerCase())) {
        core.info(
          `Event filtered out: severity "${severity}" not in allowed severities`,
        );
        return false;
      }
    }

    // Check labels filter
    if (this.filters.labels && this.filters.labels.length > 0) {
      if (!labels || labels.length === 0) {
        core.info(
          "Event filtered out: no labels present but labels filter is configured",
        );
        return false;
      }

      const hasMatchingLabel = this.filters.labels.some((filterLabel) =>
        labels.some((label) => this.matchesPattern(label, [filterLabel])),
      );

      if (!hasMatchingLabel) {
        core.info(
          `Event filtered out: labels ${JSON.stringify(labels)} do not match filter`,
        );
        return false;
      }
    }

    // Check event type filter
    if (this.filters.events && this.filters.events.length > 0) {
      if (!this.filters.events.includes(context.eventName)) {
        core.info(
          `Event filtered out: event type "${context.eventName}" not in allowed events`,
        );
        return false;
      }
    }

    return true;
  }

  /**
   * Extracts the branch name from GitHub context
   */
  private extractBranch(context: Context): string | undefined {
    // For push events
    if (context.ref?.startsWith("refs/heads/")) {
      return context.ref.replace("refs/heads/", "");
    }

    // For pull request events
    const pullRequest = context.payload.pull_request as
      | { head?: { ref?: string } }
      | undefined;
    if (pullRequest?.head?.ref) {
      return pullRequest.head.ref;
    }

    return undefined;
  }

  /**
   * Checks if a value matches any pattern in the list
   *
   * Supports wildcards (* and ?)
   */
  private matchesPattern(value: string, patterns: string[]): boolean {
    return patterns.some((pattern) => {
      // Convert wildcard pattern to regex
      const regexPattern = pattern
        .replace(/[.+^${}()|[\]\\]/g, "\\$&") // Escape special regex chars
        .replace(/\*/g, ".*") // * matches any characters
        .replace(/\?/g, "."); // ? matches single character

      const regex = new RegExp(`^${regexPattern}$`, "i");
      return regex.test(value);
    });
  }

  /**
   * Gets the current filter configuration
   *
   * @returns The event filter object
   */
  getFilters(): EventFilter {
    return { ...this.filters };
  }
}
