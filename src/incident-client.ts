import * as core from "@actions/core";
import { HttpClient, HttpClientResponse } from "@actions/http-client";
import {
  CreateAlertRequest,
  CreateAlertResponse,
  IncidentApiError,
  IncidentClientOptions,
  RetryConfig,
} from "./incident.js";

/**
 * Default retry configuration for API calls
 */
const DEFAULT_RETRY_CONFIG: RetryConfig = {
  maxRetries: 3,
  initialDelayMs: 1000,
  maxDelayMs: 10000,
  backoffMultiplier: 2,
};

/**
 * Client for interacting with the incident.io API
 *
 * Handles alert creation, rate limiting, retries, and error handling.
 *
 * @example
 * ```typescript
 * const client = new IncidentClient({ apiKey: 'your-api-key' });
 * const response = await client.createAlert({
 *   title: 'Test Alert',
 *   description: 'This is a test alert',
 *   severity: 'critical'
 * });
 * ```
 */
export class IncidentIOClient {
  private readonly httpClient: HttpClient;
  private readonly baseUrl: string;
  private readonly apiKey: string;
  private readonly retryConfig: RetryConfig;

  /**
   * Creates a new IncidentClient instance
   *
   * @param options - Configuration options for the client
   */
  constructor(options: IncidentClientOptions) {
    this.apiKey = options.apiKey;
    this.baseUrl = options.baseUrl ?? "https://api.incident.io";
    this.retryConfig = options.retryConfig ?? DEFAULT_RETRY_CONFIG;

    this.httpClient = new HttpClient("incident-io-github-action", undefined, {
      allowRetries: false, // We handle retries ourselves
      maxRetries: 0,
    });
  }

  /**
   * Validates the API connection by testing the API key
   *
   * @returns True if the connection is valid
   * @throws Error if the API key is invalid or connection fails
   */
  async validateConnection(): Promise<boolean> {
    try {
      // Test the connection with a simple API call
      const response = await this.makeRequest("/v2/alert_events", "GET");
      return (
        response.message.statusCode === 200 ||
        response.message.statusCode === 404
      );
    } catch (error) {
      throw new Error(
        `Failed to validate incident.io API connection: ${this.getErrorMessage(error)}`,
      );
    }
  }

  /**
   * Creates a new alert in incident.io
   *
   * @param request - The alert creation request
   * @returns The created alert details
   * @throws Error if alert creation fails
   */
  async createAlert(request: CreateAlertRequest): Promise<CreateAlertResponse> {
    core.debug(`Creating alert: ${JSON.stringify(request)}`);

    try {
      const response = await this.makeRequestWithRetry(
        "/v2/alert_events",
        "POST",
        JSON.stringify(request),
      );

      if (
        response.message.statusCode !== 200 &&
        response.message.statusCode !== 201
      ) {
        throw await this.handleErrorResponse(response);
      }

      const body = await response.readBody();
      const data = JSON.parse(body) as CreateAlertResponse;

      core.debug(`Alert created successfully: ${data.alert_id}`);
      return data;
    } catch (error) {
      if (this.isIncidentApiError(error)) {
        throw error;
      }
      throw new Error(`Failed to create alert: ${this.getErrorMessage(error)}`);
    }
  }

  /**
   * Makes an HTTP request to the incident.io API
   */
  private async makeRequest(
    path: string,
    method: string,
    body?: string,
  ): Promise<HttpClientResponse> {
    const url = `${this.baseUrl}${path}`;
    const headers = {
      Authorization: `Bearer ${this.apiKey}`,
      "Content-Type": "application/json",
      Accept: "application/json",
      "User-Agent": "incident-io-github-action",
    };

    core.debug(`Making ${method} request to ${url}`);

    switch (method) {
      case "POST":
        return await this.httpClient.post(url, body ?? "", headers);
      case "GET":
        return await this.httpClient.get(url, headers);
      default:
        throw new Error(`Unsupported HTTP method: ${method}`);
    }
  }

  /**
   * Makes an HTTP request with exponential backoff retry logic
   */
  private async makeRequestWithRetry(
    path: string,
    method: string,
    body?: string,
  ): Promise<HttpClientResponse> {
    let lastError: Error | undefined;
    let delay = this.retryConfig.initialDelayMs;

    for (let attempt = 0; attempt <= this.retryConfig.maxRetries; attempt++) {
      try {
        const response = await this.makeRequest(path, method, body);

        // Retry on rate limit (429) or server errors (5xx)
        const statusCode = response.message.statusCode ?? 500;
        if (statusCode === 429 || statusCode >= 500) {
          if (attempt < this.retryConfig.maxRetries) {
            core.warning(
              `Request failed with status ${statusCode}, retrying in ${delay}ms (attempt ${attempt + 1}/${this.retryConfig.maxRetries})`,
            );
            await this.sleep(delay);
            delay = Math.min(
              delay * this.retryConfig.backoffMultiplier,
              this.retryConfig.maxDelayMs,
            );
            continue;
          }
        }

        return response;
      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error));
        if (attempt < this.retryConfig.maxRetries) {
          core.warning(
            `Request failed: ${lastError.message}, retrying in ${delay}ms (attempt ${attempt + 1}/${this.retryConfig.maxRetries})`,
          );
          await this.sleep(delay);
          delay = Math.min(
            delay * this.retryConfig.backoffMultiplier,
            this.retryConfig.maxDelayMs,
          );
        }
      }
    }

    throw lastError ?? new Error("Request failed after all retries");
  }

  /**
   * Handles error responses from the incident.io API
   */
  private async handleErrorResponse(
    response: HttpClientResponse,
  ): Promise<Error> {
    const body = await response.readBody();
    let errorData: IncidentApiError;

    try {
      errorData = JSON.parse(body) as IncidentApiError;
    } catch {
      return new Error(
        `API request failed with status ${response.message.statusCode ?? "unknown"}: ${body}`,
      );
    }

    const errorMessages =
      errorData.errors?.map((e) => e.message).join(", ") ??
      errorData.message ??
      "Unknown error";
    const error = new Error(
      `incident.io API error (${errorData.status}): ${errorMessages}`,
    );
    (error as Error & { apiError: IncidentApiError }).apiError = errorData;
    return error;
  }

  /**
   * Type guard to check if an error is an incident.io API error
   */
  private isIncidentApiError(
    error: unknown,
  ): error is Error & { apiError: IncidentApiError } {
    return error instanceof Error && "apiError" in error;
  }

  /**
   * Extracts error message from various error types
   */
  private getErrorMessage(error: unknown): string {
    if (error instanceof Error) {
      return error.message;
    }
    return String(error);
  }

  /**
   * Sleep utility for retry delays
   */
  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
