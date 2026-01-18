/**
 * Types for incident.io API interactions
 */

/**
 * Request payload for creating an alert in incident.io
 */
export interface CreateAlertRequest {
  title: string;
  alert_source_id: string;
  status: "firing" | "resolved";
  description?: string;
  severity?: string;
  deduplication_key: string;
  metadata?: Record<string, unknown>;
  source?: string;
  source_url?: string;
}

/**
 * Response from incident.io API when creating an alert
 *
 * Note: The alert events API returns a receipt acknowledging the event,
 * not the full alert details. The alert is processed asynchronously.
 */
export interface CreateAlertResponse {
  deduplication_key: string;
  message: string;
  status: string;
}

/**
 * Error response from incident.io API
 */
export interface IncidentApiError {
  type: string;
  status: number;
  errors?: Array<{
    field?: string;
    message: string;
    code?: string;
  }>;
  message?: string;
}

/**
 * Options for the IncidentClient
 */
export interface IncidentClientOptions {
  apiKey: string;
  baseUrl?: string;
  timeout?: number;
  retryConfig?: RetryConfig;
}

/**
 * Retry configuration for API calls
 */
export interface RetryConfig {
  maxRetries: number;
  initialDelayMs: number;
  maxDelayMs: number;
  backoffMultiplier: number;
}
